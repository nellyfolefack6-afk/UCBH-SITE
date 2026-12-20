# Iteration 7: DÉCLIC sessions (admin create, public list, seats/waitlist, reminders), program hidden from /workshops
import time
import uuid
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import pytest
import requests

from conftest import LOCAL_API, BASE_URL, _env_file, fwd, hdr

API = f"{BASE_URL}/api"
CRON = _env_file("WEBHOOK_CRON_SECRET")
TAG = uuid.uuid4().hex[:6]
S = {}
CREATED = {"requests": [], "sessions": [], "run_ids": []}
TZ = ZoneInfo("America/Toronto")


def declic(n, sid=None, **extra):
    body = {"type": "declic", "name": f"TEST_Declic{n}_{TAG}", "email": f"test-declic{n}-{TAG}@example.com",
            "child_name": "TEST kid", "grade": "3", "lang": "fr", "session_id": sid if sid is not None else S["sid"], **extra}
    return requests.post(f"{LOCAL_API}/requests", headers=fwd(), timeout=30, json=body)


def wait_for(fn, timeout=15):
    end = time.time() + timeout
    while time.time() < end:
        v = fn()
        if v:
            return v
        time.sleep(1)
    return fn()


@pytest.fixture(scope="module", autouse=True)
def cleanup(mdb):
    yield
    for rid in CREATED["requests"]:
        mdb.requests.delete_one({"id": rid})
        mdb.email_outbox.delete_many({"idempotency_key": {"$regex": f"{rid}$"}})
    for sid in CREATED["sessions"]:
        mdb.sessions.delete_one({"id": sid})
    for r in CREATED["run_ids"]:
        mdb.cron_runs.delete_one({"run_id": r})


class TestDeclic:
    def test_00_dry_run(self):
        assert _env_file("EMAIL_DRY_RUN") == "1"

    def test_01_program_workshop_in_admin(self, clerk_users):
        ws = requests.get(f"{API}/admin/workshops", headers=hdr(clerk_users["admin"]["token"]), timeout=30).json()
        prog = [w for w in ws if w.get("program") == "declic"]
        assert len(prog) == 1 and prog[0]["title_fr"] == "DÉCLIC (programme TEVA)"
        S["wid"] = prog[0]["id"]

    def test_02_create_session_cap1(self, clerk_users):
        at = (datetime.now(TZ) + timedelta(days=1)).strftime("%Y-%m-%dT10:00")  # tomorrow -> reminder coverage
        r = requests.post(f"{API}/admin/sessions", headers=hdr(clerk_users["admin"]["token"]), timeout=30,
                          json={"workshop_id": S["wid"], "starts_at": at, "location_fr": "TEST salle DÉCLIC",
                                "location_en": "TEST room", "capacity": 1})
        assert r.status_code == 201, r.text
        S["sid"] = r.json()["id"]
        CREATED["sessions"].append(S["sid"])

    def test_03_public_list_and_hidden_from_workshops(self):
        ss = requests.get(f"{API}/programs/declic/sessions", timeout=30).json()
        me = [s for s in ss if s["id"] == S["sid"]]
        assert me and me[0]["seats_left"] == 1 and "_id" not in me[0]
        ws = requests.get(f"{API}/workshops", timeout=30).json()
        assert all(w["id"] != S["wid"] for w in ws)
        assert all(s["id"] != S["sid"] for w in ws for s in w.get("sessions", []))

    def test_04_first_seated_second_waitlisted(self, mdb):
        r1 = declic(1)
        assert r1.status_code == 201, r1.text
        assert r1.json()["waitlisted"] is False
        S["r1"] = r1.json()["id"]; CREATED["requests"].append(S["r1"])
        d = mdb.requests.find_one({"id": S["r1"]})
        assert d["workshop_id"] == S["wid"] and d["session_starts_at"] and d["service"] == "passerelle"
        r2 = declic(2)
        assert r2.status_code == 201 and r2.json()["waitlisted"] is True
        S["r2"] = r2.json()["id"]; CREATED["requests"].append(S["r2"])
        ss = requests.get(f"{API}/programs/declic/sessions", timeout=30).json()
        assert [s for s in ss if s["id"] == S["sid"]][0]["seats_left"] == 0

    def test_05_unknown_or_non_declic_session_400(self):
        assert declic(9, sid="nope").status_code == 400
        ws = requests.get(f"{API}/workshops", timeout=30).json()
        other = next((s["id"] for w in ws for s in w.get("sessions", [])), None)
        if other:
            assert declic(9, sid=other).status_code == 400

    def test_06_no_session_still_ok(self):
        r = declic(3, sid="")
        assert r.status_code == 201 and r.json()["waitlisted"] is False
        CREATED["requests"].append(r.json()["id"])

    def test_07_emails_in_outbox(self, mdb):
        assert wait_for(lambda: mdb.email_outbox.count_documents({"idempotency_key": {"$regex": f"{S['r1']}$"}}) > 0)

    def test_08_reminder_covers_declic(self, mdb):
        rid = f"TEST-declic-rem-{TAG}"
        CREATED["run_ids"].append(rid)
        r = requests.post(f"{API}/cron/workshop-reminders", timeout=30,
                          headers={"Authorization": f"Bearer {CRON}", "X-Webhook-Id": rid})
        assert r.status_code == 202
        assert wait_for(lambda: mdb.requests.find_one({"id": S["r1"], "reminder_sent": True}))
        m = list(mdb.email_outbox.find({"idempotency_key": f"reminder-{S['r1']}"}))
        assert len(m) == 1 and "DÉCLIC" in m[0]["subject"]
        time.sleep(2)
        assert not mdb.email_outbox.find_one({"idempotency_key": f"reminder-{S['r2']}"})  # waitlisted

    def test_09_cron_auth(self):
        assert requests.post(f"{API}/cron/workshop-reminders", timeout=30).status_code == 401
        assert requests.post(f"{API}/cron/workshop-reminders", headers={"Authorization": "Bearer wrong"}, timeout=30).status_code == 401
