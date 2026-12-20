"""This instance: its settings (name, panel URL, default theme, first-run setup),
the activity log, version/update information, and the middleware that records
what panel users change.

Everything is stored in META_DATABASE (default `postgres`), schema
`central_postgres`, next to the API keys, so full-server backups include it.
"""
from __future__ import annotations

import asyncio
import json
import logging
import os
import platform
import re
import shutil
import subprocess
import time
import urllib.error
import urllib.request
from contextlib import suppress
from datetime import datetime, timezone

import asyncpg

from .config import settings
from .db import pools

log = logging.getLogger("central-postgres.instance")

__version__ = "2.0.0"
STARTED_AT = time.time()

# Shown on the About page; set at build time (docker build --build-arg IMAGE_TAG=…).
IMAGE_TAG = os.getenv("IMAGE_TAG", "").strip() or "local"
# Where to look for new releases. UPDATE_CHECK=false turns the check off.
UPDATE_REPO = os.getenv("UPDATE_REPO", "RamizMohammad/central-postgress").strip()
UPDATE_CHECK = os.getenv("UPDATE_CHECK", "true").strip().lower() not in {"0", "false", "no", "off"}
UPDATE_COMMAND = os.getenv("UPDATE_COMMAND", "").strip() or "git pull && docker compose up -d --build"
ACTIVITY_RETENTION_DAYS = int(os.getenv("ACTIVITY_RETENTION_DAYS", "180") or 180)

DDL = """
CREATE SCHEMA IF NOT EXISTS central_postgres;
CREATE TABLE IF NOT EXISTS central_postgres.settings (
    key        text PRIMARY KEY,
    value      jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS central_postgres.activity_log (
    id          bigserial PRIMARY KEY,
    at          timestamptz NOT NULL DEFAULT now(),
    actor       text NOT NULL,
    method      text,
    category    text NOT NULL,
    action      text NOT NULL,
    target      text,
    database    text,
    detail      text,
    status      integer,
    ok          boolean NOT NULL DEFAULT true,
    ip          text,
    duration_ms real
);
CREATE INDEX IF NOT EXISTS activity_log_at_idx ON central_postgres.activity_log (at DESC);
REVOKE ALL ON SCHEMA central_postgres FROM PUBLIC;
"""

DEFAULTS = {"name": "", "panel_url": "", "default_theme": "auto", "setup_completed": False}
THEMES = {"auto", "light", "dark"}

_ready = False
_ready_lock = asyncio.Lock()


async def pool() -> asyncpg.Pool:
    global _ready
    p = await pools.get(settings.meta_database)
    if not _ready:
        async with _ready_lock:
            if not _ready:
                async with p.acquire() as conn:
                    await conn.execute(DDL)
                _ready = True
    return p


# --------------------------------------------------------------------------- settings
_settings_cache: tuple[float, dict] | None = None


async def get_settings(fresh: bool = False) -> dict:
    global _settings_cache
    if not fresh and _settings_cache and time.time() - _settings_cache[0] < 30:
        return dict(_settings_cache[1])
    out = dict(DEFAULTS)
    try:
        p = await pool()
        for r in await p.fetch("SELECT key, value FROM central_postgres.settings"):
            if r["key"] in DEFAULTS:
                out[r["key"]] = json.loads(r["value"])
    except Exception as e:  # database down: the panel still loads, with defaults
        log.warning("Could not read instance settings: %s", e)
        return out
    _settings_cache = (time.time(), out)
    return dict(out)


async def update_settings(values: dict) -> dict:
    global _settings_cache
    p = await pool()
    async with p.acquire() as conn, conn.transaction():
        for k, v in values.items():
            if k not in DEFAULTS:
                continue
            await conn.execute(
                "INSERT INTO central_postgres.settings (key, value) VALUES ($1, $2::jsonb) "
                "ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()",
                k, json.dumps(v))
    _settings_cache = None
    return await get_settings(fresh=True)


def display_name(s: dict) -> str:
    return s.get("name") or "Central Postgres"


# --------------------------------------------------------------------------- activity log
_pending: set[asyncio.Task] = set()
_last_prune = 0.0


async def _insert(entry: dict) -> None:
    global _last_prune
    try:
        p = await pool()
        await p.execute(
            """INSERT INTO central_postgres.activity_log
               (actor, method, category, action, target, database, detail, status, ok, ip, duration_ms)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)""",
            entry.get("actor") or "unknown", entry.get("method"), entry.get("category") or "other",
            entry.get("action") or "", _clip(entry.get("target")), entry.get("database"), _clip(entry.get("detail")),
            entry.get("status"), entry.get("ok", True), entry.get("ip"), entry.get("duration_ms"))
        if time.time() - _last_prune > 3600 and ACTIVITY_RETENTION_DAYS > 0:
            _last_prune = time.time()
            await p.execute("DELETE FROM central_postgres.activity_log WHERE at < now() - make_interval(days => $1)",
                            ACTIVITY_RETENTION_DAYS)
    except Exception as e:  # noqa: BLE001 - logging must never break a request
        log.warning("Could not write activity log entry: %s", e)


def _clip(v, n: int = 500):
    if v is None:
        return None
    v = str(v)
    return v if len(v) <= n else v[: n - 1] + "…"


def record(**entry) -> None:
    """Fire-and-forget: write one activity entry without delaying the response."""
    try:
        task = asyncio.get_running_loop().create_task(_insert(entry))
    except RuntimeError:
        return
    _pending.add(task)
    task.add_done_callback(_pending.discard)


async def list_activity(limit: int = 100, before_id: int | None = None, category: str | None = None,
                        actor: str | None = None, q: str | None = None, since_id: int | None = None) -> list[dict]:
    p = await pool()
    where, args = [], []

    def arg(v):
        args.append(v)
        return f"${len(args)}"

    if before_id:
        where.append(f"id < {arg(before_id)}")
    if since_id:
        where.append(f"id > {arg(since_id)}")
    if category:
        where.append(f"category = {arg(category)}")
    if actor:
        where.append(f"actor = {arg(actor)}")
    if q:
        a = arg(f"%{q}%")
        where.append(f"(action ILIKE {a} OR target ILIKE {a} OR detail ILIKE {a} OR database ILIKE {a} OR actor ILIKE {a})")
    sql = "SELECT * FROM central_postgres.activity_log"
    if where:
        sql += " WHERE " + " AND ".join(where)
    sql += f" ORDER BY id DESC LIMIT {arg(max(1, min(limit, 1000)))}"
    rows = await p.fetch(sql, *args)
    return [{**dict(r), "at": r["at"].isoformat(),
             "duration_ms": round(r["duration_ms"], 1) if r["duration_ms"] is not None else None} for r in rows]


async def activity_facets() -> dict:
    p = await pool()
    actors = await p.fetch("SELECT actor, count(*) AS n FROM central_postgres.activity_log GROUP BY 1 ORDER BY 2 DESC LIMIT 50")
    total = await p.fetchval("SELECT count(*) FROM central_postgres.activity_log")
    return {"actors": [r["actor"] for r in actors], "total": total, "retention_days": ACTIVITY_RETENTION_DAYS}


async def clear_activity() -> int:
    p = await pool()
    n = await p.fetchval("WITH d AS (DELETE FROM central_postgres.activity_log RETURNING 1) SELECT count(*) FROM d")
    return int(n or 0)


# --------------------------------------------------------------------------- version & updates
def _parse_version(v: str) -> tuple[int, ...]:
    nums = re.findall(r"\d+", v or "")
    return tuple(int(n) for n in nums[:3]) or (0,)


_latest_cache: tuple[float, dict] | None = None


def _fetch_latest() -> dict:
    url = f"https://api.github.com/repos/{UPDATE_REPO}/releases/latest"
    req = urllib.request.Request(url, headers={"Accept": "application/vnd.github+json", "User-Agent": "central-postgres"})
    try:
        with urllib.request.urlopen(req, timeout=6) as r:
            data = json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return {"status": "none", "message": "No releases have been published yet."}
        return {"status": "error", "message": f"GitHub answered {e.code}"}
    except Exception as e:  # noqa: BLE001 - offline servers are normal
        return {"status": "error", "message": f"Could not reach GitHub: {e.__class__.__name__}"}
    tag = data.get("tag_name") or ""
    newer = _parse_version(tag) > _parse_version(__version__)
    return {
        "status": "update" if newer else "current",
        "latest": tag.lstrip("v") or tag,
        "name": data.get("name") or tag,
        "published_at": data.get("published_at"),
        "notes_url": data.get("html_url"),
        "notes": (data.get("body") or "")[:4000],
    }


async def latest_release(force: bool = False) -> dict:
    global _latest_cache
    if not UPDATE_CHECK:
        return {"status": "disabled", "message": "Update checks are off (UPDATE_CHECK=false)."}
    if not force and _latest_cache and time.time() - _latest_cache[0] < 6 * 3600:
        return _latest_cache[1]
    info = await asyncio.to_thread(_fetch_latest)
    info["checked_at"] = datetime.now(timezone.utc).isoformat()
    if info["status"] != "error" or not _latest_cache:
        _latest_cache = (time.time(), info)
    return info


def _tool_version(tool: str) -> str | None:
    path = shutil.which(tool)
    if not path:
        return None
    with suppress(Exception):
        out = subprocess.run([path, "--version"], capture_output=True, text=True, timeout=5).stdout
        m = re.search(r"(\d+(?:\.\d+)+)", out)
        return m.group(1) if m else out.strip()
    return None


async def about() -> dict:
    server_version = None
    with suppress(Exception):
        p = await pools.get()
        async with p.acquire() as conn:
            server_version = (await conn.fetchval("SHOW server_version") or "").split(" ")[0]
    return {
        "version": __version__,
        "image_tag": IMAGE_TAG,
        "started_at": datetime.fromtimestamp(STARTED_AT, timezone.utc).isoformat(),
        "uptime_seconds": int(time.time() - STARTED_AT),
        "python": platform.python_version(),
        "pg_dump": await asyncio.to_thread(_tool_version, "pg_dump"),
        "server_version": server_version,
        "update_repo": UPDATE_REPO,
        "update_check": UPDATE_CHECK,
        "update_command": UPDATE_COMMAND,
        "release_notes_url": f"https://github.com/{UPDATE_REPO}/releases" if UPDATE_REPO else None,
    }


def auth_summary() -> dict:
    """Read-only view of how sign-in is configured (all of it comes from .env)."""
    from .auth import _MAX_FAILS, _WINDOW

    return {
        "admin_username": settings.admin_username if settings.password_login else None,
        "password_login": settings.password_login,
        "google": settings.google_enabled,
        "google_allowed": settings.google_allowed_emails if settings.google_enabled else [],
        "google_redirect_url": settings.google_redirect_url or None,
        "session_hours": round(settings.session_max_age / 3600, 1),
        "login_rate_limit": {"failures": _MAX_FAILS, "window_minutes": _WINDOW // 60},
        "cookie_secure": settings.cookie_secure,
        "admin_api_keys": len(settings.api_keys),
        "secret_key_set": bool(os.getenv("SECRET_KEY")),
    }
