# La Centrale UCBH: case-management authorization (dossiers, notes, sharing, reassignment, suspension, search/export, journal, request scoping)
import csv
import io
import json
import uuid

import pytest
import requests

from conftest import LOCAL_API, BASE_URL, hdr, fwd, _get_user, _token

API = f"{BASE_URL}/api"
C = f"{API}/centrale"
PEOPLE = {
    "DIR": ("ucbh-dir+clerk_test@example.com", "admin", []),
    "SIAS1": ("ucbh-sias1+clerk_test@example.com", "equipe", ["sias"]),
    "PAR1": ("ucbh-par1+clerk_test@example.com", "equipe", ["parentalis"]),
    "PAR2": ("ucbh-par2+clerk_test@example.com", "equipe", ["parentalis"]),
    "VIS": ("ucbh-vis+clerk_test@example.com", "visiteur", []),
}
S = {}  # shared state
CREATED = {"dossiers": [], "requests": []}


@pytest.fixture(scope="module")
def U(mdb):
    out = {}
    for key, (email, role, services) in PEOPLE.items():
        u = _get_user(email)
        tok = _token(u["id"])
        requests.get(f"{API}/me", headers=hdr(tok), timeout=30)
        mdb.users.update_one({"user_id": u["id"]}, {"$set": {"role": role, "services": services, "env": "preview",
                                                              "email": email, "name": f"TEST_{key}",
                                                              "suspended": False}}, upsert=True)
        out[key] = {"id": u["id"], "email": email, "token": tok}
    json.dump({k: {"id": v["id"], "email": v["email"]} for k, v in out.items()}, open("/tmp/ucbh_centrale_users.json", "w"))
    yield out
    for did in CREATED["dossiers"]:
        mdb.notes.delete_many({"dossier_id": did})
        mdb.dossiers.delete_one({"id": did})
    for rid in CREATED["requests"]:
        mdb.requests.delete_one({"id": rid})
    mdb.users.update_one({"user_id": out["PAR2"]["id"]}, {"$set": {"suspended": False}})


def call(U, who, method, path, **kw):
    return requests.request(method, f"{C}{path}" if path.startswith("/") else path,
                            headers=hdr(U[who]["token"]), timeout=30, **kw)


class TestCentrale:
    def test_01_no_token_and_visitor(self, U):
        assert requests.get(f"{C}/dossiers", timeout=30).status_code == 401
        assert call(U, "VIS", "GET", "/dossiers").status_code == 403

    def test_02_open_dossier(self, U):
        r = call(U, "PAR1", "POST", "/dossiers", json={"name": "TEST_Beneficiaire Authz"})
        assert r.status_code == 403
        r = call(U, "SIAS1", "POST", "/dossiers", json={"name": "TEST_Beneficiaire Authz", "phone": "555-0100"})
        assert r.status_code == 201, r.text
        d = r.json()
        CREATED["dossiers"].append(d["id"])
        S["d"] = d
        assert d["code"].startswith("UCBH-")
        assert [a["service"] for a in d["assignments"]] == ["sias"]
        assert d["assignments"][0]["member_id"] == U["SIAS1"]["id"]

    def test_03_from_request_and_409(self, U):
        r = requests.post(f"{LOCAL_API}/requests", headers=fwd(), timeout=30, json={
            "type": "appointment", "name": "TEST_pytest_req", "email": "delivered@resend.dev", "service": "sias"})
        assert r.status_code == 201
        rid = r.json()["id"]
        CREATED["requests"].append(rid)
        r = call(U, "SIAS1", "POST", "/dossiers", json={"name": "TEST_From request", "source_request_id": rid})
        assert r.status_code == 201
        CREATED["dossiers"].append(r.json()["id"])
        r2 = call(U, "SIAS1", "POST", "/dossiers", json={"name": "TEST_From request", "source_request_id": rid})
        assert r2.status_code == 409
        reqs = call(U, "SIAS1", "GET", f"{API}/admin/requests").json()
        mine = [x for x in reqs if x["id"] == rid][0]
        assert mine["dossier_id"] == r.json()["id"] and mine["status"] == "en_cours"

    def test_04_visibility_before_orientation(self, U):
        did = S["d"]["id"]
        assert did not in [x["id"] for x in call(U, "PAR1", "GET", "/dossiers").json()]
        assert call(U, "PAR1", "GET", f"/dossiers/{did}").status_code == 404
        assert did in [x["id"] for x in call(U, "DIR", "GET", "/dossiers").json()]

    def test_05_orient_to_par1(self, U):
        did = S["d"]["id"]
        # PAR1 cannot orient (not assigned) -> 404 ; DIR's orientation to PAR2 for wrong service -> 400
        assert call(U, "PAR1", "POST", f"/dossiers/{did}/assignments",
                    json={"service": "parentalis", "member_id": U["PAR1"]["id"]}).status_code == 404
        assert call(U, "SIAS1", "POST", f"/dossiers/{did}/assignments",
                    json={"service": "silfa", "member_id": U["PAR1"]["id"]}).status_code == 400
        r = call(U, "SIAS1", "POST", f"/dossiers/{did}/assignments",
                 json={"service": "parentalis", "member_id": U["PAR1"]["id"]})
        assert r.status_code == 201, r.text
        assert call(U, "PAR1", "GET", f"/dossiers/{did}").status_code == 200
        assert call(U, "PAR2", "GET", f"/dossiers/{did}").status_code == 404
        assert did not in [x["id"] for x in call(U, "PAR2", "GET", "/dossiers").json()]

    def test_06_notes_and_levels(self, U):
        did = S["d"]["id"]
        mk = lambda who, svc, lvl: call(U, who, "POST", f"/dossiers/{did}/notes",
                                         json={"service": svc, "level": lvl, "body": f"TEST_{who}_{svc}_{lvl}"})
        r = {}
        for k, args in {"s_adm": ("SIAS1", "sias", "administrative"), "s_pro": ("SIAS1", "sias", "professionnelle"),
                        "p_pro": ("PAR1", "parentalis", "professionnelle"),
                        "p_hc": ("PAR1", "parentalis", "hautement_confidentielle")}.items():
            resp = mk(*args)
            assert resp.status_code == 201, resp.text
            r[k] = resp.json()["id"]
        S["notes"] = r
        assert mk("PAR1", "sias", "professionnelle").status_code == 403
        assert mk("SIAS1", "parentalis", "administrative").status_code == 403

        ids = lambda who: {n["id"] for n in call(U, who, "GET", f"/dossiers/{did}").json()["notes"]}
        s = call(U, "SIAS1", "GET", f"/dossiers/{did}").json()
        assert {n["id"] for n in s["notes"]} == {r["s_adm"], r["s_pro"]}
        assert s["hidden_notes"] == 2
        assert ids("PAR1") == {r["s_adm"], r["p_pro"], r["p_hc"]}
        assert ids("DIR") == {r["s_adm"]}

    def test_07_edit_only_author(self, U):
        nid = S["notes"]["p_pro"]
        assert call(U, "SIAS1", "PATCH", f"/notes/{nid}", json={"body": "hack"}).status_code == 404
        assert call(U, "DIR", "PATCH", f"/notes/{nid}", json={"body": "hack"}).status_code == 404
        assert call(U, "PAR1", "PATCH", f"/notes/{nid}", json={"body": "TEST_edited"}).status_code == 200
        notes = call(U, "PAR1", "GET", f"/dossiers/{S['d']['id']}").json()["notes"]
        assert [n for n in notes if n["id"] == nid][0]["body"] == "TEST_edited"

    def test_08_share_requires_consent(self, U):
        did, nid = S["d"]["id"], S["notes"]["p_hc"]
        body = {"member_id": U["SIAS1"]["id"], "consent_confirmed": True, "reason": "Coordination TEST"}
        assert call(U, "PAR1", "POST", f"/notes/{nid}/share", json=body).status_code == 409
        # PAR1 (not SIAS) can't record consents
        assert call(U, "PAR1", "PUT", f"/dossiers/{did}/consents",
                    json={"data_collection": True, "info_sharing": True}).status_code == 403
        assert call(U, "SIAS1", "PUT", f"/dossiers/{did}/consents",
                    json={"data_collection": True, "info_sharing": True, "details": "verbal"}).status_code == 200
        assert call(U, "PAR1", "POST", f"/notes/{nid}/share", json={**body, "consent_confirmed": False}).status_code == 400
        assert call(U, "SIAS1", "POST", f"/notes/{nid}/share", json=body).status_code == 404  # not author
        r = call(U, "PAR1", "POST", f"/notes/{nid}/share", json=body)
        assert r.status_code == 200, r.text
        shared = call(U, "SIAS1", "GET", "/shared").json()
        assert nid in [n["id"] for n in shared]
        assert all("shared_with" not in n for n in shared)
        s = call(U, "SIAS1", "GET", f"/dossiers/{did}").json()
        n = [x for x in s["notes"] if x["id"] == nid][0]
        assert "shared_with" not in n and "share_log" not in n
        p = call(U, "PAR1", "GET", f"/dossiers/{did}").json()
        assert U["SIAS1"]["id"] in [x for x in p["notes"] if x["id"] == nid][0]["shared_with"]

    def test_09_unshare(self, U):
        nid = S["notes"]["p_hc"]
        assert call(U, "PAR1", "DELETE", f"/notes/{nid}/share/{U['SIAS1']['id']}").status_code == 200
        assert nid not in [n["id"] for n in call(U, "SIAS1", "GET", "/shared").json()]
        assert nid not in {n["id"] for n in call(U, "SIAS1", "GET", f"/dossiers/{S['d']['id']}").json()["notes"]}

    def test_10_tasks_referrals(self, U):
        did = S["d"]["id"]
        assert call(U, "PAR2", "POST", f"/dossiers/{did}/tasks", json={"title": "TEST x"}).status_code == 404
        t = call(U, "PAR1", "POST", f"/dossiers/{did}/tasks", json={"title": "TEST_call back", "due": "2027-01-10"})
        assert t.status_code == 201
        tid = t.json()["id"]
        assert call(U, "PAR1", "POST", f"/dossiers/{did}/tasks",
                    json={"title": "TEST bad", "assignee_id": U["PAR2"]["id"]}).status_code == 400
        mine = call(U, "PAR1", "GET", "/my-tasks").json()
        assert tid in [x["task"]["id"] for x in mine]
        assert call(U, "PAR1", "PATCH", f"/dossiers/{did}/tasks/{tid}", json={"done": True}).status_code == 200
        assert tid not in [x["task"]["id"] for x in call(U, "PAR1", "GET", "/my-tasks").json()]
        rf = call(U, "SIAS1", "POST", f"/dossiers/{did}/referrals", json={"partner": "TEST_Partner", "reason": "x"})
        assert rf.status_code == 201
        assert call(U, "SIAS1", "PATCH", f"/dossiers/{did}/referrals/{rf.json()['id']}",
                    json={"status": "acceptee"}).status_code == 200
        d = call(U, "DIR", "GET", f"/dossiers/{did}").json()
        assert [x for x in d["referrals"] if x["id"] == rf.json()["id"]][0]["status"] == "acceptee"

    def test_11_search_export_scoped(self, U):
        did = S["d"]["id"]
        code = S["d"]["code"]
        assert did in [x["id"] for x in call(U, "PAR1", "GET", "/dossiers", params={"q": "TEST_Beneficiaire"}).json()]
        assert call(U, "PAR2", "GET", "/dossiers", params={"q": "TEST_Beneficiaire"}).json() == [] or \
            did not in [x["id"] for x in call(U, "PAR2", "GET", "/dossiers", params={"q": "TEST_Beneficiaire"}).json()]
        e = call(U, "PAR2", "GET", "/export")
        assert e.status_code == 200 and "text/csv" in e.headers["content-type"]
        assert code not in e.text
        e1 = call(U, "PAR1", "GET", "/export")
        assert code in e1.text
        rows = list(csv.reader(io.StringIO(e1.content.decode("utf-8-sig"))))
        assert rows[0][0] == "Code"

    def test_12_reassign(self, U):
        did = S["d"]["id"]
        body = {"service": "parentalis", "from_member_id": U["PAR1"]["id"], "to_member_id": U["PAR2"]["id"],
                "transfer_confidential": True}
        assert call(U, "SIAS1", "POST", f"/dossiers/{did}/reassign", json=body).status_code == 403
        assert call(U, "PAR1", "POST", f"/dossiers/{did}/reassign", json=body).status_code == 403
        r = call(U, "DIR", "POST", f"/dossiers/{did}/reassign", json=body)
        assert r.status_code == 200, r.text
        assert r.json()["transferred_notes"] == 1
        p2 = call(U, "PAR2", "GET", f"/dossiers/{did}")
        assert p2.status_code == 200
        ids = {n["id"] for n in p2.json()["notes"]}
        assert {S["notes"]["p_pro"], S["notes"]["p_hc"], S["notes"]["s_adm"]} <= ids
        assert S["notes"]["s_pro"] not in ids
        assert call(U, "PAR1", "GET", f"/dossiers/{did}").status_code == 404

    def test_13_former_author_after_reassign(self, U):
        """Records whether PAR1 (lost access) can still edit/share their old notes (potential gap)."""
        nid = S["notes"]["p_hc"]
        r = call(U, "PAR1", "PATCH", f"/notes/{nid}", json={"body": "TEST_after_loss"})
        S["former_author_edit_status"] = r.status_code
        r2 = call(U, "PAR1", "POST", f"/notes/{nid}/share",
                  json={"member_id": U["SIAS1"]["id"], "consent_confirmed": True, "reason": "after loss TEST"})
        S["former_author_share_status"] = r2.status_code
        print("FORMER AUTHOR edit", r.status_code, "share", r2.status_code)
        assert r.status_code in (403, 404) and r2.status_code in (403, 404), \
            f"PAR1 lost dossier access but can still edit ({r.status_code}) / share ({r2.status_code}) its note"

    def test_14_suspension(self, U):
        pid = U["PAR2"]["id"]
        assert call(U, "PAR1", "PATCH", f"{API}/users/{pid}/access", json={"suspended": True}).status_code == 403
        assert call(U, "DIR", "PATCH", f"{API}/users/{U['DIR']['id']}/access", json={"suspended": True}).status_code == 409
        assert call(U, "DIR", "PATCH", f"{API}/users/{pid}/access", json={"services": ["nope"]}).status_code == 400
        assert call(U, "DIR", "PATCH", f"{API}/users/{pid}/access", json={"suspended": True}).status_code == 200
        for path in ("/dossiers", f"/dossiers/{S['d']['id']}", "/shared", "/my-tasks", "/export", f"{API}/admin/requests",
                     f"{API}/admin/stats", f"{API}/me"):
            assert call(U, "PAR2", "GET", path).status_code == 403, path
        assert pid not in [m["user_id"] for m in call(U, "DIR", "GET", "/members").json()]
        assert call(U, "DIR", "PATCH", f"{API}/users/{pid}/access", json={"suspended": False}).status_code == 200
        assert call(U, "PAR2", "GET", "/dossiers").status_code == 200
        r = call(U, "DIR", "PATCH", f"{API}/users/{pid}/access", json={"services": ["parentalis", "silfa"]})
        assert r.status_code == 200 and r.json()["services"] == ["parentalis", "silfa"]
        call(U, "DIR", "PATCH", f"{API}/users/{pid}/access", json={"services": ["parentalis"]})

    def test_15_journal(self, U):
        for who in ("SIAS1", "PAR1", "PAR2"):
            assert call(U, who, "GET", "/journal").status_code == 403
        j = call(U, "DIR", "GET", "/journal", params={"dossier_id": S["d"]["id"]}).json()
        acts = {x["action"] for x in j}
        for a in ("dossier_view", "note_share", "reassign", "dossier_denied", "orientation", "note_create"):
            assert a in acts, a
        allj = call(U, "DIR", "GET", "/journal").json()
        assert {"export", "suspend", "search"} <= {x["action"] for x in allj}

    def test_16_request_scoping(self, U, mdb):
        mk = lambda svc: requests.post(f"{LOCAL_API}/requests", headers=fwd(), timeout=30, json={
            "type": "appointment", "name": "TEST_pytest_scope", "email": "delivered@resend.dev", "service": svc}).json()["id"]
        par, pre = mk("parentalis"), mk("prevention")
        CREATED["requests"] += [par, pre]
        p1 = {x["id"] for x in call(U, "PAR1", "GET", f"{API}/admin/requests").json()}
        assert par in p1 and pre not in p1
        assert all(x["type"] == "appointment" and x["service"] == "parentalis"
                   for x in call(U, "PAR1", "GET", f"{API}/admin/requests").json())
        for who in ("DIR", "SIAS1"):
            ids = {x["id"] for x in call(U, who, "GET", f"{API}/admin/requests").json()}
            assert {par, pre} <= ids
        assert call(U, "PAR1", "PATCH", f"{API}/admin/requests/{pre}", json={"status": "traitee"}).status_code == 404
        assert call(U, "PAR1", "PATCH", f"{API}/admin/requests/{par}", json={"status": "en_cours"}).status_code == 200
        st = call(U, "PAR1", "GET", f"{API}/admin/stats").json()
        exp_reg = mdb.requests.count_documents({"type": "registration", "service": {"$in": ["parentalis"]}})
        S["par_stats"] = st
        assert st["registration"]["total"] == 0, f"stats leak non-appointment types: {st} (db {exp_reg})"
