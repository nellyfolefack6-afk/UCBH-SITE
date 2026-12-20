import re
import uuid
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from core import audit, db, now_iso
from roles import staff

# RELAIS partner schools: managed by SIAS and direction.
router = APIRouter(prefix="/api/centrale/schools")
Status = Literal["prospect", "partenaire", "inactif"]


async def coordinator(m: dict = Depends(staff)) -> dict:
    if m["role"] != "admin" and "sias" not in (m.get("services") or []):
        raise HTTPException(403, "SIAS or direction only")
    return m


class SchoolIn(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    contact_name: str = Field("", max_length=120)
    contact_role: str = Field("", max_length=120)
    email: str = Field("", max_length=160)
    phone: str = Field("", max_length=40)
    status: Status = "prospect"
    agreement_date: str = Field("", max_length=20)
    notes: str = Field("", max_length=3000)
    source_request_id: str = Field("", max_length=60)


class SchoolPatch(BaseModel):
    contact_name: Optional[str] = Field(None, max_length=120)
    contact_role: Optional[str] = Field(None, max_length=120)
    email: Optional[str] = Field(None, max_length=160)
    phone: Optional[str] = Field(None, max_length=40)
    status: Optional[Status] = None
    agreement_date: Optional[str] = Field(None, max_length=20)
    notes: Optional[str] = Field(None, max_length=3000)


@router.get("")
async def list_schools(m=Depends(coordinator)):
    schools = await db.schools.find({}, {"_id": 0}).sort("name", 1).to_list(500)
    for s in schools:
        rx = {"$regex": f"^{re.escape(s['name'])}$", "$options": "i"}
        s["requests"] = await db.requests.count_documents({"type": "relais", "organization": rx})
        s["open_requests"] = await db.requests.count_documents({"type": "relais", "organization": rx,
                                                                "status": {"$ne": "traitee"}})
    return schools


@router.post("", status_code=201)
async def create_school(body: SchoolIn, m=Depends(coordinator)):
    rx = {"$regex": f"^{re.escape(body.name.strip())}$", "$options": "i"}
    if await db.schools.find_one({"name": rx}):
        raise HTTPException(409, "School already exists")
    doc = {**body.model_dump(), "name": body.name.strip(), "id": str(uuid.uuid4()), "created_at": now_iso(),
           "created_by": m.get("email", "")}
    await db.schools.insert_one(doc.copy())
    await audit(m, "school_create", resource_id=doc["id"], detail=doc["name"])
    return doc


@router.patch("/{school_id}")
async def update_school(school_id: str, body: SchoolPatch, m=Depends(coordinator)):
    changes = {k: v for k, v in body.model_dump().items() if v is not None}
    if not changes:
        raise HTTPException(400, "Nothing to update")
    res = await db.schools.update_one({"id": school_id}, {"$set": {**changes, "updated_at": now_iso()}})
    if res.matched_count == 0:
        raise HTTPException(404, "Not found")
    await audit(m, "school_edit", resource_id=school_id, detail=", ".join(changes))
    return {"ok": True}
