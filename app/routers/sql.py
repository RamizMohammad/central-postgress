"""Free-form SQL console."""
from __future__ import annotations

import time

from typing import Literal

import asyncpg
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from ..auth import require_auth
from ..db import pools
from ..sqlutil import ident, to_json_value

router = APIRouter(prefix="/api", tags=["sql"], dependencies=[Depends(require_auth)])


class SqlBody(BaseModel):
    sql: str = Field(min_length=1)
    limit: int = Field(1000, ge=1, le=50_000)
    # "owner": run as the database's owner, so anything created belongs to it (and
    # its app can migrate it later). "admin": run as the panel's own login.
    run_as: Literal["owner", "admin"] = "owner"


@router.post("/db/{db}/sql")
async def run_sql(db: str, body: SqlBody):
    """Run SQL against a database.

    A single statement that returns rows gives back columns + rows (capped at
    `limit`). Several statements separated by ';' run as one script (no rows
    returned, only the final status). Runs in autocommit mode, so CREATE
    DATABASE / VACUUM etc. work too.
    """
    pool = await pools.get(db)
    t0 = time.perf_counter()
    async with pool.acquire() as conn:
        role = None
        if body.run_as == "owner":
            me, owner = await conn.fetchrow(
                "SELECT current_user, pg_get_userbyid(datdba) FROM pg_database WHERE datname = current_database()")
            if owner and owner != me:
                role = owner
                try:
                    await conn.execute(f"SET ROLE {ident(owner)}")
                except asyncpg.InsufficientPrivilegeError:
                    raise HTTPException(403, f"The panel's login ({me}) can't act as {owner}. Switch 'Run as' to "
                                             f"the panel admin, or run once as a superuser: GRANT {ident(owner)} TO {ident(me)};")
        try:
            result = await _execute(conn, body, t0)
        finally:
            if role:
                try:
                    await conn.execute("RESET ROLE")
                except Exception:  # noqa: BLE001 - never hand a connection with a foreign role back to the pool
                    conn.terminate()
        if role:
            result["ran_as"] = role
        return result


async def _execute(conn: asyncpg.Connection, body: SqlBody, t0: float) -> dict:
    try:
        stmt = await conn.prepare(body.sql)
    except asyncpg.PostgresSyntaxError as e:
        if "multiple commands" not in str(e):
            raise
        status = await conn.execute(body.sql)  # simple-query protocol handles scripts
        return {
            "kind": "script",
            "status": status,
            "duration_ms": round((time.perf_counter() - t0) * 1000, 1),
        }

    attrs = stmt.get_attributes()
    if not attrs:
        status = await conn.execute(body.sql)
        return {
            "kind": "command",
            "status": status,
            "duration_ms": round((time.perf_counter() - t0) * 1000, 1),
        }

    async with conn.transaction():
        cur = await stmt.cursor()
        records = await cur.fetch(body.limit + 1)
    truncated = len(records) > body.limit
    records = records[: body.limit]
    return {
        "kind": "rows",
        "columns": [{"name": a.name, "type": a.type.name} for a in attrs],
        "rows": [[to_json_value(v) for v in r] for r in records],
        "row_count": len(records),
        "truncated": truncated,
        "status": stmt.get_statusmsg(),
        "duration_ms": round((time.perf_counter() - t0) * 1000, 1),
    }


@router.post("/connections/{pid}/terminate")
async def terminate(pid: int):
    pool = await pools.get()
    async with pool.acquire() as conn:
        ok = await conn.fetchval("SELECT pg_terminate_backend($1)", pid)
    return {"terminated": bool(ok)}


_CATALOG_MAX_COLUMNS = 40_000


@router.get("/db/{db}/sql/catalog")
async def sql_catalog(db: str, system: bool = True):
    """Everything the SQL console's autocomplete needs for one database: schemas,
    tables/views with their columns, functions, roles, and the other databases."""
    pool = await pools.get(db)
    async with pool.acquire() as conn:
        default_schema = await conn.fetchval("SELECT coalesce((current_schemas(false))[1], 'public')")
        search_path = await conn.fetchval("SHOW search_path")
        rels = await conn.fetch(
            """
            SELECT n.nspname AS schema, c.relname AS name, c.relkind::text AS kind, c.oid
            FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE c.relkind IN ('r', 'p', 'v', 'm', 'f')
              AND n.nspname NOT LIKE 'pg_toast%' AND n.nspname NOT LIKE 'pg_temp%'
              AND ($1 OR n.nspname NOT IN ('pg_catalog', 'information_schema'))
              AND (n.nspname <> 'pg_catalog' OR c.relname LIKE 'pg\\_%' AND c.relkind IN ('v', 'r'))
              AND has_schema_privilege(n.oid, 'USAGE')
            ORDER BY n.nspname IN ('pg_catalog', 'information_schema'), n.nspname, c.relname
            """,
            system,
        )
        cols = await conn.fetch(
            """
            SELECT a.attrelid AS oid, a.attname AS name, format_type(a.atttypid, a.atttypmod) AS type,
                   COALESCE(a.attnum = ANY(i.indkey), false) AS pk
            FROM pg_attribute a
            LEFT JOIN pg_index i ON i.indrelid = a.attrelid AND i.indisprimary
            WHERE a.attrelid = ANY($1::oid[]) AND a.attnum > 0 AND NOT a.attisdropped
            ORDER BY a.attrelid, a.attnum
            LIMIT $2
            """,
            [r["oid"] for r in rels], _CATALOG_MAX_COLUMNS,
        )
        funcs = await conn.fetch(
            """
            SELECT DISTINCT n.nspname AS schema, p.proname AS name
            FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname NOT IN ('pg_catalog', 'information_schema') AND n.nspname NOT LIKE 'pg_toast%'
            ORDER BY 1, 2 LIMIT 3000
            """
        )
        roles = await conn.fetch("SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\\_%' ORDER BY 1")
        dbs = await conn.fetch("SELECT datname FROM pg_database WHERE NOT datistemplate ORDER BY 1")
    by_oid: dict[int, list] = {}
    for c in cols:
        by_oid.setdefault(c["oid"], []).append({"name": c["name"], "type": c["type"], "pk": c["pk"]})
    schemas: dict[str, list] = {}
    for r in rels:
        schemas.setdefault(r["schema"], []).append(
            {"name": r["name"], "kind": r["kind"], "columns": by_oid.get(r["oid"], [])})
    return {
        "database": db,
        "default_schema": default_schema,
        "search_path": search_path,
        "schemas": [{"name": k, "system": k in ("pg_catalog", "information_schema"), "tables": v} for k, v in schemas.items()],
        "functions": [dict(f) for f in funcs],
        "roles": [r["rolname"] for r in roles],
        "databases": [r["datname"] for r in dbs],
        "truncated": len(cols) >= _CATALOG_MAX_COLUMNS,
    }
