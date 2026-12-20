import os

import requests
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from typing import Optional

from core import SERVICE_SLUGS, audit, db

try:
    from backend.clerk_auth import require_user
except ModuleNotFoundError:
    from clerk_auth import require_user

router = APIRouter(prefix="/api")

# Highest first; keep `admin`. `visiteur` has no access to the staff area.
ROLES = ["admin", "equipe", "visiteur"]
DEFAULT_ROLE = "visiteur"
RETIRED_ROLES: dict[str, str] = {}
RANK = {r: len(ROLES) - i for i, r in enumerate(ROLES)}

ENV = "live" if os.environ.get("CLERK_PUBLISHABLE_KEY", "").startswith("pk_live_") else "preview"
IN_ENV = {"env": {"$in": [ENV, None]}}


def effective_role(role) -> str:
    role = RETIRED_ROLES.get(role, role)
    return role if role in ROLES else DEFAULT_ROLE


async def move_retired_roles():
    for old, new in RETIRED_ROLES.items():
        await db.users.update_many({"role": old}, {"$set": {"role": new}})


def _clerk_user(user_id: str) -> dict:
    r = requests.get(f"https://api.clerk.com/v1/users/{user_id}", timeout=10,
                     headers={"Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}", "User-Agent": "emergent-app"})
    r.raise_for_status()
    return r.json()


def _profile(data: dict) -> tuple[bool, str, str]:
    admins = {e.strip().lower() for e in os.environ.get("ADMIN_EMAIL", "").split(",") if e.strip()}
    emails = data.get("email_addresses") or []
    is_admin = any(e["email_address"].lower() in admins and (e.get("verification") or {}).get("status") == "verified"
                   for e in emails)
    email = emails[0]["email_address"] if emails else ""
    name = " ".join(x for x in [data.get("first_name"), data.get("last_name")] if x) or email
    return is_admin, email, name


async def current_member(user: dict = Depends(require_user)) -> dict:
    uid = user["user_id"]
    member = await db.users.find_one({"user_id": uid}, {"_id": 0})
    if member is None or not member.get("role"):
        is_admin, email, name = _profile(_clerk_user(uid))
        role = "admin" if is_admin else DEFAULT_ROLE
        await db.users.update_one({"user_id": uid, "role": {"$in": [None, ""]}}, {"$set": {"role": role}})
        try:
            member = await db.users.find_one_and_update(
                {"user_id": uid}, {"$setOnInsert": {"user_id": uid, "role": role, "email": email, "name": name}},
                upsert=True, projection={"_id": 0}, return_document=ReturnDocument.AFTER)
        except DuplicateKeyError:
            member = await db.users.find_one({"user_id": uid}, {"_id": 0})
    if member.get("suspended"):
        raise HTTPException(status_code=403, detail="Access suspended")
    if member.get("env") != ENV:
        await db.users.update_one({"user_id": uid}, {"$set": {"env": ENV}})
    return {**member, "env": ENV, "role": effective_role(member["role"])}


def require_role(*roles: str):
    async def check(member: dict = Depends(current_member)) -> dict:
        if member["role"] not in roles:
            raise HTTPException(status_code=403, detail="Not allowed")
        return member
    return check


staff = require_role("admin", "equipe")


@router.get("/me")
async def me(member: dict = Depends(current_member)):
    return {**{k: member.get(k) for k in ("user_id", "email", "name", "role")}, "services": member.get("services") or []}


@router.get("/users")
async def list_users(admin: dict = Depends(require_role("admin"))):
    people = await db.users.find(IN_ENV, {"_id": 0}).to_list(1000)
    return {"roles": [r for r in ROLES if RANK[r] <= RANK[admin["role"]]],
            "services": SERVICE_SLUGS,
            "users": [{**p, "role": effective_role(p.get("role")), "services": p.get("services") or [],
                       "suspended": bool(p.get("suspended"))} for p in people]}


class RoleIn(BaseModel):
    role: str


@router.patch("/users/{user_id}/role")
async def set_role(user_id: str, body: RoleIn, admin: dict = Depends(require_role("admin"))):
    if body.role not in ROLES or RANK[body.role] > RANK[admin["role"]]:
        raise HTTPException(status_code=403, detail="Not allowed")
    target = await db.users.find_one({"user_id": user_id, **IN_ENV}, {"_id": 0})
    if target is None:
        raise HTTPException(status_code=404, detail="Not found")
    if (effective_role(target.get("role")) == "admin" and body.role != "admin"
            and await db.users.count_documents({"role": "admin", **IN_ENV}) <= 1):
        raise HTTPException(status_code=409, detail="Keep at least one admin")
    await db.users.update_one({"user_id": user_id}, {"$set": {"role": body.role}})
    await audit(admin, "role_change", resource_id=user_id, detail=f"{target.get('email')} -> {body.role}")
    return {"user_id": user_id, "role": body.role}


class AccessIn(BaseModel):
    services: Optional[list[str]] = None
    suspended: Optional[bool] = None


@router.patch("/users/{user_id}/access")
async def set_access(user_id: str, body: AccessIn, admin: dict = Depends(require_role("admin"))):
    target = await db.users.find_one({"user_id": user_id, **IN_ENV}, {"_id": 0})
    if target is None:
        raise HTTPException(status_code=404, detail="Not found")
    changes = {}
    if body.services is not None:
        if any(s not in SERVICE_SLUGS for s in body.services):
            raise HTTPException(status_code=400, detail="Unknown service")
        changes["services"] = sorted(set(body.services))
    if body.suspended is not None:
        if user_id == admin["user_id"] and body.suspended:
            raise HTTPException(status_code=409, detail="Cannot suspend yourself")
        changes["suspended"] = body.suspended
    if not changes:
        raise HTTPException(status_code=400, detail="Nothing to update")
    await db.users.update_one({"user_id": user_id}, {"$set": changes})
    detail = ", ".join(f"{k}={v}" for k, v in changes.items())
    await audit(admin, "suspend" if changes.get("suspended") else "access_change", resource_id=user_id,
                detail=f"{target.get('email')}: {detail}")
    return {"user_id": user_id, **changes}
