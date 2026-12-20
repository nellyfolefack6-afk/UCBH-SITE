import io
import re
import uuid
from typing import Literal, Optional

import requests
from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from PIL import Image
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

from core import audit, db, now_iso
from roles import staff
from storage import APP_NAME, get_object, put_object

router = APIRouter(prefix="/api")
Album = Literal["evenements", "cafe", "maya"]
MIME = {"jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png", "webp": "image/webp"}
MAX_BYTES = 8 * 1024 * 1024
PUBLIC = {"_id": 0, "id": 1, "album": 1, "caption_fr": 1, "caption_en": 1, "created_at": 1, "event_title_fr": 1,
          "event_title_en": 1, "event_date": 1}


def _storage_error(e: Exception) -> HTTPException:
    code = getattr(getattr(e, "response", None), "status_code", 0)
    if code in (402, 439):
        return HTTPException(507, "Storage is full or out of credits")
    return HTTPException(502, "Storage is temporarily unavailable")


@router.get("/gallery")
async def public_gallery(album: Optional[Album] = None):
    q = {"active": True, "is_deleted": False}
    if album:
        q["album"] = album
    return await db.gallery.find(q, PUBLIC).sort("created_at", -1).to_list(200)


@router.get("/gallery/{photo_id}/image")
async def gallery_image(photo_id: str):
    rec = await db.gallery.find_one({"id": photo_id, "active": True, "is_deleted": False}, {"_id": 0})
    if not rec:
        raise HTTPException(404, "Not found")
    try:
        data, _ = await run_in_threadpool(get_object, rec["storage_path"])
    except requests.RequestException as e:
        raise _storage_error(e)
    return Response(content=data, media_type=rec["content_type"],
                    headers={"Cache-Control": "public, max-age=86400"})


@router.get("/admin/gallery/{photo_id}/image")
async def admin_gallery_image(photo_id: str, _=Depends(staff)):
    rec = await db.gallery.find_one({"id": photo_id, "is_deleted": False}, {"_id": 0})
    if not rec:
        raise HTTPException(404, "Not found")
    try:
        data, _ = await run_in_threadpool(get_object, rec["storage_path"])
    except requests.RequestException as e:
        raise _storage_error(e)
    return Response(content=data, media_type=rec["content_type"], headers={"Cache-Control": "private, max-age=3600"})


@router.get("/admin/gallery")
async def admin_gallery(_=Depends(staff)):
    return await db.gallery.find({"is_deleted": False}, {"_id": 0, "storage_path": 0}).sort("created_at", -1).to_list(500)


@router.post("/admin/gallery", status_code=201)
async def upload_photo(file: UploadFile = File(...), album: Album = Form(...), caption_fr: str = Form(""),
                       caption_en: str = Form(""), consent: bool = Form(False), event_title_fr: str = Form(""),
                       event_title_en: str = Form(""), event_date: str = Form(""), m=Depends(staff)):
    if event_date and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", event_date):
        raise HTTPException(400, "Invalid event date")
    if not consent:
        raise HTTPException(400, "Consent of the people shown is required")
    data = await file.read()
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "File is too large")
    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in (file.filename or "") else ""
    if ext not in MIME:
        raise HTTPException(415, "Only JPG, PNG or WEBP images are accepted")
    try:
        with Image.open(io.BytesIO(data)) as im:
            if (im.format or "").upper() not in ("JPEG", "PNG", "WEBP"):
                raise ValueError
    except Exception:
        raise HTTPException(415, "Only JPG, PNG or WEBP images are accepted")
    path = f"{APP_NAME}/gallery/{album}/{uuid.uuid4()}.{ext}"
    try:
        result = await run_in_threadpool(put_object, path, data, MIME[ext])
    except requests.RequestException as e:
        raise _storage_error(e)
    rec = {"id": str(uuid.uuid4()), "album": album, "caption_fr": caption_fr[:200], "caption_en": caption_en[:200],
           "storage_path": result["path"], "content_type": MIME[ext], "size": result.get("size", len(data)),
           "original_filename": (file.filename or "")[:200], "owner_id": m["user_id"], "consent_confirmed": True,
           "event_title_fr": event_title_fr[:160], "event_title_en": event_title_en[:160], "event_date": event_date,
           "active": True, "is_deleted": False, "created_at": now_iso()}
    await db.gallery.insert_one(rec.copy())
    await audit(m, "photo_upload", resource_id=rec["id"], detail=album)
    rec.pop("storage_path")
    return rec


class PhotoPatch(BaseModel):
    album: Optional[Album] = None
    caption_fr: Optional[str] = Field(None, max_length=200)
    caption_en: Optional[str] = Field(None, max_length=200)
    active: Optional[bool] = None
    event_title_fr: Optional[str] = Field(None, max_length=160)
    event_title_en: Optional[str] = Field(None, max_length=160)
    event_date: Optional[str] = Field(None, pattern=r"^(\d{4}-\d{2}-\d{2})?$")


@router.patch("/admin/gallery/{photo_id}")
async def update_photo(photo_id: str, body: PhotoPatch, m=Depends(staff)):
    changes = {k: v for k, v in body.model_dump().items() if v is not None}
    if not changes:
        raise HTTPException(400, "Nothing to update")
    res = await db.gallery.update_one({"id": photo_id, "is_deleted": False}, {"$set": changes})
    if res.matched_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True}


@router.delete("/admin/gallery/{photo_id}")
async def delete_photo(photo_id: str, m=Depends(staff)):
    res = await db.gallery.update_one({"id": photo_id, "is_deleted": False},
                                      {"$set": {"is_deleted": True, "deleted_at": now_iso()}})
    if res.matched_count == 0:
        raise HTTPException(404, "Not found")
    await audit(m, "photo_delete", resource_id=photo_id)
    return {"ok": True}
