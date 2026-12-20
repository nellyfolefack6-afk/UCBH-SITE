import csv
import io
import re
import uuid
from datetime import datetime, timezone
from typing import Literal, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, EmailStr, Field

from core import SERVICE_NAMES, SERVICE_SLUGS, audit, db, now_iso
from emailer import layout, send_quietly
from roles import staff

router = APIRouter(prefix="/api/centrale")

Service = Literal["sias", "parentalis", "prevention", "dici-ailleurs", "passerelle", "silfa", "clic-et-vie"]
Level = Literal["administrative", "professionnelle", "hautement_confidentielle"]
ADMIN_FIELDS = {"_id": 0, "id": 1, "code": 1, "name": 1, "email": 1, "phone": 1, "language": 1, "summary": 1,
                "status": 1, "assignments": 1, "consents": 1, "referrals": 1, "tasks": 1, "created_at": 1,
                "updated_at": 1, "source_request_id": 1}


# ---------- policy (single place for every decision) ----------

def is_direction(m: dict) -> bool:
    return m["role"] == "admin"


def my_services(m: dict) -> set[str]:
    return set(m.get("services") or [])


def dossier_scope(m: dict) -> dict:
    """Direction sees every file; anyone else only files they are personally assigned to."""
    return {} if is_direction(m) else {"assignments.member_id": m["user_id"]}


def assigned_services(m: dict, dossier: dict) -> set[str]:
    """Services through which the caller works on this file (assignment AND current service membership)."""
    return {a["service"] for a in dossier.get("assignments", [])
            if a["member_id"] == m["user_id"] and a["service"] in my_services(m)}


def is_assigned(m: dict, dossier: dict) -> bool:
    return any(a["member_id"] == m["user_id"] for a in dossier.get("assignments", []))


def note_scope(m: dict, dossier: dict) -> dict:
    uid = m["user_id"]
    ors: list[dict] = [{"author_id": uid}, {"shared_with": uid}]
    if is_direction(m) or is_assigned(m, dossier):
        ors.append({"level": "administrative"})
    services = assigned_services(m, dossier)
    if services:
        ors.append({"level": "professionnelle", "service": {"$in": sorted(services)}})
    return {"dossier_id": dossier["id"], "$or": ors}


def can(m: dict, action: str, dossier: dict) -> bool:
    sias = "sias" in assigned_services(m, dossier)
    if action in ("edit", "referral", "task"):
        return is_direction(m) or is_assigned(m, dossier)
    if action in ("consent", "orient"):
        return is_direction(m) or sias
    if action in ("reassign", "unassign"):
        return is_direction(m)
    return False


async def load_dossier(m: dict, dossier_id: str) -> dict:
    d = await db.dossiers.find_one({"id": dossier_id, **dossier_scope(m)}, ADMIN_FIELDS)
    if not d:
        await audit(m, "dossier_denied", dossier_id=dossier_id, allowed=False)
        raise HTTPException(404, "Not found")
    return d


def require(m: dict, action: str, dossier: dict) -> None:
    if not can(m, action, dossier):
        raise HTTPException(403, "Not allowed")


async def active_staff(user_id: str) -> dict:
    u = await db.users.find_one({"user_id": user_id, "role": {"$in": ["admin", "equipe"]},
                                 "suspended": {"$ne": True}}, {"_id": 0})
    if not u:
        raise HTTPException(400, "Unknown or inactive team member")
    return u


async def notify_member(member: dict, subject: str, text: str, key: str) -> None:
    if member.get("email"):
        await send_quietly(to=[member["email"]], subject=f"La Centrale UCBH : {subject}",
                           html=layout(subject, f"<p>{text}</p><p>Connectez-vous à La Centrale UCBH pour en savoir plus. "
                                                "Aucune information confidentielle n'est incluse dans ce courriel.</p>"),
                           idempotency_key=key)


# ---------- team directory (for pickers) ----------

@router.get("/members")
async def members(_=Depends(staff)):
    people = await db.users.find({"role": {"$in": ["admin", "equipe"]}, "suspended": {"$ne": True}},
                                 {"_id": 0, "user_id": 1, "name": 1, "services": 1, "role": 1}).to_list(500)
    return [{**p, "services": p.get("services") or []} for p in people]


# ---------- dossiers ----------

class DossierIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: Optional[EmailStr] = None
    phone: str = Field("", max_length=40)
    language: str = Field("", max_length=10)
    summary: str = Field("", max_length=2000)
    source_request_id: str = Field("", max_length=60)


class DossierPatch(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=120)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(None, max_length=40)
    language: Optional[str] = Field(None, max_length=10)
    summary: Optional[str] = Field(None, max_length=2000)
    status: Optional[Literal["actif", "ferme"]] = None


@router.get("/dossiers")
async def list_dossiers(q: str = "", status: str = "", m=Depends(staff)):
    query = dict(dossier_scope(m))
    if status:
        query["status"] = status
    if q.strip():
        rx = {"$regex": re.escape(q.strip()), "$options": "i"}
        query["$or"] = [{"name": rx}, {"code": rx}, {"email": rx}, {"phone": rx}]
        await audit(m, "search", detail=q.strip()[:80])
    fields = {k: v for k, v in ADMIN_FIELDS.items() if k not in ("_id", "consents", "referrals", "tasks", "summary")}
    return await db.dossiers.find(query, {**fields, "_id": 0}) \
        .sort("created_at", -1).to_list(500)


@router.post("/dossiers", status_code=201)
async def create_dossier(body: DossierIn, m=Depends(staff)):
    if not is_direction(m) and "sias" not in my_services(m):
        raise HTTPException(403, "Only SIAS or direction can open a file")
    data = body.model_dump()
    req = None
    if body.source_request_id:
        req = await db.requests.find_one({"id": body.source_request_id}, {"_id": 0})
        if not req:
            raise HTTPException(400, "Unknown request")
        if req.get("dossier_id"):
            raise HTTPException(409, "A file already exists for this request")
    year = datetime.now(timezone.utc).year
    seq = await db.counters.find_one_and_update({"id": f"dossier-{year}"}, {"$inc": {"n": 1}}, upsert=True,
                                                return_document=True)
    assignments = []
    if "sias" in my_services(m):
        assignments.append({"service": "sias", "member_id": m["user_id"], "member_name": m.get("name", ""),
                            "assigned_at": now_iso(), "assigned_by": m["user_id"]})
    doc = {**data, "email": str(body.email or ""), "id": str(uuid.uuid4()), "code": f"UCBH-{year}-{seq['n']:04d}",
           "status": "actif", "assignments": assignments, "referrals": [], "tasks": [],
           "consents": {"data_collection": False, "info_sharing": False, "details": "", "recorded_by": "",
                        "recorded_at": ""},
           "created_by": m["user_id"], "created_at": now_iso()}
    await db.dossiers.insert_one({**doc})
    if req:
        await db.requests.update_one({"id": req["id"]}, {"$set": {"dossier_id": doc["id"], "status": "en_cours"}})
    await audit(m, "dossier_create", dossier_id=doc["id"], detail=doc["code"])
    doc.pop("_id", None)
    return doc


@router.get("/dossiers/{dossier_id}")
async def get_dossier(dossier_id: str, m=Depends(staff)):
    d = await load_dossier(m, dossier_id)
    scope = note_scope(m, d)
    notes = await db.notes.find(scope, {"_id": 0}).sort("created_at", -1).to_list(1000)
    hidden = await db.notes.count_documents({"dossier_id": d["id"]}) - len(notes)
    for n in notes:
        if n["author_id"] != m["user_id"]:
            n.pop("shared_with", None)
            n.pop("share_log", None)
    await audit(m, "dossier_view", dossier_id=d["id"], detail=f"{len(notes)} notes visibles")
    sias = "sias" in assigned_services(m, d)
    return {**d, "notes": notes, "hidden_notes": hidden,
            "permissions": {k: can(m, k, d) for k in ("edit", "consent", "orient", "reassign", "referral", "task")},
            "my_services": sorted(assigned_services(m, d)), "is_sias": sias}


@router.patch("/dossiers/{dossier_id}")
async def update_dossier(dossier_id: str, body: DossierPatch, m=Depends(staff)):
    d = await load_dossier(m, dossier_id)
    require(m, "edit", d)
    changes = {k: (str(v) if k == "email" else v) for k, v in body.model_dump().items() if v is not None}
    if not changes:
        raise HTTPException(400, "Nothing to update")
    await db.dossiers.update_one({"id": d["id"]}, {"$set": {**changes, "updated_at": now_iso()}})
    await audit(m, "dossier_edit", dossier_id=d["id"], detail=", ".join(changes))
    return {"ok": True}


class ConsentIn(BaseModel):
    data_collection: bool
    info_sharing: bool
    details: str = Field("", max_length=1000)


@router.put("/dossiers/{dossier_id}/consents")
async def set_consents(dossier_id: str, body: ConsentIn, m=Depends(staff)):
    d = await load_dossier(m, dossier_id)
    require(m, "consent", d)
    consents = {**body.model_dump(), "recorded_by": m.get("name") or m.get("email", ""), "recorded_at": now_iso()}
    await db.dossiers.update_one({"id": d["id"]}, {"$set": {"consents": consents, "updated_at": now_iso()}})
    await audit(m, "consent_update", dossier_id=d["id"],
                detail=f"collecte={body.data_collection}, partage={body.info_sharing}")
    return consents


# ---------- assignments ----------

class AssignIn(BaseModel):
    service: Service
    member_id: str


class ReassignIn(BaseModel):
    service: Service
    from_member_id: str
    to_member_id: str
    transfer_confidential: bool = False


async def _assign(m: dict, d: dict, service: str, target: dict, background: BackgroundTasks) -> None:
    if service not in (target.get("services") or []):
        raise HTTPException(400, "This member is not attached to that service")
    if any(a["service"] == service and a["member_id"] == target["user_id"] for a in d["assignments"]):
        raise HTTPException(409, "Already assigned")
    await db.dossiers.update_one({"id": d["id"]}, {"$push": {"assignments": {
        "service": service, "member_id": target["user_id"], "member_name": target.get("name", ""),
        "assigned_at": now_iso(), "assigned_by": m["user_id"]}}})
    background.add_task(notify_member, target, "un dossier vous a été attribué",
                        f"Le dossier {d['code']} vous a été attribué pour le service {SERVICE_NAMES[service]}.",
                        f"assign-{d['id']}-{service}-{target['user_id']}")


@router.post("/dossiers/{dossier_id}/assignments", status_code=201)
async def add_assignment(dossier_id: str, body: AssignIn, background: BackgroundTasks, m=Depends(staff)):
    d = await load_dossier(m, dossier_id)
    require(m, "orient", d)
    target = await active_staff(body.member_id)
    await _assign(m, d, body.service, target, background)
    await audit(m, "orientation", dossier_id=d["id"], resource_id=target["user_id"],
                detail=f"{SERVICE_NAMES[body.service]} -> {target.get('email')}")
    return {"ok": True}


@router.post("/dossiers/{dossier_id}/reassign")
async def reassign(dossier_id: str, body: ReassignIn, background: BackgroundTasks, m=Depends(staff)):
    d = await load_dossier(m, dossier_id)
    require(m, "reassign", d)
    if not any(a["service"] == body.service and a["member_id"] == body.from_member_id for a in d["assignments"]):
        raise HTTPException(400, "Unknown assignment")
    target = await active_staff(body.to_member_id)
    source = await db.users.find_one({"user_id": body.from_member_id}, {"_id": 0, "email": 1}) or {}
    await _assign(m, d, body.service, target, background)
    await db.dossiers.update_one({"id": d["id"]}, {"$pull": {"assignments": {
        "service": body.service, "member_id": body.from_member_id}}})
    moved = 0
    if body.transfer_confidential:
        res = await db.notes.update_many(
            {"dossier_id": d["id"], "author_id": body.from_member_id, "service": body.service,
             "level": "hautement_confidentielle"},
            {"$addToSet": {"shared_with": target["user_id"]},
             "$push": {"share_log": {"to": target["user_id"], "by": m["user_id"], "at": now_iso(),
                                     "reason": "Réattribution du dossier"}}})
        moved = res.modified_count
    await audit(m, "reassign", dossier_id=d["id"], resource_id=target["user_id"],
                detail=f"{SERVICE_NAMES[body.service]}: {source.get('email', body.from_member_id)} -> {target.get('email')}; "
                       f"notes hautement confidentielles transférées: {moved}")
    return {"ok": True, "transferred_notes": moved}


@router.delete("/dossiers/{dossier_id}/assignments")
async def remove_assignment(dossier_id: str, service: Service, member_id: str, m=Depends(staff)):
    d = await load_dossier(m, dossier_id)
    require(m, "unassign", d)
    res = await db.dossiers.update_one({"id": d["id"]}, {"$pull": {"assignments": {"service": service,
                                                                                    "member_id": member_id}}})
    if res.modified_count == 0:
        raise HTTPException(404, "Not found")
    await audit(m, "unassign", dossier_id=d["id"], resource_id=member_id, detail=SERVICE_NAMES[service])
    return {"ok": True}


# ---------- notes ----------

class NoteIn(BaseModel):
    service: Service
    level: Level
    body: str = Field(min_length=1, max_length=10000)


class NotePatch(BaseModel):
    body: str = Field(min_length=1, max_length=10000)


class ShareIn(BaseModel):
    member_id: str
    consent_confirmed: bool
    reason: str = Field(min_length=3, max_length=500)


@router.post("/dossiers/{dossier_id}/notes", status_code=201)
async def add_note(dossier_id: str, body: NoteIn, m=Depends(staff)):
    d = await load_dossier(m, dossier_id)
    if body.service not in assigned_services(m, d):
        raise HTTPException(403, "You can only write notes for a service you are assigned to on this file")
    doc = {**body.model_dump(), "id": str(uuid.uuid4()), "dossier_id": d["id"], "author_id": m["user_id"],
           "author_name": m.get("name", ""), "shared_with": [], "share_log": [], "created_at": now_iso()}
    await db.notes.insert_one({**doc})
    await audit(m, "note_create", dossier_id=d["id"], resource_id=doc["id"], detail=body.level)
    return doc


async def _own_note(m: dict, note_id: str) -> dict:
    n = await db.notes.find_one({"id": note_id, "author_id": m["user_id"]}, {"_id": 0})
    if not n:
        raise HTTPException(404, "Not found")
    await load_dossier(m, n["dossier_id"])
    return n


@router.patch("/notes/{note_id}")
async def edit_note(note_id: str, body: NotePatch, m=Depends(staff)):
    n = await _own_note(m, note_id)
    await db.notes.update_one({"id": n["id"]}, {"$set": {"body": body.body, "updated_at": now_iso()}})
    await audit(m, "note_edit", dossier_id=n["dossier_id"], resource_id=n["id"])
    return {"ok": True}


@router.post("/notes/{note_id}/share")
async def share_note(note_id: str, body: ShareIn, background: BackgroundTasks, m=Depends(staff)):
    n = await _own_note(m, note_id)
    d = await db.dossiers.find_one({"id": n["dossier_id"]}, {"_id": 0, "consents": 1, "code": 1})
    if not (d and d.get("consents", {}).get("info_sharing")):
        raise HTTPException(409, "No information-sharing consent recorded on this file")
    if not body.consent_confirmed:
        raise HTTPException(400, "Consent must be confirmed")
    target = await active_staff(body.member_id)
    if target["user_id"] == m["user_id"]:
        raise HTTPException(400, "Cannot share with yourself")
    if not target.get("services"):
        raise HTTPException(400, "Recipient is not an authorized professional (no service attached)")
    await db.notes.update_one({"id": n["id"]}, {
        "$addToSet": {"shared_with": target["user_id"]},
        "$push": {"share_log": {"to": target["user_id"], "by": m["user_id"], "at": now_iso(), "reason": body.reason}}})
    await audit(m, "note_share", dossier_id=n["dossier_id"], resource_id=n["id"],
                detail=f"-> {target.get('email')} ({body.reason[:120]})")
    background.add_task(notify_member, target, "une information vous a été partagée",
                        f"Une note du dossier {d['code']} a été partagée avec vous.", f"share-{n['id']}-{target['user_id']}")
    return {"ok": True}


@router.delete("/notes/{note_id}/share/{member_id}")
async def unshare_note(note_id: str, member_id: str, m=Depends(staff)):
    n = await _own_note(m, note_id)
    await db.notes.update_one({"id": n["id"]}, {"$pull": {"shared_with": member_id}})
    await audit(m, "note_unshare", dossier_id=n["dossier_id"], resource_id=n["id"], detail=member_id)
    return {"ok": True}


@router.get("/shared")
async def shared_with_me(m=Depends(staff)):
    notes = await db.notes.find({"shared_with": m["user_id"]}, {"_id": 0, "shared_with": 0, "share_log": 0}) \
        .sort("created_at", -1).to_list(500)
    codes = {d["id"]: d for d in await db.dossiers.find(
        {"id": {"$in": list({n["dossier_id"] for n in notes})}}, {"_id": 0, "id": 1, "code": 1, "name": 1}).to_list(500)}
    for n in notes:
        n["dossier_code"] = codes.get(n["dossier_id"], {}).get("code", "")
        n["dossier_name"] = codes.get(n["dossier_id"], {}).get("name", "")
    if notes:
        await audit(m, "shared_view", detail=f"{len(notes)} notes")
    return notes


# ---------- referrals & tasks ----------

class ReferralIn(BaseModel):
    partner: str = Field(min_length=2, max_length=160)
    reason: str = Field("", max_length=1000)
    follow_up_at: str = Field("", max_length=20)


class ReferralPatch(BaseModel):
    status: Literal["envoyee", "acceptee", "en_attente", "terminee", "sans_suite"]


class TaskIn(BaseModel):
    title: str = Field(min_length=2, max_length=300)
    due: str = Field("", max_length=20)
    assignee_id: str = ""


class TaskPatch(BaseModel):
    done: bool


@router.post("/dossiers/{dossier_id}/referrals", status_code=201)
async def add_referral(dossier_id: str, body: ReferralIn, m=Depends(staff)):
    d = await load_dossier(m, dossier_id)
    require(m, "referral", d)
    ref = {**body.model_dump(), "id": str(uuid.uuid4()), "status": "envoyee", "by": m.get("name", ""),
           "created_at": now_iso()}
    await db.dossiers.update_one({"id": d["id"]}, {"$push": {"referrals": ref}})
    await audit(m, "referral_create", dossier_id=d["id"], resource_id=ref["id"], detail=body.partner)
    return ref


@router.patch("/dossiers/{dossier_id}/referrals/{ref_id}")
async def update_referral(dossier_id: str, ref_id: str, body: ReferralPatch, m=Depends(staff)):
    d = await load_dossier(m, dossier_id)
    require(m, "referral", d)
    res = await db.dossiers.update_one({"id": d["id"], "referrals.id": ref_id},
                                       {"$set": {"referrals.$.status": body.status}})
    if res.matched_count == 0:
        raise HTTPException(404, "Not found")
    await audit(m, "referral_update", dossier_id=d["id"], resource_id=ref_id, detail=body.status)
    return {"ok": True}


@router.post("/dossiers/{dossier_id}/tasks", status_code=201)
async def add_task(dossier_id: str, body: TaskIn, m=Depends(staff)):
    d = await load_dossier(m, dossier_id)
    require(m, "task", d)
    assignee = body.assignee_id or m["user_id"]
    if assignee not in {a["member_id"] for a in d["assignments"]} | {m["user_id"]}:
        raise HTTPException(400, "Assignee must work on this file")
    task = {**body.model_dump(), "assignee_id": assignee, "id": str(uuid.uuid4()), "done": False,
            "by": m["user_id"], "created_at": now_iso()}
    await db.dossiers.update_one({"id": d["id"]}, {"$push": {"tasks": task}})
    await audit(m, "task_create", dossier_id=d["id"], resource_id=task["id"])
    return task


@router.patch("/dossiers/{dossier_id}/tasks/{task_id}")
async def update_task(dossier_id: str, task_id: str, body: TaskPatch, m=Depends(staff)):
    d = await load_dossier(m, dossier_id)
    require(m, "task", d)
    res = await db.dossiers.update_one({"id": d["id"], "tasks.id": task_id}, {"$set": {"tasks.$.done": body.done}})
    if res.matched_count == 0:
        raise HTTPException(404, "Not found")
    await audit(m, "task_update", dossier_id=d["id"], resource_id=task_id, detail=f"done={body.done}")
    return {"ok": True}


@router.get("/my-tasks")
async def my_tasks(m=Depends(staff)):
    pipeline = [{"$match": {**dossier_scope(m), "tasks": {"$elemMatch": {"assignee_id": m["user_id"], "done": False}}}},
                {"$unwind": "$tasks"},
                {"$match": {"tasks.assignee_id": m["user_id"], "tasks.done": False}},
                {"$project": {"_id": 0, "dossier_id": "$id", "code": 1, "name": 1, "task": "$tasks"}},
                {"$sort": {"task.due": 1}}]
    return await db.dossiers.aggregate(pipeline).to_list(500)


# ---------- export & journal ----------

@router.get("/export")
async def export_dossiers(m=Depends(staff)):
    rows = await db.dossiers.find(dossier_scope(m), {"_id": 0, "code": 1, "name": 1, "email": 1, "phone": 1,
                                                     "status": 1, "assignments": 1, "created_at": 1}).to_list(5000)
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["Code", "Nom", "Courriel", "Téléphone", "Statut", "Services", "Ouvert le"])
    for r in rows:
        w.writerow([r.get("code"), r.get("name"), r.get("email"), r.get("phone"), r.get("status"),
                    " / ".join(sorted({SERVICE_NAMES.get(a["service"], a["service"]) for a in r.get("assignments", [])})),
                    (r.get("created_at") or "")[:10]])
    await audit(m, "export", detail=f"{len(rows)} dossiers")
    return StreamingResponse(iter([buf.getvalue().encode("utf-8-sig")]), media_type="text/csv",
                             headers={"Content-Disposition": 'attachment; filename="dossiers-ucbh.csv"'})


@router.get("/journal")
async def journal(dossier_id: str = "", actor: str = "", m=Depends(staff)):
    if not is_direction(m):
        raise HTTPException(403, "Direction only")
    q = {}
    if dossier_id:
        q["dossier_id"] = dossier_id
    if actor:
        q["actor_email"] = {"$regex": re.escape(actor), "$options": "i"}
    return await db.access_log.find(q, {"_id": 0}).sort("at", -1).to_list(500)


assert set(SERVICE_SLUGS) == set(Service.__args__)
