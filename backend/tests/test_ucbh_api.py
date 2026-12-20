# UCBH backend regression: public content, visitor requests, auth/roles, admin CRUD, Stripe donations
import uuid

import pytest
import requests

from conftest import LOCAL_API, BASE_URL, hdr, fwd

API = f"{BASE_URL}/api"
CREATED = {"workshops": [], "sessions": [], "events": [], "jobs": []}


@pytest.fixture(scope="module", autouse=True)
def cleanup(clerk_users, mdb):
    yield
    tok = clerk_users["admin"]["token"]
    for res, ids in CREATED.items():
        for i in ids:
            requests.delete(f"{API}/admin/{res}/{i}", headers=hdr(tok), timeout=30)
            mdb[res].delete_one({"id": i, "title_fr": {"$regex": "^TEST_"}})
            if res == "sessions":
                mdb.sessions.delete_one({"id": i})
    mdb.requests.delete_many({"name": {"$regex": "^TEST_pytest_"}, "email": "delivered@resend.dev"})


def first_workshop():
    ws = requests.get(f"{API}/workshops", timeout=30).json()
    return ws[0]


# --- public content
class TestPublic:
    def test_workshops(self):
        r = requests.get(f"{API}/workshops", timeout=30)
        assert r.status_code == 200
        d = r.json()
        assert len(d) == 6
        assert all("_id" not in w and "sessions" in w for w in d)
        assert any("Comptoir fiscal" in w["title_fr"] for w in d)

    def test_events_jobs(self):
        for p in ("events", "jobs"):
            r = requests.get(f"{API}/{p}", timeout=30)
            assert r.status_code == 200 and isinstance(r.json(), list)

    def test_donation_options(self):
        d = requests.get(f"{API}/donations/options", timeout=30).json()
        assert [p["amount"] for p in d["presets"]] == [25, 50, 100, 250]


# --- visitor requests
class TestRequests:
    def test_bad_email_422(self):
        r = requests.post(f"{LOCAL_API}/requests", json={"type": "appointment", "name": "TEST_pytest_x", "email": "bad"},
                          headers=fwd(), timeout=30)
        assert r.status_code == 422

    def test_unknown_workshop_400(self):
        r = requests.post(f"{LOCAL_API}/requests", json={"type": "registration", "name": "TEST_pytest_x",
                                                    "email": "delivered@resend.dev", "workshop_id": "nope"},
                          headers=fwd(), timeout=30)
        assert r.status_code == 400

    def test_appointment_created_and_extra_fields_ignored(self, clerk_users, mdb):
        r = requests.post(f"{LOCAL_API}/requests", json={"type": "appointment", "name": "TEST_pytest_appt",
                                                    "email": "delivered@resend.dev", "service": "parentalis",
                                                    "to": "evil@example.com", "subject": "x", "html": "<b>x</b>"},
                          headers=fwd(), timeout=30)
        assert r.status_code == 201
        rid = r.json()["id"]
        doc = mdb.requests.find_one({"id": rid})
        assert doc["status"] == "nouvelle" and "to" not in doc and "html" not in doc

    def test_registration_with_session(self, mdb):
        w = next((w for w in requests.get(f"{API}/workshops", timeout=30).json() if w["sessions"]), None)
        if not w:
            pytest.skip("no sessions")
        r = requests.post(f"{LOCAL_API}/requests", json={"type": "registration", "name": "TEST_pytest_reg",
                                                    "email": "delivered@resend.dev", "workshop_id": w["id"],
                                                    "session_id": w["sessions"][0]["id"], "lang": "en"},
                          headers=fwd(), timeout=30)
        assert r.status_code == 201
        doc = mdb.requests.find_one({"id": r.json()["id"]})
        assert doc["workshop_title_en"] == w["title_en"] and doc["session_starts_at"]

    def test_unknown_session_400(self):
        w = first_workshop()
        r = requests.post(f"{LOCAL_API}/requests", json={"type": "registration", "name": "TEST_pytest_x",
                                                    "email": "delivered@resend.dev", "workshop_id": w["id"],
                                                    "session_id": "nope"}, headers=fwd(), timeout=30)
        assert r.status_code == 400


# --- auth & roles
class TestAuth:
    @pytest.mark.parametrize("path", ["/admin/stats", "/admin/requests", "/admin/workshops", "/admin/donations",
                                      "/users", "/me"])
    def test_no_token_401(self, path):
        assert requests.get(f"{API}{path}", timeout=30).status_code == 401

    def test_visiteur_403(self, clerk_users):
        t = clerk_users["visiteur"]["token"]
        assert requests.get(f"{API}/me", headers=hdr(t), timeout=30).json()["role"] == "visiteur"
        assert requests.get(f"{API}/admin/stats", headers=hdr(t), timeout=30).status_code == 403
        assert requests.get(f"{API}/users", headers=hdr(t), timeout=30).status_code == 403

    def test_equipe_staff_not_admin(self, clerk_users):
        t = clerk_users["equipe"]["token"]
        assert requests.get(f"{API}/admin/stats", headers=hdr(t), timeout=30).status_code == 200
        assert requests.get(f"{API}/users", headers=hdr(t), timeout=30).status_code == 403

    def test_users_list_and_role_change(self, clerk_users, mdb):
        t = clerk_users["admin"]["token"]
        d = requests.get(f"{API}/users", headers=hdr(t), timeout=30).json()
        assert d["roles"] == ["admin", "equipe", "visiteur"]
        vid = clerk_users["visiteur"]["id"]
        assert requests.patch(f"{API}/users/{vid}/role", json={"role": "equipe"}, headers=hdr(t), timeout=30).status_code == 200
        assert mdb.users.find_one({"user_id": vid})["role"] == "equipe"
        assert requests.patch(f"{API}/users/{vid}/role", json={"role": "visiteur"}, headers=hdr(t), timeout=30).status_code == 200
        assert requests.patch(f"{API}/users/{vid}/role", json={"role": "boss"}, headers=hdr(t), timeout=30).status_code == 403
        assert requests.patch(f"{API}/users/nope/role", json={"role": "equipe"}, headers=hdr(t), timeout=30).status_code == 404

    def test_other_env_hidden(self, clerk_users, mdb):
        t = clerk_users["admin"]["token"]
        mdb.users.insert_one({"user_id": "TEST_other_env", "role": "admin", "env": "other", "email": "o@x.com"})
        try:
            d = requests.get(f"{API}/users", headers=hdr(t), timeout=30).json()
            assert all(u["user_id"] != "TEST_other_env" for u in d["users"])
            assert requests.patch(f"{API}/users/TEST_other_env/role", json={"role": "equipe"}, headers=hdr(t), timeout=30).status_code == 404
        finally:
            mdb.users.delete_one({"user_id": "TEST_other_env"})


# --- admin CRUD
class TestAdmin:
    def test_stats(self, clerk_users):
        d = requests.get(f"{API}/admin/stats", headers=hdr(clerk_users["admin"]["token"]), timeout=30).json()
        assert {"appointment", "registration", "volunteer", "partner", "donations"} <= set(d)

    def test_request_patch(self, clerk_users, mdb):
        t = clerk_users["admin"]["token"]
        doc = mdb.requests.find_one({"name": "TEST_pytest_appt"})
        if not doc:
            pytest.skip("no test request")
        r = requests.patch(f"{API}/admin/requests/{doc['id']}", json={"status": "en_cours", "note": "TEST note"},
                           headers=hdr(t), timeout=30)
        assert r.status_code == 200 and r.json()["status"] == "en_cours" and r.json()["note"] == "TEST note"
        assert requests.patch(f"{API}/admin/requests/{doc['id']}", json={"status": "bogus"}, headers=hdr(t), timeout=30).status_code == 422
        assert requests.patch(f"{API}/admin/requests/nope", json={"status": "traitee"}, headers=hdr(t), timeout=30).status_code == 404

    def test_workshop_crud_and_session(self, clerk_users):
        t = clerk_users["admin"]["token"]
        r = requests.post(f"{API}/admin/workshops", json={"title_fr": "TEST_Atelier", "title_en": "TEST_Workshop", "order": 99},
                          headers=hdr(t), timeout=30)
        assert r.status_code == 201
        wid = r.json()["id"]
        CREATED["workshops"].append(wid)
        assert any(w["id"] == wid for w in requests.get(f"{API}/workshops", timeout=30).json())
        r = requests.put(f"{API}/admin/workshops/{wid}", json={"title_fr": "TEST_Atelier2", "title_en": "TEST_W2", "order": 99},
                         headers=hdr(t), timeout=30)
        assert r.status_code == 200 and r.json()["title_fr"] == "TEST_Atelier2"
        r = requests.post(f"{API}/admin/sessions", json={"workshop_id": wid, "starts_at": "2027-06-01T18:00",
                                                         "location_fr": "Salle", "location_en": "Room"}, headers=hdr(t), timeout=30)
        assert r.status_code == 201
        sid = r.json()["id"]
        CREATED["sessions"].append(sid)
        pub = next(w for w in requests.get(f"{API}/workshops", timeout=30).json() if w["id"] == wid)
        assert pub["sessions"][0]["id"] == sid
        assert requests.post(f"{API}/admin/sessions", json={"workshop_id": "nope", "starts_at": "2027-06-01T18:00"},
                             headers=hdr(t), timeout=30).status_code == 400
        assert requests.delete(f"{API}/admin/workshops/{wid}", headers=hdr(t), timeout=30).status_code == 200
        assert all(w["id"] != wid for w in requests.get(f"{API}/workshops", timeout=30).json())
        assert requests.delete(f"{API}/admin/workshops/{wid}", headers=hdr(t), timeout=30).status_code == 404

    def test_job_and_event_crud(self, clerk_users):
        t = clerk_users["admin"]["token"]
        r = requests.post(f"{API}/admin/jobs", json={"title_fr": "TEST_Poste", "title_en": "TEST_Job"}, headers=hdr(t), timeout=30)
        assert r.status_code == 201
        jid = r.json()["id"]
        CREATED["jobs"].append(jid)
        assert any(j["id"] == jid for j in requests.get(f"{API}/jobs", timeout=30).json())
        requests.delete(f"{API}/admin/jobs/{jid}", headers=hdr(t), timeout=30)
        assert all(j["id"] != jid for j in requests.get(f"{API}/jobs", timeout=30).json())
        r = requests.post(f"{API}/admin/events", json={"title_fr": "TEST_Ev", "title_en": "TEST_Ev", "kind": "ponctuel"},
                          headers=hdr(t), timeout=30)
        assert r.status_code == 201
        CREATED["events"].append(r.json()["id"])
        assert requests.post(f"{API}/admin/events", json={"title_fr": "x", "title_en": "TEST"}, headers=hdr(t), timeout=30).status_code == 422


# --- Stripe donations
class TestPayments:
    def test_checkout_each_key(self, mdb):
        for key in ["don_25", "don_50", "don_100", "don_250", "don_libre"]:
            r = requests.post(f"{API}/payments/checkout", json={"lookup_key": key, "origin_url": BASE_URL, "quantity": 1,
                                                                 "amount": 1}, timeout=60)
            assert r.status_code == 200, (key, r.text)
            d = r.json()
            assert "checkout.stripe.com" in d["checkout_url"]
            rec = mdb.payment_transactions.find_one({"session_id": d["session_id"]})
            assert rec["status"] == "initiated" and rec["payment_status"] == "pending"
            if key != "don_libre":
                assert rec["amount_cents"] == int(key.split("_")[1]) * 100
        st = requests.get(f"{API}/payments/status/{d['session_id']}", timeout=30).json()
        assert st["payment_status"] == "pending"

    def test_bad_inputs(self):
        assert requests.post(f"{API}/payments/checkout", json={"lookup_key": "nope", "origin_url": BASE_URL}, timeout=30).status_code == 400
        assert requests.post(f"{API}/payments/checkout", json={"lookup_key": "don_50", "origin_url": "https://evil.com"}, timeout=30).status_code == 400
        assert requests.get(f"{API}/payments/status/cs_test_unknown", timeout=30).status_code == 404
        assert requests.post(f"{API}/stripe/webhook", data=b'{"id":"evt_fake","type":"checkout.session.completed"}',
                             headers={"Content-Type": "application/json"}, timeout=30).status_code == 400
