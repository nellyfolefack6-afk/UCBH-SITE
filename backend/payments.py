import json
import logging
import os
from datetime import datetime, timezone
from html import escape
from typing import Literal
from urllib.parse import urlparse

import stripe
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool

from core import TEAM_EMAIL, db
from emailer import layout, rows, send_quietly
from roles import staff

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api")
TAX_MODE = "diy"  # donations: Stripe only processes the payment
PAID = ("paid", "no_payment_required")
OPEN = ["pending", "failed", "expired"]
PRESETS = [25, 50, 100, 250]
CATALOG = [
    {"emergent_product_id": "ucbh_donation", "name": "Don à l'UCBH / Donation to UCBH", "tax_code": "txcd_00000000",
     "prices": [{"lookup_key": f"don_{a}", "amount": a * 100, "currency": "cad"} for a in PRESETS]
     + [{"lookup_key": "don_libre", "custom": True, "minimum": 500, "preset": 2000, "currency": "cad"}]},
]
CATALOG_IDS = {e["emergent_product_id"] for e in CATALOG}
LOOKUP_KEYS = {p["lookup_key"] for e in CATALOG for p in e["prices"]}


def stripe_ready() -> None:
    key = os.environ.get("STRIPE_SECRET_KEY")
    if not key:
        raise HTTPException(503, "Payments are not configured yet")
    stripe.api_key = key


def now():
    return datetime.now(timezone.utc)


def _price_matches(found, p) -> bool:
    if found.currency != p["currency"]:
        return False
    if p.get("custom"):
        cua = found.to_dict().get("custom_unit_amount") or {}
        return found.unit_amount is None and cua.get("minimum") == p["minimum"]
    return found.unit_amount == p["amount"]


def sync_catalog() -> None:
    products = {p.to_dict().get("metadata", {}).get("emergent_product_id"): p
                for p in stripe.Product.list(active=True).auto_paging_iter()}
    for entry in CATALOG:
        product = products.get(entry["emergent_product_id"]) or stripe.Product.create(
            name=entry["name"], tax_code=entry["tax_code"],
            metadata={"managed_by": "emergent", "emergent_product_id": entry["emergent_product_id"]})
        for p in entry["prices"]:
            found = stripe.Price.list(lookup_keys=[p["lookup_key"]], active=True, limit=1).data
            if found and found[0].product != product.id:
                logger.error("lookup_key %s held by another product", p["lookup_key"])
                continue
            if found and not _price_matches(found[0], p):
                stripe.Price.modify(found[0].id, active=False)
                found = []
            if not found:
                kw = dict(product=product.id, currency=p["currency"], lookup_key=p["lookup_key"], transfer_lookup_key=True)
                if p.get("custom"):
                    kw["custom_unit_amount"] = {"enabled": True, "minimum": p["minimum"], "preset": p["preset"]}
                else:
                    kw["unit_amount"] = p["amount"]
                stripe.Price.create(**kw)


async def sync_catalog_on_startup():
    if not os.environ.get("STRIPE_SECRET_KEY"):
        return
    if os.environ.get("STRIPE_MODE") == "live" and os.environ.get("STRIPE_SYNC_CATALOG") != "1":
        return
    stripe_ready()
    try:
        await run_in_threadpool(sync_catalog)
    except stripe.StripeError as e:
        logger.error("Stripe catalog sync failed: %s", e)


def create_session(kwargs: dict):
    return stripe.checkout.Session.create(**kwargs)


@router.get("/donations/options")
async def donation_options():
    return {"presets": [{"lookup_key": f"don_{a}", "amount": a} for a in PRESETS],
            "custom": {"lookup_key": "don_libre", "minimum": 5}, "currency": "CAD"}


class CheckoutRequest(BaseModel):
    lookup_key: str
    origin_url: str
    lang: Literal["fr", "en"] = "fr"


@router.post("/payments/checkout")
async def checkout(req: CheckoutRequest, request: Request):
    host = (request.headers.get("x-forwarded-host") or "").split(",")[0].strip().split(":")[0] or request.url.hostname
    site_host = urlparse(os.environ.get("PUBLIC_SITE_URL") or "").hostname
    allowed = {h for h in (host, request.url.hostname, site_host) if h}
    parsed = urlparse(req.origin_url)
    if parsed.scheme not in ("https", "http") or parsed.hostname not in allowed:
        raise HTTPException(400, "Invalid origin_url")
    if req.lookup_key not in LOOKUP_KEYS:
        raise HTTPException(400, "Unknown product")
    stripe_ready()
    prices = (await run_in_threadpool(stripe.Price.list, lookup_keys=[req.lookup_key], active=True, limit=1,
                                      expand=["data.product"])).data
    if not prices or prices[0].product.metadata.get("emergent_product_id") not in CATALOG_IDS:
        raise HTTPException(400, "Unknown product")
    price = prices[0]
    session = await run_in_threadpool(create_session, dict(
        line_items=[{"price": price.id, "quantity": 1}],
        mode="payment",
        submit_type="donate",
        locale="fr-CA" if req.lang == "fr" else "en",
        success_url=f"{req.origin_url}/payment/success?session_id={{CHECKOUT_SESSION_ID}}",
        cancel_url=f"{req.origin_url}/payment/cancel",
        metadata={"lookup_key": req.lookup_key, "lang": req.lang}))
    await db.payment_transactions.insert_one({
        "session_id": session.id, "lookup_key": req.lookup_key, "lang": req.lang,
        "amount_cents": price.unit_amount or 0, "currency": price.currency,
        "status": "initiated", "payment_status": "pending", "created_at": now(), "updated_at": now()})
    return {"checkout_url": session.url, "session_id": session.id}


def _thank_you(lang: str, name: str, amount: str) -> tuple[str, str]:
    hello = escape(name) if name else ""
    if lang == "en":
        return "Thank you for your donation to UCBH", layout("Thank you!", (
            f"<p>Hello {hello},</p><p>Your donation of <strong>{amount}</strong> has been received. "
            "Every donation mends one more bond: it helps us welcome, listen to and walk alongside families "
            "in London, Ontario.</p><p>This message confirms your payment. It is not an official tax receipt.</p>"
            "<p>With gratitude,<br>The UCBH team</p>"))
    return "Merci pour votre don à l'UCBH", layout("Merci !", (
        f"<p>Bonjour {hello},</p><p>Nous avons bien reçu votre don de <strong>{amount}</strong>. "
        "Chaque don répare un lien de plus : il nous aide à accueillir, écouter et accompagner les familles "
        "de London, en Ontario.</p><p>Ce message confirme votre paiement. Il ne s'agit pas d'un reçu fiscal officiel.</p>"
        "<p>Avec toute notre reconnaissance,<br>L'équipe UCBH</p>"))


async def mark_paid(s: dict) -> None:
    details = s.get("customer_details") or {}
    amount = s.get("amount_total") or 0
    res = await db.payment_transactions.update_one(
        {"session_id": s["id"], "payment_status": {"$in": OPEN}},
        {"$set": {"status": "completed", "payment_status": "paid", "amount_cents": amount,
                  "donor_email": details.get("email"), "donor_name": details.get("name"),
                  "stripe_payment_intent_id": s.get("payment_intent"), "updated_at": now()}})
    if not res.modified_count:
        return
    lang = (s.get("metadata") or {}).get("lang", "fr")
    shown = f"{amount / 100:,.2f}".replace(",", " ").replace(".", ",") + " $" if lang == "fr" else f"${amount / 100:,.2f} CAD"
    if details.get("email"):
        subject, html = _thank_you(lang, details.get("name") or "", shown)
        await send_quietly(to=[details["email"]], subject=subject, html=html, idempotency_key=f"don-merci-{s['id']}")
    await send_quietly(to=[TEAM_EMAIL], subject=f"Nouveau don en ligne : {shown}",
                       html=layout("Nouveau don reçu", rows([("Montant", shown), ("Donateur", details.get("name") or ""),
                                                            ("Courriel", details.get("email") or "")])),
                       idempotency_key=f"don-equipe-{s['id']}")


@router.get("/payments/status/{session_id}")
async def payment_status(session_id: str):
    record = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
    if not record:
        raise HTTPException(404, "Payment not found")
    if record["payment_status"] in OPEN:
        stripe_ready()
        try:
            s = await run_in_threadpool(stripe.checkout.Session.retrieve, session_id)
            if s.payment_status in PAID:
                await mark_paid(s.to_dict())
                record = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
        except stripe.StripeError:
            pass
    return {"session_id": record["session_id"], "status": record["status"],
            "payment_status": record["payment_status"], "amount_cents": record.get("amount_cents", 0)}


@router.post("/stripe/webhook")
async def stripe_webhook(request: Request):
    stripe_ready()
    payload, secret = await request.body(), os.environ.get("STRIPE_WEBHOOK_SECRET")
    try:
        if secret:
            event = stripe.Webhook.construct_event(payload, request.headers.get("stripe-signature", ""), secret)
        else:
            event = await run_in_threadpool(stripe.Event.retrieve, json.loads(payload)["id"])
    except (ValueError, KeyError, TypeError, stripe.SignatureVerificationError, stripe.InvalidRequestError):
        raise HTTPException(400, "Invalid event")
    event = event.to_dict()
    obj, t = event["data"]["object"], event["type"]
    if t in ("checkout.session.completed", "checkout.session.async_payment_succeeded"):
        if obj.get("payment_status") in PAID:
            await mark_paid(obj)
    elif t in ("checkout.session.async_payment_failed", "checkout.session.expired"):
        state = "failed" if t.endswith("failed") else "expired"
        await db.payment_transactions.update_one(
            {"session_id": obj["id"], "payment_status": {"$ne": "paid"}},
            {"$set": {"status": state, "payment_status": state, "updated_at": now()}})
    elif t == "charge.refunded":
        state = "refunded" if obj.get("refunded") else "partially_refunded"
        await db.payment_transactions.update_one(
            {"stripe_payment_intent_id": obj.get("payment_intent")},
            {"$set": {"status": state, "payment_status": state, "updated_at": now()}})
    return {"received": True}


@router.get("/admin/donations")
async def list_donations(_=Depends(staff)):
    docs = await db.payment_transactions.find(
        {"payment_status": {"$in": ["paid", "refunded", "partially_refunded"]}}, {"_id": 0}
    ).sort("created_at", -1).to_list(500)
    return [{**d, "created_at": d["created_at"].isoformat() if isinstance(d.get("created_at"), datetime) else d.get("created_at"),
             "updated_at": None} for d in docs]
