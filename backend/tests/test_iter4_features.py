# Iteration 4: HR records (direction only), RELAIS partner schools, documents email after DÉCLIC/JEEX/appointment, gallery event albums
# ruff: noqa: F811
import io
import time
import uuid

import pytest
import requests
from PIL import Image

from conftest import LOCAL_API, BASE_URL, hdr, fwd
from test_centrale_authz import U, PEOPLE  # noqa: F401,F811  (module fixture U creates/refreshes the La Centrale users)

API = f"{BASE_URL}/api"
S = {}
CREATED = {"hr": [], "schools": [], "requests": [], "photos": [], "dossiers": []}


@pytest.fixture(scope="module", autouse=True)
def cleanup(mdb, U):
    yield
    for i in CREATED["hr"]:
        mdb.hr_records.delete_one({"id": i})
    for i in CREATED["schools"]:
        mdb.schools.delete_one({"id": i})
    for i in CREATED["requests"]:
        mdb.requests.delete_one({"id": i})
    for i in CREATED["dossiers"]:
        mdb.dossiers.delete_one({"id": i})
    for i in CREATED["photos"]:
        requests.delete(f"{API}/admin/gallery/{i}", headers=hdr(U["DIR"]["token"]), timeout=30)


def call(U, who, method, path, **kw):
    return requests.request(method, f"{API}{path}", headers=hdr(U[who]["token"]), timeout=60, **kw)


class TestHR:
    def test_01_hr_denied_for_non_direction(self, U):
        assert requests.get(f"{API}/rh", timeout=30).status_code == 401
        for who in ("SIAS1", "PAR1", "VIS"):
            assert call(U, who, "GET", "/rh").status_code == 403, who
        assert call(U, "SIAS1", "POST", "/rh", json={"name": "TEST_x"}).status_code == 403
        j = call(U, "DIR", "GET", "/centrale/journal", params={"actor": "ucbh-sias1"}).json()
        denied = [x for x in j if x["action"] == "hr_denied"]
        assert denied and denied[0]["allowed"] is False
        S["vis_denied"] = [x for x in call(U, "DIR", "GET", "/centrale/journal", params={"actor": "ucbh-vis"}).json()
                           if x["action"] == "hr_denied"]

    def test_02_hr_crud(self, U):
        r = call(U, "DIR", "POST", "/rh", json={"name": "TEST_Employe RH", "kind": "benevole", "email": "rh@example.com",
                                               "position": "Animateur", "service": "silfa", "start_date": "2026-01-05"})
        assert r.status_code == 201, r.text
        d = r.json()
        CREATED["hr"].append(d["id"])
        S["hr"] = d
        assert d["kind"] == "benevole" and d["status"] == "actif" and d["entries"] == []
        assert call(U, "DIR", "POST", "/rh", json={"name": "TEST_bad", "kind": "nope"}).status_code == 422
        lst = call(U, "DIR", "GET", "/rh").json()
        row = [x for x in lst if x["id"] == d["id"]][0]
        assert "entries" not in row and row["name"] == "TEST_Employe RH"
        assert call(U, "DIR", "PATCH", f"/rh/{d['id']}", json={"position": "Coordonnateur", "status": "inactif"}).status_code == 200
        assert call(U, "DIR", "PATCH", f"/rh/{d['id']}", json={}).status_code == 400
        e = call(U, "DIR", "POST", f"/rh/{d['id']}/entries", json={"kind": "contrat", "date": "2026-01-05", "body": "TEST_contrat signé"})
        assert e.status_code == 201 and e.json()["kind"] == "contrat"
        g = call(U, "DIR", "GET", f"/rh/{d['id']}").json()
        assert g["position"] == "Coordonnateur" and g["status"] == "inactif"
        assert g["entries"][0]["body"] == "TEST_contrat signé"
        assert call(U, "DIR", "GET", f"/rh/{uuid.uuid4()}").status_code == 404
        assert call(U, "PAR1", "GET", f"/rh/{d['id']}").status_code == 403
        assert call(U, "PAR1", "POST", f"/rh/{d['id']}/entries", json={"body": "x"}).status_code == 403
        assert call(U, "PAR1", "PATCH", f"/rh/{d['id']}", json={"position": "x"}).status_code == 403

    def test_03_hr_audit_and_isolation(self, U):
        did = S["hr"]["id"]
        acts = {x["action"] for x in call(U, "DIR", "GET", "/centrale/journal").json() if x.get("resource_id") == did}
        assert {"hr_create", "hr_view", "hr_edit", "hr_entry"} <= acts, acts
        ds = call(U, "DIR", "GET", "/centrale/dossiers").json()
        assert did not in [x["id"] for x in ds]
        assert "TEST_Employe RH" not in [x.get("name") for x in ds]
        assert "TEST_Employe RH" not in call(U, "DIR", "GET", "/centrale/export").text
        assert "TEST_Employe RH" not in call(U, "DIR", "GET", "/centrale/dossiers", params={"q": "TEST_Employe"}).text


class TestSchools:
    def test_04_schools_authz(self, U):
        assert call(U, "PAR1", "GET", "/centrale/schools").status_code == 403
        assert call(U, "PAR1", "POST", "/centrale/schools", json={"name": "TEST_X"}).status_code == 403
        assert call(U, "VIS", "GET", "/centrale/schools").status_code == 403
        assert call(U, "SIAS1", "GET", "/centrale/schools").status_code == 200
        assert call(U, "DIR", "GET", "/centrale/schools").status_code == 200

    def test_05_school_create_dup_patch_counts(self, U):
        name = f"TEST_Ecole {uuid.uuid4().hex[:6]}"
        r = call(U, "SIAS1", "POST", "/centrale/schools", json={"name": name, "contact_name": "Mme Prof", "status": "prospect"})
        assert r.status_code == 201, r.text
        sid = r.json()["id"]
        CREATED["schools"].append(sid)
        S["school"] = {"id": sid, "name": name}
        assert call(U, "DIR", "POST", "/centrale/schools", json={"name": name.upper()}).status_code == 409
        assert call(U, "DIR", "POST", "/centrale/schools", json={"name": f"  {name.lower()} "}).status_code == 409
        assert call(U, "DIR", "PATCH", f"/centrale/schools/{sid}", json={"status": "partenaire", "agreement_date": "2026-09-01"}).status_code == 200
        assert call(U, "PAR1", "PATCH", f"/centrale/schools/{sid}", json={"status": "inactif"}).status_code == 403
        assert call(U, "DIR", "PATCH", f"/centrale/schools/{uuid.uuid4()}", json={"status": "inactif"}).status_code == 404
        # a RELAIS request whose organization matches (different case)
        rq = requests.post(f"{LOCAL_API}/requests", headers=fwd(), timeout=30, json={
            "type": "relais", "name": "TEST_Prof Relais", "email": "delivered@resend.dev", "organization": name.lower(),
            "relais_kind": "relais", "role": "Enseignant", "student_info": "TEST élève 5e année", "consent_confirmed": True})
        assert rq.status_code == 201, rq.text
        CREATED["requests"].append(rq.json()["id"])
        S["relais_req"] = rq.json()["id"]
        s = [x for x in call(U, "SIAS1", "GET", "/centrale/schools").json() if x["id"] == sid][0]
        assert s["status"] == "partenaire" and s["requests"] == 1 and s["open_requests"] == 1, s

    def test_06_dossier_from_relais_request(self, U):
        rid = S["relais_req"]
        r = call(U, "SIAS1", "POST", "/centrale/dossiers", json={"name": "TEST_Eleve Relais", "source_request_id": rid,
                                                                  "summary": "RELAIS · test"})
        assert r.status_code == 201, r.text
        CREATED["dossiers"].append(r.json()["id"])
        reqs = call(U, "SIAS1", "GET", "/admin/requests", params={"type": "relais"}).json()
        mine = [x for x in reqs if x["id"] == rid][0]
        assert mine["dossier_id"] == r.json()["id"]


class TestDocuments:
    def test_07_documents_public_lists(self):
        docs = requests.get(f"{API}/documents", timeout=30).json()
        svc = {d["service"] for d in docs}
        assert {"declic", "jeex"} <= svc, svc
        dec = [d for d in docs if d["service"] == "declic"][0]
        assert "bulletin" in dec["items_fr"].lower()

    def test_08_requests_trigger_documents(self, U):
        tag = uuid.uuid4().hex[:6]
        for body in ({"type": "declic", "name": "TEST_Famille Declic", "email": f"delivered+declic{tag}@resend.dev",
                      "child_name": "TEST enfant", "grade": "5e"},
                     {"type": "jeex", "name": "TEST_Jeune Jeex", "email": f"delivered+jeex{tag}@resend.dev",
                      "situation": "scolarise", "lang": "en"},
                     {"type": "appointment", "name": "TEST_Parent", "email": f"delivered+par{tag}@resend.dev",
                      "service": "parentalis"}):
            r = requests.post(f"{LOCAL_API}/requests", headers=fwd(), timeout=30, json=body)
            assert r.status_code == 201, r.text
            CREATED["requests"].append(r.json()["id"])
        time.sleep(6)


class TestGallery:
    @staticmethod
    def _png():
        b = io.BytesIO()
        Image.new("RGB", (12, 12), (200, 50, 50)).save(b, "PNG")
        return b.getvalue()

    def test_09_event_fields(self, U):
        ups = [("TEST_Fete Hiver", "TEST_Winter Party", "2026-12-12"), ("TEST_Fete Ete", "TEST_Summer Party", "2026-06-20")]
        for fr, en, d in ups:
            r = requests.post(f"{API}/admin/gallery", headers=hdr(U["DIR"]["token"]), timeout=90,
                              files={"file": ("t.png", self._png(), "image/png")},
                              data={"album": "evenements", "caption_fr": "TEST_cap", "caption_en": "TEST_cap", "consent": "true",
                                    "event_title_fr": fr, "event_title_en": en, "event_date": d})
            assert r.status_code == 201, r.text
            assert "storage_path" not in r.json()
            CREATED["photos"].append(r.json()["id"])
            assert r.json()["event_date"] == d
        pub = {p["id"]: p for p in requests.get(f"{API}/gallery", params={"album": "evenements"}, timeout=30).json()}
        p = pub[CREATED["photos"][0]]
        assert p["event_title_fr"] == "TEST_Fete Hiver" and p["event_title_en"] == "TEST_Winter Party" and p["event_date"] == "2026-12-12"
        assert "storage_path" not in p

    def test_10_invalid_event_date(self, U):
        for bad in ("12/12/2026", "2026-1-2", "abc"):
            r = requests.post(f"{API}/admin/gallery", headers=hdr(U["DIR"]["token"]), timeout=60,
                              files={"file": ("t.png", self._png(), "image/png")},
                              data={"album": "evenements", "consent": "true", "event_date": bad})
            assert r.status_code == 400, (bad, r.status_code)
        pid = CREATED["photos"][0]
        assert call(U, "DIR", "PATCH", f"/admin/gallery/{pid}", json={"event_date": "bad"}).status_code == 422
        assert call(U, "DIR", "PATCH", f"/admin/gallery/{pid}", json={"event_title_en": "TEST_Winter Party 2"}).status_code == 200
        assert requests.post(f"{API}/admin/gallery", timeout=30, files={"file": ("t.png", self._png(), "image/png")},
                             data={"album": "evenements", "consent": "true"}).status_code == 401
