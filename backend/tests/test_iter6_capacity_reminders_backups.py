# Iteration 6: email dry-run outbox, session capacity + waiting list, day-before reminders (cron),
# backups (cron + admin + download), funders impact report, payment origin regression.
import gzip
import json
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
CREATED = {"requests": [], "sessions": [], "workshops": [], "run_ids": [], "backups": [], "pay": []}


def cron_hdr(tok=None, run_id=None):
    h = {"Authorization": f"Bearer {tok if tok is not None else CRON}"}
    if run_id:
        h["X-Webhook-Id"] = run_id
        CREATED["run_ids"].append(run_id)
    return h


def outbox_for(mdb, key):
    return list(mdb.email_outbox.find({"idempotency_key": key}, {"_id": 0}))


def wait_for(fn, timeout=15):
    end = time.time() + timeout
    while time.time() < end:
        v = fn()
        if v:
            return v
        time.sleep(1)
    return fn()


def register(sid=None, wid=None, n=0):
    return requests.post(f"{LOCAL_API}/requests", headers=fwd(), timeout=30, json={
        "type": "registration", "name": f"TEST_Reg{n}_{TAG}", "email": f"test-reg{n}-{TAG}@example.com",
        "workshop_id": wid or S["wid"], "session_id": sid if sid is not None else S["sid"], "lang": "fr"})


@pytest.fixture(scope="module", autouse=True)
def cleanup(mdb):
    yield
    for rid in CREATED["requests"]:
        mdb.requests.delete_one({"id": rid})
        mdb.email_outbox.delete_many({"idempotency_key": {"$regex": f"{rid}$"}})
    for sid in CREATED["sessions"]:
        mdb.sessions.delete_one({"id": sid})
    for wid in CREATED["workshops"]:
        mdb.workshops.delete_one({"id": wid})
    for r in CREATED["run_ids"]:
        mdb.cron_runs.delete_one({"run_id": r})
    for sid in CREATED["pay"]:
        mdb.payment_transactions.delete_one({"session_id": sid})


class TestIter6:
    def test_00_dry_run_and_secret(self):
        assert CRON, "WEBHOOK_CRON_SECRET missing"

    def test_01_create_workshop_session_capacity(self, clerk_users):
        a = clerk_users["admin"]["token"]
        w = requests.post(f"{API}/admin/workshops", headers=hdr(a), timeout=30, json={
            "title_fr": f"TEST_Atelier {TAG}", "title_en": f"TEST_Workshop {TAG}", "active": True, "order": 999})
        assert w.status_code == 201, w.text
        S["wid"] = w.json()["id"]
        CREATED["workshops"].append(S["wid"])
        tomorrow = (datetime.now(ZoneInfo("America/Toronto")) + timedelta(days=1)).strftime("%Y-%m-%d")
        s = requests.post(f"{API}/admin/sessions", headers=hdr(a), timeout=30, json={
            "workshop_id": S["wid"], "starts_at": f"{tomorrow}T10:00", "location_fr": "TEST salle",
            "location_en": "TEST room", "capacity": 1, "active": True})
        assert s.status_code == 201, s.text
        assert s.json()["capacity"] == 1
        S["sid"] = s.json()["id"]
        CREATED["sessions"].append(S["sid"])

    def test_02_capacity_validation(self, clerk_users):
        a = clerk_users["admin"]["token"]
        r = requests.post(f"{API}/admin/sessions", headers=hdr(a), timeout=30, json={
            "workshop_id": S["wid"], "starts_at": "2027-01-01T10:00", "capacity": -1})
        assert r.status_code == 422

    def test_03_public_seats_left(self):
        ws = requests.get(f"{API}/workshops", timeout=30).json()
        w = [x for x in ws if x["id"] == S["wid"]][0]
        sess = [x for x in w["sessions"] if x["id"] == S["sid"]][0]
        assert sess["seats_left"] == 1


    def test_10_first_registration_gets_seat(self, mdb):
        r = register(n=1)
        assert r.status_code == 201, r.text
        assert r.json()["waitlisted"] is False
        S["r1"] = r.json()["id"]
        CREATED["requests"].append(S["r1"])
        ws = requests.get(f"{API}/workshops", timeout=30).json()
        sess = [x for x in [w for w in ws if w["id"] == S["wid"]][0]["sessions"] if x["id"] == S["sid"]][0]
        assert sess["seats_left"] == 0

    def test_11_second_registration_waitlisted(self, mdb):
        r = register(n=2)
        assert r.status_code == 201
        assert r.json()["waitlisted"] is True
        S["r2"] = r.json()["id"]
        CREATED["requests"].append(S["r2"])
        assert mdb.requests.find_one({"id": S["r2"]})["waitlisted"] is True

    def test_12_dry_run_outbox_records_emails(self, mdb):
        conf1 = wait_for(lambda: outbox_for(mdb, f"req-conf-{S['r1']}"))
        conf2 = wait_for(lambda: outbox_for(mdb, f"req-conf-{S['r2']}"))
        team = wait_for(lambda: outbox_for(mdb, f"req-team-{S['r1']}"))
        assert len(conf1) == 1 and len(conf2) == 1 and len(team) == 1
        assert conf1[0]["subject"].startswith("Votre inscription")
        assert conf2[0]["subject"].startswith("Liste d'attente")

    def test_13_outbox_api(self, clerk_users):
        r = requests.get(f"{API}/admin/email-outbox", headers=hdr(clerk_users["admin"]["token"]), timeout=30)
        assert r.status_code == 200
        d = r.json()
        assert d["dry_run"] is True
        assert all("html" not in e for e in d["emails"])
        assert any(e["idempotency_key"] == f"req-conf-{S['r1']}" for e in d["emails"])
        assert requests.get(f"{API}/admin/email-outbox", headers=hdr(clerk_users["equipe"]["token"]),
                            timeout=30).status_code == 403
        assert requests.get(f"{API}/admin/email-outbox", timeout=30).status_code == 401

    def test_14_confirm_seat(self, clerk_users, mdb):
        a = clerk_users["admin"]["token"]
        r = requests.patch(f"{API}/admin/requests/{S['r2']}", headers=hdr(a), timeout=30, json={"waitlisted": False})
        assert r.status_code == 200
        assert r.json()["waitlisted"] is False
        assert mdb.requests.find_one({"id": S["r2"]})["waitlisted"] is False

    def test_15_unknown_session_400(self):
        r = register(sid="nope", n=9)
        assert r.status_code == 400


    def test_20_auth(self):
        assert requests.post(f"{API}/cron/workshop-reminders", timeout=30).status_code == 401
        assert requests.post(f"{API}/cron/workshop-reminders", headers=cron_hdr("wrong"), timeout=30).status_code == 401
        assert requests.post(f"{API}/cron/backup", headers=cron_hdr("wrong"), timeout=30).status_code == 401

    def test_21_reminders_sent_once(self, mdb):
        r = requests.post(f"{API}/cron/workshop-reminders", headers=cron_hdr(run_id=f"TEST-rem-{TAG}-1"), timeout=30)
        assert r.status_code == 202 and r.json() == {"accepted": True}
        assert wait_for(lambda: mdb.requests.find_one({"id": S["r1"], "reminder_sent": True}))
        assert wait_for(lambda: mdb.requests.find_one({"id": S["r2"], "reminder_sent": True}))
        m = outbox_for(mdb, f"reminder-{S['r1']}")
        assert len(m) == 1 and m[0]["subject"].startswith("Rappel")
        r = requests.post(f"{API}/cron/workshop-reminders", headers=cron_hdr(run_id=f"TEST-rem-{TAG}-2"), timeout=30)
        assert r.status_code == 202
        time.sleep(4)
        assert len(outbox_for(mdb, f"reminder-{S['r1']}")) == 1
        assert len(outbox_for(mdb, f"reminder-{S['r2']}")) == 1

    def test_22_waitlisted_not_reminded(self, mdb):
        r = register(n=3)
        assert r.json()["waitlisted"] is True
        S["r3"] = r.json()["id"]
        CREATED["requests"].append(S["r3"])
        requests.post(f"{API}/cron/workshop-reminders", headers=cron_hdr(run_id=f"TEST-rem-{TAG}-3"), timeout=30)
        time.sleep(4)
        assert not outbox_for(mdb, f"reminder-{S['r3']}")


    def test_30_permissions(self, clerk_users):
        e = hdr(clerk_users["equipe"]["token"])
        assert requests.get(f"{API}/admin/backups", headers=e, timeout=30).status_code == 403
        assert requests.post(f"{API}/admin/backups", headers=e, timeout=30).status_code == 403
        assert requests.get(f"{API}/admin/backups/x", headers=e, timeout=30).status_code == 403
        assert requests.get(f"{API}/admin/backups", timeout=30).status_code == 401

    def test_31_admin_backup_and_download(self, clerk_users):
        a = hdr(clerk_users["admin"]["token"])
        r = requests.post(f"{API}/admin/backups", headers=a, timeout=120)
        assert r.status_code == 201, r.text
        b = r.json()
        assert "storage_path" not in b and "_id" not in b
        assert b["filename"].endswith(".json.gz") and b["size"] > 0
        assert "email_outbox" not in b["collections"]
        CREATED["backups"].append(b["id"])
        lst = requests.get(f"{API}/admin/backups", headers=a, timeout=30).json()
        assert b["id"] in [x["id"] for x in lst]
        assert all("storage_path" not in x for x in lst)
        d = requests.get(f"{API}/admin/backups/{b['id']}", headers=a, timeout=120)
        assert d.status_code == 200
        assert d.headers["content-type"].startswith("application/gzip")
        data = json.loads(gzip.decompress(d.content))
        assert "collections" in data and "requests" in data["collections"]
        assert requests.get(f"{API}/admin/backups/nope", headers=a, timeout=30).status_code == 404

    def test_32_cron_backup(self, clerk_users, mdb):
        before = mdb.backups.count_documents({"by": "cron"})
        r = requests.post(f"{API}/cron/backup", headers=cron_hdr(run_id=f"TEST-bak-{TAG}"), timeout=30)
        assert r.status_code == 202 and r.json()["accepted"] is True
        assert wait_for(lambda: mdb.backups.count_documents({"by": "cron"}) > before, timeout=60)
        # same run id again -> not re-run
        requests.post(f"{API}/cron/backup", headers=cron_hdr(run_id=f"TEST-bak-{TAG}"), timeout=30)
        time.sleep(5)
        assert mdb.backups.count_documents({"by": "cron"}) == before + 1


    def test_40_impact(self, clerk_users):
        year = datetime.now().year
        r = requests.get(f"{API}/admin/impact?year={year}", headers=hdr(clerk_users["admin"]["token"]), timeout=30)
        assert r.status_code == 200
        d = r.json()
        assert d["year"] == year and isinstance(d["beneficiaries"], int)
        assert d["workshop_registrations"] >= 2
        txt = r.text
        assert "@" not in txt and f"TEST_Reg1_{TAG}" not in txt
        assert all(set(x) == {"month", "type", "service", "count"} for x in d["requests"])
        assert requests.get(f"{API}/admin/impact?year={year}", headers=hdr(clerk_users["equipe"]["token"]),
                            timeout=30).status_code == 403
        assert requests.get(f"{API}/admin/impact?year=abc", headers=hdr(clerk_users["admin"]["token"]),
                            timeout=30).status_code == 422


    @pytest.mark.parametrize("origin", ["", "https://evil.example", "mailto:a@b.c", "https:evil.example"])
    def test_50_bad_origin(self, origin):
        r = requests.post(f"{API}/payments/checkout", json={"lookup_key": "don_25", "origin_url": origin}, timeout=30)
        assert r.status_code == 400

    def test_51_good_origin(self):
        r = requests.post(f"{API}/payments/checkout", json={"lookup_key": "don_25", "origin_url": BASE_URL}, timeout=60)
        assert r.status_code == 200, r.text
        d = r.json()
        assert "checkout.stripe.com" in d.get("url", d.get("checkout_url", ""))
        if d.get("session_id"):
            CREATED["pay"].append(d["session_id"])
