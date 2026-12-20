import gzip
import hmac
import logging
import os
import uuid
from html import escape
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import requests
from bson import json_util
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response
from starlette.concurrency import run_in_threadpool

from core import SERVICE_NAMES, audit, db, now_iso
from emailer import layout, send_quietly
from roles import require_role
from storage import APP_NAME, get_object, put_object

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api")
direction = require_role("admin")
TZ = ZoneInfo("America/Toronto")
# Never exported in backups: Stripe idempotency noise and the dry-run outbox.
SKIP_BACKUP = {"email_outbox"}


def _check_cron(request: Request) -> None:
    secret = os.environ.get("WEBHOOK_CRON_SECRET", "")
    auth = request.headers.get("authorization", "")
    token = auth[7:] if auth.lower().startswith("bearer ") else ""
    if not secret or not token or not hmac.compare_digest(token, secret):
        raise HTTPException(401, "Unauthorized")


async def _claim_run(run_id: str, job: str) -> bool:
    if not run_id:
        run_id = f"{job}-{datetime.now(timezone.utc).strftime('%Y%m%d%H')}"
    res = await db.cron_runs.update_one({"run_id": run_id}, {"$setOnInsert": {"job": job, "at": now_iso()}}, upsert=True)
    return res.upserted_id is not None


async def _run_id(request: Request) -> str:
    try:
        body = await request.json()
    except Exception:
        body = {}
    return request.headers.get("x-webhook-id") or (body or {}).get("run_id") or ""


# ---------- workshop reminders (day before) ----------

async def send_reminders() -> int:
    tomorrow = (datetime.now(TZ) + timedelta(days=1)).strftime("%Y-%m-%d")
    sessions = await db.sessions.find({"active": True, "starts_at": {"$regex": f"^{tomorrow}"}}, {"_id": 0}).to_list(200)
    sent = 0
    for s in sessions:
        regs = await db.requests.find({"type": {"$in": ["registration", "declic"]}, "session_id": s["id"], "waitlisted": {"$ne": True},
                                       "reminder_sent": {"$ne": True}}, {"_id": 0}).to_list(500)
        for r in regs:
            en, name = r.get("lang") == "en", escape(r["name"])
            title = escape(r.get("workshop_title_en" if en else "workshop_title_fr", ""))
            where = escape(s.get("location_en" if en else "location_fr") or "")
            hour = s["starts_at"][11:16]
            if en:
                subject, head = f"Reminder: {title} tomorrow", "See you tomorrow"
                body = (f"<p>Hello {name},</p><p>A friendly reminder: the workshop <strong>{title}</strong> "
                        f"takes place tomorrow at {hour}{f', {where}' if where else ''}.</p>"
                        "<p>Can't make it? Just reply to this email so we can offer your seat.</p><p>The UCBH team</p>")
            else:
                subject, head = f"Rappel : {title} demain", "À demain !"
                body = (f"<p>Bonjour {name},</p><p>Petit rappel : l'atelier <strong>{title}</strong> "
                        f"a lieu demain à {hour.replace(':', ' h ')}{f', {where}' if where else ''}.</p>"
                        "<p>Un empêchement ? Répondez simplement à ce courriel pour libérer votre place.</p><p>L'équipe UCBH</p>")
            ok = await send_quietly(to=[r["email"]], subject=subject, html=layout(head, body),
                                    idempotency_key=f"reminder-{r['id']}")
            if ok:
                await db.requests.update_one({"id": r["id"]}, {"$set": {"reminder_sent": True}})
                sent += 1
    logger.info("Workshop reminders sent: %s", sent)
    return sent


@router.post("/cron/workshop-reminders", status_code=202)
async def cron_reminders(request: Request, background: BackgroundTasks):
    # Cron endpoints must ack 2xx immediately; enqueue/background the actual work.
    _check_cron(request)
    if await _claim_run(await _run_id(request), "reminders"):
        background.add_task(send_reminders)
    return {"accepted": True}


# ---------- weekly backup ----------

async def run_backup(actor: str = "cron") -> dict:
    dump = {}
    for name in sorted(await db.list_collection_names()):
        if name in SKIP_BACKUP:
            continue
        dump[name] = await db[name].find({}).to_list(None)
    data = gzip.compress(json_util.dumps({"created_at": now_iso(), "collections": dump}).encode())
    stamp = datetime.now(TZ).strftime("%Y-%m-%d-%H%M")
    try:
        res = await run_in_threadpool(put_object, f"{APP_NAME}/backups/{stamp}-{uuid.uuid4().hex[:8]}.json.gz", data,
                                      "application/gzip")
    except requests.RequestException:
        logger.exception("Backup upload failed")
        raise
    rec = {"id": str(uuid.uuid4()), "storage_path": res["path"], "filename": f"sauvegarde-ucbh-{stamp}.json.gz",
           "size": len(data), "collections": {k: len(v) for k, v in dump.items()}, "created_at": now_iso(), "by": actor}
    await db.backups.insert_one(rec.copy())
    return rec


@router.post("/cron/backup", status_code=202)
async def cron_backup(request: Request, background: BackgroundTasks):
    # Cron endpoints must ack 2xx immediately; enqueue/background the actual work.
    _check_cron(request)
    if await _claim_run(await _run_id(request), "backup"):
        background.add_task(run_backup)
    return {"accepted": True}


@router.get("/admin/backups")
async def list_backups(_=Depends(direction)):
    return await db.backups.find({}, {"_id": 0, "storage_path": 0}).sort("created_at", -1).to_list(60)


@router.post("/admin/backups", status_code=201)
async def backup_now(m=Depends(direction)):
    try:
        rec = await run_backup(m.get("email", ""))
    except requests.RequestException:
        raise HTTPException(502, "Storage is temporarily unavailable")
    await audit(m, "backup_create", resource_id=rec["id"], detail=rec["filename"])
    rec.pop("storage_path", None)
    rec.pop("_id", None)
    return rec


@router.get("/admin/backups/{backup_id}")
async def download_backup(backup_id: str, m=Depends(direction)):
    rec = await db.backups.find_one({"id": backup_id}, {"_id": 0})
    if not rec:
        raise HTTPException(404, "Not found")
    try:
        data, _ = await run_in_threadpool(get_object, rec["storage_path"])
    except requests.RequestException:
        raise HTTPException(502, "Storage is temporarily unavailable")
    await audit(m, "backup_download", resource_id=rec["id"], detail=rec["filename"])
    return Response(content=data, media_type="application/gzip",
                    headers={"Content-Disposition": f'attachment; filename="{rec["filename"]}"'})


# ---------- impact report for funders (no names) ----------

@router.get("/admin/impact")
async def impact(year: int, _=Depends(direction)):
    prefix = {"$regex": f"^{year}-"}
    req = await db.requests.aggregate([
        {"$match": {"created_at": prefix}},
        {"$group": {"_id": {"m": {"$substr": ["$created_at", 5, 2]}, "type": "$type", "service": "$service"},
                    "n": {"$sum": 1}}}]).to_list(5000)
    dos = await db.dossiers.aggregate([
        {"$match": {"created_at": prefix}}, {"$unwind": {"path": "$assignments", "preserveNullAndEmptyArrays": True}},
        {"$group": {"_id": {"m": {"$substr": ["$created_at", 5, 2]}, "service": "$assignments.service"},
                    "files": {"$addToSet": "$id"}}}]).to_list(5000)
    people = await db.dossiers.count_documents({"created_at": prefix})
    attendees = await db.requests.count_documents({"type": "registration", "created_at": prefix,
                                                   "waitlisted": {"$ne": True}})
    return {
        "year": year, "beneficiaries": people, "workshop_registrations": attendees,
        "requests": [{"month": r["_id"]["m"], "type": r["_id"]["type"], "service": r["_id"].get("service") or "",
                      "count": r["n"]} for r in req],
        "dossiers": [{"month": d["_id"]["m"], "service": d["_id"].get("service") or "",
                      "service_name": SERVICE_NAMES.get(d["_id"].get("service") or "", "Sans attribution"),
                      "count": len(d["files"])} for d in dos],
    }


# ---------- dry-run outbox (tests without real emails) ----------

@router.get("/admin/email-outbox")
async def outbox(_=Depends(direction)):
    return {"dry_run": os.environ.get("EMAIL_DRY_RUN") == "1",
            "emails": await db.email_outbox.find({}, {"_id": 0, "html": 0}).sort("at", -1).to_list(100)}
