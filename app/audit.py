"""Activity log middleware: records what panel users and admin API keys change.

Only changes are logged (POST/PUT/PATCH/DELETE under /api, plus downloads of
dumps, backups and exports). Google sign-ins are recorded by auth.py. Reads, the /v1 data API and
the /redis public API are not logged. Request bodies are never stored; only a
few harmless fields (names, schema, access level) are picked out of small JSON
bodies to describe the change. Passwords and SQL text are never recorded: for
the SQL console only the statement kinds are kept (e.g. "CREATE TABLE, INSERT").
"""
from __future__ import annotations

import json
import re
import time
from urllib.parse import unquote

from . import instance

# (method, path regex, category, action, target template). Templates use the
# regex groups and {body.<field>} from the JSON body.
RULES: list[tuple[str, str, str, str, str]] = [
    ("POST", r"/api/auth/login", "auth", "Signed in", ""),
    ("POST", r"/api/auth/logout", "auth", "Signed out", ""),
    ("POST", r"/api/databases", "database", "Database created", "{body.name}"),
    ("PATCH", r"/api/databases/([^/]+)", "database", "Database updated", "{1}"),
    ("DELETE", r"/api/databases/([^/]+)", "database", "Database dropped", "{1}"),
    ("GET", r"/api/databases/([^/]+)/dump", "backup", "Database dump downloaded", "{1}"),
    ("POST", r"/api/roles", "role", "Role created", "{body.name}"),
    ("PATCH", r"/api/roles/([^/]+)", "role", "Role updated", "{1}"),
    ("DELETE", r"/api/roles/([^/]+)", "role", "Role dropped", "{1}"),
    ("POST", r"/api/db/([^/]+)/grant", "role", "Access granted", "{body.role} · {body.level}"),
    ("POST", r"/api/db/([^/]+)/ownership", "role", "Ownership transferred", "{body.target}"),
    ("POST", r"/api/db/([^/]+)/schemas", "schema", "Schema created", "{body.name}"),
    ("PATCH", r"/api/db/([^/]+)/schemas/([^/]+)", "schema", "Schema updated", "{2}"),
    ("DELETE", r"/api/db/([^/]+)/schemas/([^/]+)", "schema", "Schema dropped", "{2}"),
    ("POST", r"/api/db/([^/]+)/extensions", "schema", "Extension installed", "{body.name}"),
    ("DELETE", r"/api/db/([^/]+)/extensions/([^/]+)", "schema", "Extension removed", "{2}"),
    ("POST", r"/api/db/([^/]+)/tables/preview", "", "", ""),  # not a change
    ("POST", r"/api/db/([^/]+)/tables", "schema", "Table created", "{body.schema}.{body.name}"),
    ("PATCH", r"/api/db/([^/]+)/tables/([^/]+)/([^/]+)", "schema", "Table altered", "{2}.{3}"),
    ("DELETE", r"/api/db/([^/]+)/tables/([^/]+)/([^/]+)", "schema", "Table dropped", "{2}.{3}"),
    ("POST", r"/api/db/([^/]+)/tables/([^/]+)/([^/]+)/truncate", "data", "Table truncated", "{2}.{3}"),
    ("POST", r"/api/db/([^/]+)/tables/([^/]+)/([^/]+)/maintenance", "schema", "Maintenance run", "{2}.{3}"),
    ("POST", r"/api/db/([^/]+)/tables/([^/]+)/([^/]+)/columns", "schema", "Column added", "{2}.{3}.{body.name}"),
    ("PATCH", r"/api/db/([^/]+)/tables/([^/]+)/([^/]+)/columns/([^/]+)", "schema", "Column altered", "{2}.{3}.{4}"),
    ("DELETE", r"/api/db/([^/]+)/tables/([^/]+)/([^/]+)/columns/([^/]+)", "schema", "Column dropped", "{2}.{3}.{4}"),
    ("POST", r"/api/db/([^/]+)/tables/([^/]+)/([^/]+)/indexes", "schema", "Index created", "{2}.{3} {body.name}"),
    ("DELETE", r"/api/db/([^/]+)/indexes/([^/]+)/([^/]+)", "schema", "Index dropped", "{2}.{3}"),
    ("POST", r"/api/db/([^/]+)/tables/([^/]+)/([^/]+)/constraints", "schema", "Constraint added", "{2}.{3} {body.name}"),
    ("DELETE", r"/api/db/([^/]+)/tables/([^/]+)/([^/]+)/constraints/([^/]+)", "schema", "Constraint dropped", "{2}.{3}.{4}"),
    ("POST", r"/api/db/([^/]+)/tables/([^/]+)/([^/]+)/rows", "data", "Row inserted", "{2}.{3}"),
    ("PATCH", r"/api/db/([^/]+)/tables/([^/]+)/([^/]+)/rows", "data", "Row updated", "{2}.{3}"),
    ("DELETE", r"/api/db/([^/]+)/tables/([^/]+)/([^/]+)/rows", "data", "Rows deleted", "{2}.{3}"),
    ("POST", r"/api/db/([^/]+)/tables/([^/]+)/([^/]+)/import", "data", "CSV imported", "{2}.{3}"),
    ("GET", r"/api/db/([^/]+)/tables/([^/]+)/([^/]+)/export", "data", "CSV exported", "{2}.{3}"),
    ("POST", r"/api/db/([^/]+)/sql", "sql", "SQL executed", ""),
    ("POST", r"/api/connections/(\d+)/terminate", "connection", "Connection terminated", "pid {1}"),
    ("POST", r"/api/keys", "key", "API key created", "{body.name}"),
    ("PATCH", r"/api/keys/([^/]+)", "key", "API key updated", "{1}"),
    ("POST", r"/api/keys/([^/]+)/sync", "key", "API key re-synced", "{1}"),
    ("DELETE", r"/api/keys/([^/]+)", "key", "API key revoked", "{1}"),
    ("POST", r"/api/backup/full", "backup", "Full backup started", ""),
    ("POST", r"/api/backup/restore", "backup", "Restore started", "{body.file}"),
    ("POST", r"/api/backup/upload", "backup", "Backup uploaded", ""),
    ("DELETE", r"/api/backup/files/([^/]+)", "backup", "Backup file deleted", "{1}"),
    ("GET", r"/api/backup/files/([^/]+)", "backup", "Backup downloaded", "{1}"),
    ("POST", r"/api/redis/projects", "redis", "Redis project created", "{body.project_id}"),
    ("PATCH", r"/api/redis/projects/([^/]+)", "redis", "Redis project updated", "{1}"),
    ("DELETE", r"/api/redis/projects/([^/]+)", "redis", "Redis project deleted", "{1}"),
    ("POST", r"/api/redis/projects/([^/]+)/flush", "redis", "Redis project flushed", "{1}"),
    ("POST", r"/api/redis/projects/([^/]+)/api-keys", "redis", "Redis API key created", "{1} · {body.name}"),
    ("POST", r"/api/redis/projects/([^/]+)/api-keys/([^/]+)/rotate", "redis", "Redis API key rotated", "{1}"),
    ("DELETE", r"/api/redis/projects/([^/]+)/api-keys/([^/]+)", "redis", "Redis API key revoked", "{1}"),
    ("POST", r"/api/redis/projects/([^/]+)/console", "redis", "Redis console command", "{1} · {body.operation}"),
    ("PUT", r"/api/redis/projects/([^/]+)/keys/(.+)", "redis", "Redis key written", "{1} · {2}"),
    ("DELETE", r"/api/redis/projects/([^/]+)/keys/(.+)", "redis", "Redis key deleted", "{1} · {2}"),
    ("POST", r"/api/redis/import", "redis", "Redis projects imported", ""),
    ("PATCH", r"/api/instance", "settings", "Settings updated", ""),
    ("POST", r"/api/instance/check-updates", "", "", ""),
    ("DELETE", r"/api/activity", "settings", "Activity log cleared", ""),
]
_COMPILED = [(m, re.compile("^" + rx + "$"), c, a, t) for m, rx, c, a, t in RULES]
_MUTATING = {"POST", "PUT", "PATCH", "DELETE"}
_MAX_BODY = 64 * 1024
_READ_VERBS = {"SELECT", "WITH … SELECT", "SHOW", "EXPLAIN", "VALUES", "TABLE", "FETCH"}


def _match(method: str, path: str):
    for m, rx, cat, action, tmpl in _COMPILED:
        if m != method:
            continue
        mo = rx.match(path)
        if mo:
            return mo, cat, action, tmpl
    return None


def _fill(tmpl: str, mo: re.Match, body: dict) -> str:
    def rep(m):
        key = m.group(1)
        if key.startswith("body."):
            v = body.get(key[5:])
            return "" if v is None or isinstance(v, (dict, list)) else str(v)
        return unquote(mo.group(int(key)) or "")
    out = re.sub(r"\{([\w.]+)\}", rep, tmpl)
    return re.sub(r"\s*·\s*$", "", out).strip(" .·") or None


def _sql_kinds(sql: str) -> list[str]:
    """Statement kinds of a script, without any of its text (values may be secrets)."""
    s = re.sub(r"--[^\n]*|/\*[\s\S]*?\*/", " ", sql)
    s = re.sub(r"\$([A-Za-z_]\w*)?\$[\s\S]*?\$\1\$", "''", s)
    s = re.sub(r"'(?:[^']|'')*'", "''", s)
    kinds = []
    for part in s.split(";"):
        words = re.findall(r"[A-Za-z_]+", part.upper())
        if not words:
            continue
        w = words[0]
        if w in {"CREATE", "ALTER", "DROP", "COMMENT", "GRANT", "REVOKE", "REFRESH"}:
            rest = [x for x in words[1:] if x not in {"OR", "REPLACE", "UNIQUE", "TEMP", "TEMPORARY", "UNLOGGED",
                                                       "IF", "NOT", "EXISTS", "CONCURRENTLY", "ON", "MATERIALIZED"}]
            w = f"{w} {rest[0]}" if rest else w
        elif w == "WITH":
            dml = [x for x in words if x in {"INSERT", "UPDATE", "DELETE", "MERGE"}]
            w = f"WITH … {dml[-1]}" if dml else "WITH … SELECT"
        if w not in kinds:
            kinds.append(w)
    return kinds


class ActivityLogMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        method = scope["method"]
        path = scope["path"]
        if not path.startswith("/api/"):
            return await self.app(scope, receive, send)
        hit = _match(method, path)
        if not hit and method not in _MUTATING:
            return await self.app(scope, receive, send)
        if hit and not hit[1]:  # explicitly ignored
            return await self.app(scope, receive, send)

        headers = {k.decode().lower(): v.decode(errors="replace") for k, v in scope.get("headers", [])}
        capture = "application/json" in headers.get("content-type", "") and int(headers.get("content-length") or 0) <= _MAX_BODY
        chunks: list[bytes] = []
        size = 0

        async def recv():
            nonlocal size
            msg = await receive()
            if capture and msg.get("type") == "http.request":
                b = msg.get("body", b"")
                size += len(b)
                if size <= _MAX_BODY:
                    chunks.append(b)
            return msg

        status = 0

        async def snd(msg):
            nonlocal status
            if msg["type"] == "http.response.start":
                status = msg["status"]
            await send(msg)

        t0 = time.perf_counter()
        try:
            await self.app(scope, recv, snd)
        finally:
            try:
                self._log(scope, headers, method, path, hit, chunks, status, time.perf_counter() - t0)
            except Exception:  # noqa: BLE001 - never break a request over logging
                pass

    def _log(self, scope, headers, method, path, hit, chunks, status, elapsed):
        if status in (0, 401) and not path.startswith("/api/auth/"):
            return  # unauthenticated noise
        if path == "/api/auth/me":
            return
        body: dict = {}
        if chunks:
            try:
                parsed = json.loads(b"".join(chunks) or b"{}")
                if isinstance(parsed, dict):
                    body = parsed
            except ValueError:
                body = {}
        db = None
        if hit:
            mo, category, action, tmpl = hit
            target = _fill(tmpl, mo, body) if tmpl else None
            m = re.match(r"^/api/db/([^/]+)/", path)
            db = unquote(m.group(1)) if m else None
        else:
            category, action, target = "other", f"{method} {path}", None
        detail = None
        actor = self._actor(scope, headers, body, path)

        if category == "auth":
            if path.endswith("/login") and status >= 400:
                action = "Sign-in failed"
                detail = "Too many attempts" if status == 429 else "Wrong username or password"
        if category == "sql":
            kinds = _sql_kinds(str(body.get("sql") or ""))
            if kinds and all(k in _READ_VERBS for k in kinds):
                return  # read-only queries are not changes
            detail = ", ".join(kinds[:8]) or None
            if body.get("run_as") == "admin":
                detail = (detail + " · " if detail else "") + "as panel login"
        if category == "schema" and method == "PATCH" and body.get("new_name"):
            target = f"{target} → {body['new_name']}"
        if category == "database" and method == "PATCH":
            changes = [k for k in ("new_name", "owner", "comment") if k in body]
            if body.get("new_name"):
                target = f"{target} → {body['new_name']}"
            detail = ", ".join(changes) or None
        if category == "key" and body.get("database"):
            detail = f"{body.get('database')} · {body.get('access') or ''}".strip(" ·")
        if category == "settings" and method == "PATCH":
            detail = ", ".join(k for k in body if k in instance.DEFAULTS) or None
        ok = 200 <= status < 400
        instance.record(
            actor=actor or "unknown", method=method, category=category, action=action, target=target,
            database=db, detail=detail, status=status, ok=ok, ip=self._ip(scope, headers),
            duration_ms=round(elapsed * 1000, 1),
        )

    @staticmethod
    def _actor(scope, headers, body, path):
        from .auth import COOKIE, _signer
        from .config import settings

        key = headers.get("x-api-key") or ""
        auth = headers.get("authorization", "")
        if key or auth.lower().startswith("bearer "):
            return "admin API key"
        cookies = headers.get("cookie", "")
        token = None
        for part in cookies.split(";"):
            k, _, v = part.strip().partition("=")
            if k == COOKIE:
                token = v
        # the login response sets the cookie; the request doesn't have it yet
        if path == "/api/auth/login":
            return str(body.get("username") or "")[:100] or None
        if not token:
            return None
        try:
            data = _signer.loads(token, max_age=settings.session_max_age)
        except Exception:  # noqa: BLE001
            return None
        if isinstance(data, str):
            return data
        return data.get("u") if isinstance(data, dict) else None

    @staticmethod
    def _ip(scope, headers):
        ip = headers.get("x-real-ip") or headers.get("x-forwarded-for", "").split(",")[0].strip()
        if not ip and scope.get("client"):
            ip = scope["client"][0]
        return ip or None
