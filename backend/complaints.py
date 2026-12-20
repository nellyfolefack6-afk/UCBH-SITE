import re
import uuid
from datetime import datetime, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from core import audit, db, now_iso
from roles import staff

# Confidential complaints register: direction only, separate collection from beneficiary files.
router = APIRouter(prefix="/api/plaintes")
async def direction(m: dict = Depends(staff)) -> dict:
    if m["role"] != "admin":
        await audit(m, "complaint_denied", detail="Accès au registre des plaintes refusé", allowed=False)
        raise HTTPException(403, "Direction only")
    return m
Status = Literal["recue", "en_examen", "resolue", "fermee"]
FIELDS = {"_id": 0}


class ComplaintIn(BaseModel):
    received_at: str = Field("", max_length=20)
    channel: Literal["courriel", "telephone", "en_personne", "courrier", "formulaire", "autre"] = "courriel"
    anonymous: bool = False
    complainant_name: str = Field("", max_length=120)
    complainant_contact: str = Field("", max_length=160)
    concerns: str = Field("general", max_length=40)
    subject: str = Field(min_length=3, max_length=200)
    description: str = Field(min_length=3, max_length=8000)
    severity: Literal["faible", "moyenne", "elevee"] = "moyenne"


class ComplaintPatch(BaseModel):
    status: Optional[Status] = None
    severity: Optional[Literal["faible", "moyenne", "elevee"]] = None
    subject: Optional[str] = Field(None, min_length=3, max_length=200)
    concerns: Optional[str] = Field(None, max_length=40)


class EntryIn(BaseModel):
    kind: Literal["note", "action", "decision"] = "note"
    body: str = Field(min_length=1, max_length=8000)


@router.get("")
async def list_complaints(q: str = "", status: str = "", m=Depends(direction)):
    query: dict = {}
    if status:
        query["status"] = status
    if q.strip():
        rx = {"$regex": re.escape(q.strip()), "$options": "i"}
        query["$or"] = [{"code": rx}, {"subject": rx}, {"complainant_name": rx}]
    rows = await db.complaints.find(query, {"_id": 0, "entries": 0, "description": 0}).sort("created_at", -1).to_list(500)
    await audit(m, "complaint_list", detail=f"{len(rows)} plaintes")
    return rows


@router.post("", status_code=201)
async def create_complaint(body: ComplaintIn, m=Depends(direction)):
    year = datetime.now(timezone.utc).year
    seq = await db.counters.find_one_and_update({"id": f"plainte-{year}"}, {"$inc": {"n": 1}}, upsert=True,
                                                return_document=True)
    doc = {**body.model_dump(), "id": str(uuid.uuid4()), "code": f"PL-{year}-{seq['n']:04d}", "status": "recue",
           "entries": [], "created_by": m.get("name") or m.get("email", ""), "created_at": now_iso()}
    if body.anonymous:
        doc["complainant_name"] = doc["complainant_contact"] = ""
    await db.complaints.insert_one(doc.copy())
    await audit(m, "complaint_create", resource_id=doc["id"], detail=doc["code"])
    return doc


async def _load(complaint_id: str) -> dict:
    doc = await db.complaints.find_one({"id": complaint_id}, FIELDS)
    if not doc:
        raise HTTPException(404, "Not found")
    return doc


@router.get("/{complaint_id}")
async def get_complaint(complaint_id: str, m=Depends(direction)):
    doc = await _load(complaint_id)
    await audit(m, "complaint_view", resource_id=doc["id"], detail=doc["code"])
    return doc


@router.patch("/{complaint_id}")
async def update_complaint(complaint_id: str, body: ComplaintPatch, m=Depends(direction)):
    doc = await _load(complaint_id)
    changes = {k: v for k, v in body.model_dump().items() if v is not None}
    if not changes:
        raise HTTPException(400, "Nothing to update")
    await db.complaints.update_one({"id": doc["id"]}, {"$set": {**changes, "updated_at": now_iso()}})
    await audit(m, "complaint_edit", resource_id=doc["id"], detail=f"{doc['code']}: {', '.join(changes)}")
    return {"ok": True}


@router.post("/{complaint_id}/entries", status_code=201)
async def add_entry(complaint_id: str, body: EntryIn, m=Depends(direction)):
    doc = await _load(complaint_id)
    entry = {**body.model_dump(), "id": str(uuid.uuid4()), "by": m.get("name") or m.get("email", ""), "at": now_iso()}
    await db.complaints.update_one({"id": doc["id"]}, {"$push": {"entries": entry}, "$set": {"updated_at": now_iso()}})
    await audit(m, "complaint_entry", resource_id=doc["id"], detail=f"{doc['code']}: {body.kind}")
    return entry
