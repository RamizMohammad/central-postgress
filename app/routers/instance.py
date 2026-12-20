"""Instance settings, first-run setup, About & updates, and the activity log."""
from __future__ import annotations

import csv
import io
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from .. import instance
from ..auth import require_auth

public = APIRouter(prefix="/api/instance", tags=["instance"])
router = APIRouter(prefix="/api", tags=["instance"], dependencies=[Depends(require_auth)])


@public.get("/public")
async def public_info():
    """Public: what the sign-in page shows (instance name, version, default theme)."""
    s = await instance.get_settings()
    return {"name": instance.display_name(s), "version": instance.__version__, "default_theme": s["default_theme"]}


@router.get("/instance")
async def get_instance():
    s = await instance.get_settings(fresh=True)
    return {
        "settings": s,
        "name": instance.display_name(s),
        "version": instance.__version__,
        "image_tag": instance.IMAGE_TAG,
        "first_run": not s.get("setup_completed"),
    }


class InstanceBody(BaseModel):
    name: str | None = Field(None, max_length=60)
    panel_url: str | None = Field(None, max_length=300)
    default_theme: Literal["auto", "light", "dark"] | None = None
    setup_completed: bool | None = None


@router.patch("/instance")
async def patch_instance(body: InstanceBody):
    values = body.model_dump(exclude_none=True)
    if "name" in values:
        values["name"] = values["name"].strip()
    if "panel_url" in values:
        url = values["panel_url"].strip().rstrip("/")
        if url and not url.startswith(("http://", "https://")):
            raise HTTPException(400, "The panel URL must start with http:// or https://")
        values["panel_url"] = url
    if not values:
        raise HTTPException(400, "Nothing to change")
    s = await instance.update_settings(values)
    return {"settings": s, "name": instance.display_name(s)}


@router.get("/instance/about")
async def about():
    info = await instance.about()
    info["latest"] = await instance.latest_release()
    return info


@router.post("/instance/check-updates")
async def check_updates():
    return await instance.latest_release(force=True)


@router.get("/instance/auth")
async def auth_settings():
    return instance.auth_summary()


# --------------------------------------------------------------------------- activity log
CATEGORIES = {"auth", "database", "schema", "data", "role", "key", "backup", "sql", "connection", "redis", "settings", "other"}


@router.get("/activity")
async def activity(limit: int = Query(100, ge=1, le=1000), before: int | None = None, since: int | None = None,
                   category: str | None = None, actor: str | None = None, q: str | None = None):
    if category and category not in CATEGORIES:
        raise HTTPException(400, "Unknown category")
    return await instance.list_activity(limit, before, category, actor, q, since)


@router.get("/activity/facets")
async def activity_facets():
    return await instance.activity_facets()


@router.get("/activity/export")
async def activity_export(category: str | None = None, actor: str | None = None, q: str | None = None):
    rows = await instance.list_activity(1000, None, category, actor, q)
    buf = io.StringIO()
    w = csv.writer(buf)
    cols = ["at", "actor", "category", "action", "target", "database", "detail", "ok", "status", "ip", "duration_ms"]
    w.writerow(cols)
    for r in rows:
        w.writerow([r.get(c) for c in cols])
    return StreamingResponse(iter([buf.getvalue()]), media_type="text/csv",
                             headers={"Content-Disposition": 'attachment; filename="activity-log.csv"'})


@router.delete("/activity")
async def activity_clear():
    return {"deleted": await instance.clear_activity()}
