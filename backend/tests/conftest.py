import secrets
# Shared fixtures: base URL, Clerk test users (admin/equipe/visiteur) with session tokens, Mongo access
import json
import os
import uuid
import urllib.request

import pytest
import requests
from pymongo import MongoClient


def _env_file(name):
    if os.environ.get(name):
        return os.environ[name]
    for path in ("/app/backend/.env",):
        if os.path.exists(path):
            for line in open(path):
                if line.startswith(name + "="):
                    return line.split("=", 1)[1].strip().strip('"')
    return None


def _frontend_url():
    if os.environ.get("REACT_APP_BACKEND_URL"):
        return os.environ["REACT_APP_BACKEND_URL"]
    for line in open("/app/frontend/.env"):
        if line.startswith("REACT_APP_BACKEND_URL="):
            return line.split("=", 1)[1].strip()


BASE_URL = _frontend_url().rstrip("/")
SK = _env_file("CLERK_SECRET_KEY")
USERS_FILE = "/tmp/ucbh_test_users.json"


def bapi(path, body=None, method="POST"):
    req = urllib.request.Request("https://api.clerk.com/v1" + path,
                                 data=json.dumps(body).encode() if body is not None else None, method=method,
                                 headers={"Authorization": "Bearer " + SK, "Content-Type": "application/json",
                                          "User-Agent": "emergent-test"})
    return json.load(urllib.request.urlopen(req))


@pytest.fixture(scope="session")
def mdb():
    c = MongoClient(_env_file("MONGO_URL"))
    return c[_env_file("DB_NAME")]


def _get_user(email):
    found = bapi(f"/users?email_address={urllib.request.quote(email)}", method="GET")
    if found:
        return found[0]
    return bapi("/users", {"email_address": [email], "password": os.environ.get("TEST_USER_PASSWORD") or secrets.token_urlsafe(18) + "Aa1!", "skip_password_checks": True})


def _token(uid):
    s = bapi("/sessions", {"user_id": uid})
    return bapi(f"/sessions/{s['id']}/tokens", {"expires_in_seconds": 1800})["jwt"]


@pytest.fixture(scope="session")
def clerk_users(mdb):
    if not SK:
        pytest.skip("CLERK_SECRET_KEY not set")
    out = {}
    for role, email in [("admin", "ucbh-admin+clerk_test@example.com"),
                        ("equipe", "ucbh-equipe+clerk_test@example.com"),
                        ("visiteur", "ucbh-visiteur+clerk_test@example.com")]:
        u = _get_user(email)
        tok = _token(u["id"])
        # first call creates the users doc
        requests.get(f"{BASE_URL}/api/me", headers={"Authorization": f"Bearer {tok}"}, timeout=30)
        mdb.users.update_one({"user_id": u["id"]}, {"$set": {"role": role, "env": "preview", "email": email}}, upsert=True)
        out[role] = {"id": u["id"], "email": email, "token": tok}
    json.dump({k: {"id": v["id"], "email": v["email"]} for k, v in out.items()}, open(USERS_FILE, "w"))
    return out


def hdr(tok):
    return {"Authorization": f"Bearer {tok}"}


def fwd():
    # unique forwarded-for so the per-IP rate limiter does not trip during tests
    return {"X-Forwarded-For": f"10.{uuid.uuid4().int % 250}.{uuid.uuid4().int % 250}.{uuid.uuid4().int % 250}"}


# public form posts go straight to the backend so fwd() IPs are honoured by the per-IP rate limiter
LOCAL_API = "http://localhost:8001/api"
