import io
import os
import uuid
import zipfile
from datetime import datetime, timezone
from pathlib import Path

import requests
from fastapi import APIRouter, Depends, HTTPException, Response
from starlette.concurrency import run_in_threadpool

from core import audit, db, now_iso
from roles import require_role
from storage import APP_NAME, get_object, put_object

router = APIRouter(prefix="/api/admin/code-export")
direction = require_role("admin")
ROOT = Path(__file__).resolve().parent.parent
SKIP_DIRS = {"node_modules", ".git", "build", "__pycache__", ".pytest_cache", "test_reports", "memory", ".emergent",
             "plan", ".ruff_cache", "tests", ".venv", "venv", ".yarn", ".cache"}
SKIP_FILES = {"test_result.md", "design_guidelines.json", "env.yaml"}


def _build_zip() -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for dirpath, dirnames, filenames in os.walk(ROOT):
            dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
            for name in filenames:
                if name.startswith(".env") or name.endswith(".env") or name in SKIP_FILES or name.endswith(".pyc"):
                    continue
                path = Path(dirpath) / name
                z.write(path, Path("ucbh-site") / path.relative_to(ROOT))
    return buf.getvalue()


@router.post("", status_code=201)
async def create_export(m=Depends(direction)):
    data = await run_in_threadpool(_build_zip)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M")
    try:
        result = await run_in_threadpool(put_object, f"{APP_NAME}/exports/{uuid.uuid4()}.zip", data, "application/zip")
    except requests.RequestException:
        raise HTTPException(502, "Storage is temporarily unavailable")
    rec = {"id": str(uuid.uuid4()), "storage_path": result["path"], "filename": f"ucbh-site-{stamp}.zip",
           "size": len(data), "created_at": now_iso(), "created_by": m.get("email", "")}
    await db.code_exports.insert_one(rec.copy())
    await audit(m, "code_export", resource_id=rec["id"], detail=rec["filename"])
    rec.pop("storage_path")
    return rec


@router.get("")
async def list_exports(_=Depends(direction)):
    return await db.code_exports.find({}, {"_id": 0, "storage_path": 0}).sort("created_at", -1).to_list(20)


@router.get("/{export_id}")
async def download_export(export_id: str, m=Depends(direction)):
    rec = await db.code_exports.find_one({"id": export_id}, {"_id": 0})
    if not rec:
        raise HTTPException(404, "Not found")
    try:
        data, _ = await run_in_threadpool(get_object, rec["storage_path"])
    except requests.RequestException:
        raise HTTPException(502, "Storage is temporarily unavailable")
    await audit(m, "code_download", resource_id=rec["id"], detail=rec["filename"])
    return Response(content=data, media_type="application/zip",
                    headers={"Content-Disposition": f'attachment; filename="{rec["filename"]}"'})
