import asyncio
import logging
import time
import uuid
from collections import defaultdict
from contextlib import suppress
from datetime import datetime, timezone
from html import escape
from typing import Literal, Optional
from zoneinfo import ZoneInfo

from fastapi import APIRouter, BackgroundTasks, Depends, FastAPI, HTTPException, Request
from pydantic import BaseModel, EmailStr, Field
from pymongo import ASCENDING, DESCENDING, IndexModel
from starlette.middleware.cors import CORSMiddleware
import os

from core import TEAM_EMAIL, client, db, now_iso
import centrale
import complaints
import gallery
import code_export
import hr
import jobs
import schools
from emailer import layout, rows, send_quietly
import payments
import roles
from roles import staff
from seed import seed_content, seed_documents

try:
    from backend.clerk_auth import clerk_router
except ModuleNotFoundError:
    from clerk_auth import clerk_router

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

INDEXES: dict[str, list[IndexModel]] = {
    "requests": [IndexModel([("id", ASCENDING)], name="id", unique=True),
                 IndexModel([("type", ASCENDING), ("created_at", DESCENDING)], name="type_created"),
                 IndexModel([("workshop_id", ASCENDING)], name="workshop")],
    "workshops": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "sessions": [IndexModel([("id", ASCENDING)], name="id", unique=True),
                 IndexModel([("workshop_id", ASCENDING), ("starts_at", ASCENDING)], name="workshop_start")],
    "events": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "jobs": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "users": [IndexModel([("user_id", ASCENDING)], name="user_id", unique=True)],
    "dossiers": [IndexModel([("id", ASCENDING)], name="id", unique=True),
                 IndexModel([("code", ASCENDING)], name="code", unique=True),
                 IndexModel([("assignments.member_id", ASCENDING)], name="assignee")],
    "notes": [IndexModel([("id", ASCENDING)], name="id", unique=True),
              IndexModel([("dossier_id", ASCENDING), ("created_at", DESCENDING)], name="dossier"),
              IndexModel([("shared_with", ASCENDING)], name="shared")],
    "access_log": [IndexModel([("at", DESCENDING)], name="at"), IndexModel([("dossier_id", ASCENDING)], name="dossier")],
    "hr_records": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "schools": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "complaints": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "gallery": [IndexModel([("id", ASCENDING)], name="id", unique=True), IndexModel([("album", ASCENDING)], name="album")],
    "documents": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "payment_transactions": [IndexModel([("session_id", ASCENDING)], name="session_id", unique=True)],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


app = FastAPI()
api_router = APIRouter(prefix="/api")

# ---------- public content ----------

def _upcoming(sessions: list[dict]) -> list[dict]:
    cutoff = datetime.now(ZoneInfo("America/Toronto")).strftime("%Y-%m-%dT%H:%M")
    return sorted([s for s in sessions if s.get("active", True) and s["starts_at"][:16] >= cutoff],
                  key=lambda s: s["starts_at"])


async def _seats_taken(session_id: str) -> int:
    return await db.requests.count_documents({"type": {"$in": ["registration", "declic"]}, "session_id": session_id,
                                              "waitlisted": {"$ne": True}})


async def _take_seat(session: dict, force: bool = False) -> bool:
    """Atomically reserve a seat on the session counter; False when full."""
    if "seats_taken" not in session:
        await db.sessions.update_one({"id": session["id"], "seats_taken": {"$exists": False}},
                                     {"$set": {"seats_taken": await _seats_taken(session["id"])}})
    cond = {} if force else {"$expr": {"$lt": ["$seats_taken", "$capacity"]}}
    res = await db.sessions.update_one({"id": session["id"], **cond}, {"$inc": {"seats_taken": 1}})
    return res.modified_count == 1


async def _public_sessions(query: dict | None = None) -> list[dict]:
    sessions = await db.sessions.find({"active": True, **(query or {})}, {"_id": 0}).to_list(1000)
    taken = {r["_id"]: r["n"] for r in await db.requests.aggregate([
        {"$match": {"type": {"$in": ["registration", "declic"]}, "session_id": {"$ne": ""}, "waitlisted": {"$ne": True}}},
        {"$group": {"_id": "$session_id", "n": {"$sum": 1}}}]).to_list(1000)}
    for s in sessions:
        if s.get("capacity"):
            s["seats_left"] = max(0, s["capacity"] - s.get("seats_taken", taken.get(s["id"], 0)))
    return sessions


@api_router.get("/programs/declic/sessions")
async def declic_sessions():
    ids = [w["id"] for w in await db.workshops.find({"program": "declic", "active": True}, {"id": 1}).to_list(10)]
    return _upcoming(await _public_sessions({"workshop_id": {"$in": ids}}))


@api_router.get("/health")
async def health():
    return {"ok": True}


@api_router.get("/workshops")
async def public_workshops():
    workshops = await db.workshops.find({"active": True, "program": {"$in": [None, ""]}}, {"_id": 0}) \
        .sort("order", 1).to_list(100)
    sessions = await _public_sessions()
    for w in workshops:
        w["sessions"] = _upcoming([s for s in sessions if s["workshop_id"] == w["id"]])
    return workshops


@api_router.get("/events")
async def public_events():
    return await db.events.find({"active": True}, {"_id": 0}).sort("order", 1).to_list(100)


@api_router.get("/documents")
async def public_documents():
    return await db.documents.find({"active": True}, {"_id": 0}).sort("order", 1).to_list(100)


@api_router.get("/jobs")
async def public_jobs():
    return await db.jobs.find({"active": True}, {"_id": 0}).sort("created_at", -1).to_list(100)


# ---------- visitor requests ----------

RequestType = Literal["appointment", "registration", "volunteer", "partner", "declic", "jeex", "relais"]
TYPE_LABELS = {"appointment": "Rendez-vous", "registration": "Inscription à un atelier",
               "volunteer": "Bénévolat", "partner": "Partenariat", "declic": "Inscription familiale DÉCLIC",
               "jeex": "Accompagnement JEEX", "relais": "Demande professionnelle RELAIS"}
RELAIS_KINDS = {"relais": "Demande de relais pour un élève", "ecole_partenaire": "Devenir une école partenaire",
                "contact": "Communiquer avec l'équipe"}
_hits: dict[str, list[float]] = defaultdict(list)
_confirmed: dict[str, float] = {}


def _rate_limit(key: str, limit: int = 6, window: int = 600) -> None:
    t = time.time()
    _hits[key] = [x for x in _hits[key] if t - x < window]
    if len(_hits[key]) >= limit:
        raise HTTPException(429, "Too many requests, please try again later")
    _hits[key].append(t)


class RequestIn(BaseModel):
    type: RequestType
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field("", max_length=40)
    service: str = Field("", max_length=80)
    language: Literal["fr", "en", "es", "ar", ""] = ""
    availability: str = Field("", max_length=300)
    organization: str = Field("", max_length=160)
    message: str = Field("", max_length=3000)
    workshop_id: str = Field("", max_length=60)
    session_id: str = Field("", max_length=60)
    child_name: str = Field("", max_length=120)
    grade: str = Field("", max_length=40)
    situation: Literal["", "scolarise", "descolarise", "en_emploi", "reorientation"] = ""
    role: str = Field("", max_length=120)
    relais_kind: Literal["", "relais", "ecole_partenaire", "contact"] = ""
    consent_confirmed: bool = False
    student_info: str = Field("", max_length=3000)
    consent: bool = False
    lang: Literal["fr", "en"] = "fr"


def _confirmation(doc: dict) -> tuple[str, str]:
    title = doc["workshop_title_en" if doc["lang"] == "en" else "workshop_title_fr"]
    if doc.get("waitlisted"):
        name, when = escape(doc["name"]), escape(doc.get("session_label", ""))
        if doc["lang"] == "en":
            return (f"Waiting list: {title}", layout("You are on the waiting list", (
                f"<p>Hello {name},</p><p>The session of <strong>{escape(title)}</strong> on {when} is full. "
                "You are on the waiting list and we will write to you as soon as a seat frees up.</p>"
                "<p>The UCBH team</p>")))
        return (f"Liste d'attente : {title}", layout("Vous êtes sur la liste d'attente", (
            f"<p>Bonjour {name},</p><p>La séance de l'atelier <strong>{escape(title)}</strong> du {when} est complète. "
            "Vous êtes inscrit(e) sur la liste d'attente : nous vous écrirons dès qu'une place se libère.</p>"
            "<p>L'équipe UCBH</p>")))
    when = doc.get("session_label", "")
    name = escape(doc["name"])
    if doc["lang"] == "en":
        when_html = f"<p>Date: <strong>{escape(when)}</strong></p>" if when else \
            "<p>We will write to you as soon as the next date is set.</p>"
        return (f"Your registration: {title}", layout("Your registration is confirmed", (
            f"<p>Hello {name},</p><p>We have received your registration for the workshop "
            f"<strong>{escape(title)}</strong>.</p>{when_html}"
            '<p>Questions? Reply to this email or call <a href="tel:+12269858816">(226) 985-8816</a>.</p>'
            "<p>See you soon,<br>The UCBH team</p>")))
    when_html = f"<p>Date : <strong>{escape(when)}</strong></p>" if when else \
        "<p>Nous vous écrirons dès que la prochaine date sera fixée.</p>"
    return (f"Votre inscription : {title}", layout("Votre inscription est confirmée", (
        f"<p>Bonjour {name},</p><p>Nous avons bien reçu votre inscription à l'atelier "
        f"<strong>{escape(title)}</strong>.</p>{when_html}"
        '<p>Une question ? Répondez à ce courriel ou appelez le <a href="tel:+12269858816">(226) 985-8816</a>.</p>'
        "<p>À bientôt,<br>L'équipe UCBH</p>")))


async def _notify(doc: dict) -> None:
    fields = [("Type", TYPE_LABELS[doc["type"]]), ("Nom", doc["name"]), ("Courriel", doc["email"]),
              ("Téléphone", doc["phone"]), ("Organisme", doc["organization"]), ("Service", doc["service"]),
              ("Atelier", doc.get("workshop_title_fr", "")), ("Date", doc.get("session_label", "")),
              ("Langue préférée", doc["language"]), ("Disponibilités", doc["availability"]),
              ("Enfant", doc.get("child_name", "")), ("Année scolaire / âge", doc.get("grade", "")),
              ("Fonction", doc.get("role", "")), ("Objet RELAIS", RELAIS_KINDS.get(doc.get("relais_kind", ""), "")),
              ("Message", "" if doc["type"] == "relais" else doc["message"])]
    if doc["type"] == "relais":
        fields.append(("Renseignements", "Consultables uniquement dans La Centrale UCBH"))
    await send_quietly(to=[TEAM_EMAIL], subject=f"Nouvelle demande : {TYPE_LABELS[doc['type']]} ({doc['name']})",
                       html=layout(f"Nouvelle demande : {TYPE_LABELS[doc['type']]}",
                                   rows(fields) + "<p>Retrouvez-la dans l'espace de gestion du site.</p>"),
                       idempotency_key=f"req-team-{doc['id']}")
    if doc["type"] == "registration" or (doc["type"] == "declic" and doc.get("session_id")):
        email = doc["email"].lower()
        if time.time() - _confirmed.get(email, 0) > 600:
            _confirmed[email] = time.time()
            subject, html = _confirmation(doc)
            await send_quietly(to=[doc["email"]], subject=subject, html=html, idempotency_key=f"req-conf-{doc['id']}")
    if doc["type"] in ("declic", "jeex", "appointment"):
        await _send_documents(doc)


_docs_sent: dict[str, float] = {}


async def _send_documents(doc: dict) -> None:
    key = doc["type"] if doc["type"] != "appointment" else (doc["service"] or "sias")
    lst = await db.documents.find_one({"service": key, "active": True}, {"_id": 0})
    email = doc["email"].lower()
    if not lst or time.time() - _docs_sent.get(email, 0) < 600:
        return
    _docs_sent[email] = time.time()
    en = doc["lang"] == "en"
    items = [x for x in (lst["items_en" if en else "items_fr"] or "").split("\n") if x.strip()]
    if not items:
        return
    title = lst["title_en" if en else "title_fr"]
    li = "".join(f"<li style='margin:4px 0'>{escape(x)}</li>" for x in items)
    name = escape(doc["name"])
    if en:
        subject, heading = f"We received your request: {title}", "Your request has been received"
        body = (f"<p>Hello {name},</p><p>Thank you. Our team will contact you shortly.</p>"
                f"<p>To save time, here is what you can bring if you have it (nothing is mandatory):</p><ul>{li}</ul>"
                '<p>Questions? Reply to this email or call <a href="tel:+12269858816">(226) 985-8816</a>.</p>'
                "<p>See you soon,<br>The UCBH team</p>")
    else:
        subject, heading = f"Nous avons reçu votre demande : {title}", "Votre demande est bien reçue"
        body = (f"<p>Bonjour {name},</p><p>Merci. Notre équipe communiquera avec vous rapidement.</p>"
                f"<p>Pour gagner du temps, voici ce que vous pouvez apporter si vous l'avez (rien n'est obligatoire) :</p><ul>{li}</ul>"
                '<p>Des questions ? Répondez à ce courriel ou appelez le <a href="tel:+12269858816">(226) 985-8816</a>.</p>'
                "<p>À bientôt,<br>L'équipe de l'UCBH</p>")
    await send_quietly(to=[doc["email"]], subject=subject, html=layout(heading, body),
                       idempotency_key=f"req-docs-{doc['id']}")


def _session_label(starts_at: str, lang: str) -> str:
    try:
        d = datetime.fromisoformat(starts_at)
    except ValueError:
        return starts_at
    return d.strftime("%Y-%m-%d %H:%M")


@api_router.post("/requests", status_code=201)
async def create_request(body: RequestIn, request: Request, background: BackgroundTasks):
    trusted = os.environ.get("TRUSTED_CLIENT_IP_HEADER")
    ip = (trusted and request.headers.get(trusted)) or \
        (request.headers.get("x-forwarded-for") or (request.client.host if request.client else "")).split(",")[-1].strip()
    _rate_limit(f"ip:{ip}")
    doc = body.model_dump()
    doc["consent_at"] = now_iso() if body.consent else None
    doc["email"] = str(body.email)
    if body.type == "registration":
        workshop = await db.workshops.find_one({"id": body.workshop_id, "active": True, "program": {"$in": [None, ""]}},
                                               {"_id": 0})
        if not workshop:
            raise HTTPException(400, "Unknown workshop")
        doc["workshop_title_fr"], doc["workshop_title_en"] = workshop["title_fr"], workshop["title_en"]
        if body.session_id:
            session = await db.sessions.find_one({"id": body.session_id, "workshop_id": body.workshop_id, "active": True},
                                                 {"_id": 0})
            if not session:
                raise HTTPException(400, "Unknown session")
            doc["session_starts_at"] = session["starts_at"]
            if session.get("capacity"):
                doc["waitlisted"] = not await _take_seat(session)
            doc["session_label"] = _session_label(session["starts_at"], body.lang)
    elif body.type == "declic" and body.session_id:
        session = await db.sessions.find_one({"id": body.session_id, "active": True}, {"_id": 0})
        program = session and await db.workshops.find_one({"id": session["workshop_id"], "program": "declic"}, {"_id": 0})
        if not program:
            raise HTTPException(400, "Unknown session")
        doc.update(workshop_id=program["id"], workshop_title_fr=program["title_fr"], workshop_title_en=program["title_en"],
                   session_starts_at=session["starts_at"], session_label=_session_label(session["starts_at"], body.lang))
        if session.get("capacity"):
            doc["waitlisted"] = not await _take_seat(session)
    else:
        doc["workshop_id"] = doc["session_id"] = ""
    if body.type == "relais":
        if len(body.organization.strip()) < 2 or not body.relais_kind:
            raise HTTPException(400, "Establishment and request kind are required")
        if body.student_info.strip() and not body.consent_confirmed:
            raise HTTPException(400, "Consent is required before sharing student information")
        doc["service"] = "passerelle"
    else:
        doc["student_info"], doc["consent_confirmed"], doc["relais_kind"] = "", False, ""
    if body.type in ("declic", "jeex"):
        doc["service"] = "passerelle"
    doc.update(id=str(uuid.uuid4()), status="nouvelle", note="", created_at=now_iso())
    await db.requests.insert_one({**doc})
    background.add_task(_notify, doc)
    return {"id": doc["id"], "status": "received", "waitlisted": bool(doc.get("waitlisted"))}


# ---------- staff area ----------

class RequestPatch(BaseModel):
    status: Optional[Literal["nouvelle", "en_cours", "traitee"]] = None
    waitlisted: Optional[bool] = None
    note: Optional[str] = Field(None, max_length=3000)


def request_scope(m: dict) -> dict:
    """Direction and SIAS handle every website request; other services see requests for their own service."""
    services = m.get("services") or []
    if m["role"] == "admin" or "sias" in services:
        return {}
    return {"type": "appointment", "service": {"$in": services}}


@api_router.get("/admin/stats")
async def admin_stats(m=Depends(staff)):
    out = {}
    scope = request_scope(m)
    for t in TYPE_LABELS:
        out[t] = {"total": await db.requests.count_documents({"$and": [scope, {"type": t}]}),
                  "new": await db.requests.count_documents({"$and": [scope, {"type": t, "status": "nouvelle"}]})}
    paid = await db.payment_transactions.find({"payment_status": "paid"}, {"_id": 0, "amount_cents": 1}).to_list(5000)
    out["donations"] = {"count": len(paid), "total_cents": sum(p.get("amount_cents", 0) for p in paid)}
    return out


@api_router.get("/admin/requests")
async def admin_requests(type: Optional[RequestType] = None, status: Optional[str] = None,
                         workshop_id: Optional[str] = None, m=Depends(staff)):
    q = request_scope(m)
    if type:
        q = {"$and": [q, {"type": type}]} if "type" in q else {**q, "type": type}
    if status:
        q["status"] = status
    if workshop_id:
        q["workshop_id"] = workshop_id
    return await db.requests.find(q, {"_id": 0}).sort("created_at", -1).to_list(1000)


@api_router.patch("/admin/requests/{request_id}")
async def admin_update_request(request_id: str, body: RequestPatch, member=Depends(staff)):
    changes = {k: v for k, v in body.model_dump().items() if v is not None}
    if not changes:
        raise HTTPException(400, "Nothing to update")
    changes.update(updated_at=now_iso(), updated_by=member.get("email", ""))
    before = await db.requests.find_one({"id": request_id, **request_scope(member)}, {"_id": 0})
    if not before:
        raise HTTPException(404, "Not found")
    doc = await db.requests.find_one_and_update({"id": request_id}, {"$set": changes},
                                                projection={"_id": 0}, return_document=True)
    if before.get("waitlisted") and changes.get("waitlisted") is False:
        doc["over_capacity"] = await _confirm_seat(doc)
    return doc


async def _confirm_seat(doc: dict) -> bool:
    session = await db.sessions.find_one({"id": doc.get("session_id")}, {"_id": 0})
    over = False
    if session and session.get("capacity"):
        over = not await _take_seat(session)
        if over:
            await _take_seat({**session, "seats_taken": 0}, force=True)
    en = doc.get("lang") == "en"
    title = escape(doc.get("workshop_title_en" if en else "workshop_title_fr", ""))
    when = escape(doc.get("session_label", ""))
    subject = f"Your seat is confirmed: {title}" if en else f"Votre place est confirmée : {title}"
    body = (f"<p>{'Good news! A seat is now available for' if en else 'Bonne nouvelle ! Une place est disponible pour'} "
            f"<strong>{title}</strong> ({when}).</p>")
    await send_quietly(to=[doc["email"]], subject=subject, html=layout(subject, body),
                       idempotency_key=f"seat-{doc['id']}")
    return over


class WorkshopIn(BaseModel):
    icon: str = Field("FileText", max_length=40)
    title_fr: str = Field(min_length=2, max_length=160)
    title_en: str = Field(min_length=2, max_length=160)
    summary_fr: str = Field("", max_length=400)
    summary_en: str = Field("", max_length=400)
    description_fr: str = Field("", max_length=4000)
    description_en: str = Field("", max_length=4000)
    order: int = 0
    active: bool = True


class SessionIn(BaseModel):
    workshop_id: str
    starts_at: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}")
    location_fr: str = Field("", max_length=200)
    location_en: str = Field("", max_length=200)
    capacity: int = Field(0, ge=0, le=500)
    active: bool = True


class EventIn(BaseModel):
    kind: Literal["recurrent", "saisonnier", "ponctuel"] = "ponctuel"
    title_fr: str = Field(min_length=2, max_length=160)
    title_en: str = Field(min_length=2, max_length=160)
    description_fr: str = Field("", max_length=3000)
    description_en: str = Field("", max_length=3000)
    when_fr: str = Field("", max_length=160)
    when_en: str = Field("", max_length=160)
    location: str = Field("", max_length=200)
    order: int = 0
    active: bool = True


class JobIn(BaseModel):
    kind: Literal["emploi", "etudiant", "benevolat", "stage", "consultant"] = "emploi"
    title_fr: str = Field(min_length=2, max_length=160)
    title_en: str = Field(min_length=2, max_length=160)
    description_fr: str = Field("", max_length=4000)
    description_en: str = Field("", max_length=4000)
    deadline: str = Field("", max_length=40)
    active: bool = True


class DocumentListIn(BaseModel):
    service: str = Field("", max_length=40)
    title_fr: str = Field(min_length=2, max_length=160)
    title_en: str = Field(min_length=2, max_length=160)
    items_fr: str = Field("", max_length=4000)
    items_en: str = Field("", max_length=4000)
    order: int = 0
    active: bool = True


RESOURCES = {"workshops": WorkshopIn, "sessions": SessionIn, "events": EventIn, "jobs": JobIn,
             "documents": DocumentListIn}


def register_crud(name: str, model: type[BaseModel]) -> None:
    coll = db[name]

    async def check_parent(body):
        if name == "sessions" and not await db.workshops.find_one({"id": body.workshop_id, "archived": {"$ne": True}}):
            raise HTTPException(400, "Unknown workshop")

    @api_router.get(f"/admin/{name}", name=f"list_{name}")
    async def list_items(_=Depends(staff)):
        return await coll.find({"archived": {"$ne": True}}, {"_id": 0}).to_list(1000)

    @api_router.post(f"/admin/{name}", status_code=201, name=f"create_{name}")
    async def create_item(body: model, _=Depends(staff)):
        await check_parent(body)
        doc = {**body.model_dump(), "id": str(uuid.uuid4()), "created_at": now_iso()}
        await coll.insert_one({**doc})
        return doc

    @api_router.put(f"/admin/{name}/{{item_id}}", name=f"update_{name}")
    async def update_item(item_id: str, body: model, _=Depends(staff)):
        await check_parent(body)
        doc = await coll.find_one_and_update({"id": item_id}, {"$set": {**body.model_dump(), "updated_at": now_iso()}},
                                             projection={"_id": 0}, return_document=True)
        if not doc:
            raise HTTPException(404, "Not found")
        return doc

    @api_router.delete(f"/admin/{name}/{{item_id}}", name=f"delete_{name}")
    async def delete_item(item_id: str, _=Depends(staff)):
        archived = {"$set": {"archived": True, "active": False, "updated_at": now_iso()}}
        if name == "workshops" and await coll.find_one({"id": item_id, "program": {"$nin": [None, ""]}}):
            raise HTTPException(400, "Program sessions container cannot be deleted")
        if (await coll.update_one({"id": item_id, "archived": {"$ne": True}}, archived)).matched_count == 0:
            raise HTTPException(404, "Not found")
        if name == "workshops":
            await db.sessions.update_many({"workshop_id": item_id}, archived)
        return {"deleted": item_id}


for _name, _model in RESOURCES.items():
    register_crud(_name, _model)


app.include_router(api_router)
app.include_router(roles.router)
app.include_router(payments.router)
app.include_router(centrale.router)
app.include_router(complaints.router)
app.include_router(gallery.router)
app.include_router(code_export.router)
app.include_router(hr.router)
app.include_router(jobs.router)
app.include_router(schools.router)
app.include_router(clerk_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup():
    app.state.index_task = asyncio.create_task(ensure_indexes())
    await roles.move_retired_roles()
    await seed_content(db)
    await seed_documents(db)
    for old, new in (("tremplin", "passerelle"), ("permanence", "prevention")):
        await db.requests.update_many({"service": old}, {"$set": {"service": new}})
    await payments.sync_catalog_on_startup()


@app.on_event("shutdown")
async def shutdown_db_client():
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()
