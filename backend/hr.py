import uuid
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field

from core import audit, db, now_iso
from roles import staff

# Confidential HR records: direction only, separate from beneficiary files and complaints.
router = APIRouter(prefix="/api/rh")
Kind = Literal["employe", "benevole", "contractuel", "stagiaire"]
EntryKind = Literal["note", "contrat", "formation", "evaluation", "absence", "depart"]


async def direction(m: dict = Depends(staff)) -> dict:
    if m["role"] != "admin":
        await audit(m, "hr_denied", detail="Accès aux dossiers RH refusé", allowed=False)
        raise HTTPException(403, "Direction only")
    return m


class PersonIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: Optional[EmailStr] = None
    phone: str = Field("", max_length=40)
    kind: Kind = "employe"
    position: str = Field("", max_length=160)
    service: str = Field("", max_length=40)
    start_date: str = Field("", max_length=20)
    end_date: str = Field("", max_length=20)


class PersonPatch(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=120)
    phone: Optional[str] = Field(None, max_length=40)
    kind: Optional[Kind] = None
    position: Optional[str] = Field(None, max_length=160)
    service: Optional[str] = Field(None, max_length=40)
    start_date: Optional[str] = Field(None, max_length=20)
    end_date: Optional[str] = Field(None, max_length=20)
    status: Optional[Literal["actif", "inactif"]] = None


class EntryIn(BaseModel):
    kind: EntryKind = "note"
    date: str = Field("", max_length=20)
    body: str = Field(min_length=1, max_length=8000)


@router.get("")
async def list_people(m=Depends(direction)):
    rows = await db.hr_records.find({}, {"_id": 0, "entries": 0}).sort("name", 1).to_list(1000)
    await audit(m, "hr_list", detail=f"{len(rows)} dossiers RH")
    return rows


@router.post("", status_code=201)
async def create_person(body: PersonIn, m=Depends(direction)):
    doc = {**body.model_dump(), "email": str(body.email or ""), "id": str(uuid.uuid4()), "status": "actif",
           "entries": [], "created_by": m.get("email", ""), "created_at": now_iso()}
    await db.hr_records.insert_one(doc.copy())
    await audit(m, "hr_create", resource_id=doc["id"], detail=doc["name"])
    return doc


async def _load(pid: str) -> dict:
    doc = await db.hr_records.find_one({"id": pid}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Not found")
    return doc


@router.get("/{pid}")
async def get_person(pid: str, m=Depends(direction)):
    doc = await _load(pid)
    await audit(m, "hr_view", resource_id=pid, detail=doc["name"])
    return doc


@router.patch("/{pid}")
async def update_person(pid: str, body: PersonPatch, m=Depends(direction)):
    doc = await _load(pid)
    changes = {k: v for k, v in body.model_dump().items() if v is not None}
    if not changes:
        raise HTTPException(400, "Nothing to update")
    await db.hr_records.update_one({"id": pid}, {"$set": {**changes, "updated_at": now_iso()}})
    await audit(m, "hr_edit", resource_id=pid, detail=f"{doc['name']}: {', '.join(changes)}")
    return {"ok": True}


@router.post("/{pid}/entries", status_code=201)
async def add_entry(pid: str, body: EntryIn, m=Depends(direction)):
    doc = await _load(pid)
    entry = {**body.model_dump(), "id": str(uuid.uuid4()), "by": m.get("name") or m.get("email", ""), "at": now_iso()}
    await db.hr_records.update_one({"id": pid}, {"$push": {"entries": entry}, "$set": {"updated_at": now_iso()}})
    await audit(m, "hr_entry", resource_id=pid, detail=f"{doc['name']}: {body.kind}")
    return entry
