import logging
import os
from html import escape

import httpx
from fastapi import HTTPException

from email_guard import _assert_safe_email

logger = logging.getLogger(__name__)
# `or`, not a default= argument: the platform sets this to "" when it has no value.
EMAIL_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
EMAIL_FROM_NAME = "UCBH"
EMAIL_REPLY_TO = os.environ.get("TEAM_EMAIL") or None
BILLING_CODES = ("insufficient_credits", "integration_disabled", "daily_limit_reached")


async def send_email(*, to: list[str], subject: str, html: str, idempotency_key: str | None = None) -> str:
    """Send one email; `html` comes from a server-side template (G4). Returns the provider id."""
    _assert_safe_email(subject, html)
    if os.environ.get("EMAIL_DRY_RUN") == "1":
        from core import db, now_iso
        await db.email_outbox.insert_one({"to": to, "subject": subject, "html": html, "at": now_iso(),
                                          "idempotency_key": idempotency_key or ""})
        logger.info("EMAIL_DRY_RUN: email to %s not sent (%s)", to, subject)
        return "dry-run"
    if os.environ.get("RESEND_API_KEY"):
        return await _send_resend(to=to, subject=subject, html=html, idempotency_key=idempotency_key)
    key = os.environ.get("EMERGENT_EMAIL_KEY")
    if not key:
        raise HTTPException(503, "Email is not configured yet")
    payload = {"to": to, "subject": subject, "html": html, "from_name": EMAIL_FROM_NAME}
    if EMAIL_REPLY_TO:
        payload["contact_email"] = EMAIL_REPLY_TO
    if idempotency_key:
        payload["idempotency_key"] = idempotency_key
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(f"{EMAIL_BASE.rstrip('/')}/api/v1/email/send",
                                 headers={"X-Email-Key": key}, json=payload)
    if resp.status_code == 202:
        return resp.json().get("id", "")
    try:
        err = resp.json()
    except ValueError:
        err = {}
    if err.get("code") in BILLING_CODES:
        logger.warning("Email paused: %s: %s", err.get("code"), err.get("message", ""))
        raise HTTPException(503, "Email is temporarily unavailable")
    if resp.status_code == 422:
        logger.warning("Email rejected: %s", err.get("error") or resp.text[:200])
        raise HTTPException(422, "This email could not be sent")
    if resp.status_code == 429:
        raise HTTPException(429, "Too many emails, try again in a few minutes")
    logger.error("Email send failed: %s %s", resp.status_code, resp.text[:200])
    raise HTTPException(502, "Failed to send email")


async def _send_resend(*, to: list[str], subject: str, html: str, idempotency_key: str | None) -> str:
    """Self-hosted mode: the organisation's own Resend account and verified domain (EMAIL_FROM)."""
    sender = os.environ.get("EMAIL_FROM")
    if not sender:
        raise HTTPException(503, "EMAIL_FROM is not configured")
    payload = {"from": f"{EMAIL_FROM_NAME} <{sender}>", "to": to, "subject": subject, "html": html}
    if EMAIL_REPLY_TO:
        payload["reply_to"] = EMAIL_REPLY_TO
    headers = {"Authorization": f"Bearer {os.environ['RESEND_API_KEY']}"}
    if idempotency_key:
        headers["Idempotency-Key"] = idempotency_key[:256]
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post("https://api.resend.com/emails", headers=headers, json=payload)
    if resp.status_code in (200, 202):
        return resp.json().get("id", "")
    if resp.status_code == 429:
        raise HTTPException(429, "Too many emails, try again in a few minutes")
    logger.error("Resend send failed: %s %s", resp.status_code, resp.text[:200])
    raise HTTPException(502, "Failed to send email")


async def send_quietly(**kwargs) -> bool:
    """Send without failing the caller; the record is already saved."""
    try:
        await send_email(**kwargs)
        return True
    except (HTTPException, ValueError, httpx.HTTPError) as e:
        logger.warning("Email not sent: %s", getattr(e, "detail", e))
        return False


def layout(title: str, body_html: str) -> str:
    """Wrap trusted, already-escaped body HTML in the UCBH email shell."""
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FAF9F5">'
        '<tr><td align="center" style="padding:32px 12px">'
        '<table role="presentation" width="560" cellpadding="0" cellspacing="0" '
        'style="background:#ffffff;border:1px solid #E2E8F0;border-radius:12px">'
        '<tr><td style="padding:28px 32px;font-family:Arial,sans-serif;color:#1E293B;font-size:15px;line-height:1.6">'
        f'<p style="margin:0 0 4px;font-size:12px;letter-spacing:2px;color:#E5A93C;font-weight:bold">UCBH LONDON</p>'
        f'<h1 style="margin:0 0 18px;font-size:20px;color:#1B2A4A">{escape(title)}</h1>'
        f'{body_html}'
        '<p style="margin:28px 0 0;font-size:12px;color:#64748B">UCBH, Unité Communautaire pour le Bien-être '
        'Holistique, London (Ontario). (226) 985-8816. Nous ne demandons jamais vos mots de passe '
        'ni vos informations bancaires par courriel.</p>'
        '</td></tr></table></td></tr></table>'
    )


def rows(fields: list[tuple[str, str]]) -> str:
    cells = "".join(
        f'<tr><td style="padding:6px 12px 6px 0;color:#64748B;vertical-align:top;white-space:nowrap">{escape(k)}</td>'
        f'<td style="padding:6px 0;vertical-align:top">{escape(v).replace(chr(10), "<br>")}</td></tr>'
        for k, v in fields if v
    )
    return f'<table role="presentation" cellpadding="0" cellspacing="0">{cells}</table>'
