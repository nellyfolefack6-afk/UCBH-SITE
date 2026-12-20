# Iteration 3: TEVA/DÉCLIC/JEEX/RELAIS requests, gallery (object storage), complaints register (DIR only), code ZIP export
import io
import json
import zipfile

import pytest
import requests
from PIL import Image

from conftest import LOCAL_API, BASE_URL, fwd, hdr, _get_user, _token

API = f"{BASE_URL}/api"
PEOPLE = {
    "DIR": ("ucbh-dir+clerk_test@example.com", "admin", []),
    "SIAS1": ("ucbh-sias1+clerk_test@example.com", "equipe", ["sias"]),
    "PAR1": ("ucbh-par1+clerk_test@example.com", "equipe", ["parentalis"]),
    "VIS": ("ucbh-vis+clerk_test@example.com", "visiteur", []),
}
S = {}
CREATED = {"requests": [], "complaints": [], "photos": [], "exports": []}


@pytest.fixture(scope="module")
def U(mdb):
    out = {}
    for key, (email, role, services) in PEOPLE.items():
        u = _get_user(email)
        tok = _token(u["id"])
        requests.get(f"{API}/me", headers=hdr(tok), timeout=30)
        mdb.users.update_one({"user_id": u["id"]}, {"$set": {"role": role, "services": services, "env": "preview",
                                                              "email": email, "name": f"TEST_{key}", "suspended": False}},
                             upsert=True)
        out[key] = {"id": u["id"], "token": tok}
    yield out
    for rid in CREATED["requests"]:
        mdb.requests.delete_one({"id": rid})
    for cid in CREATED["complaints"]:
        mdb.complaints.delete_one({"id": cid})
    for pid in CREATED["photos"]:
        mdb.gallery.update_one({"id": pid}, {"$set": {"is_deleted": True, "active": False}})
    for eid in CREATED["exports"]:
        mdb.code_exports.delete_one({"id": eid})


def call(U, who, method, url, **kw):
    h = hdr(U[who]["token"]) if who else {}
    return requests.request(method, f"{API}{url}", headers=h, timeout=120, **kw)


def png_bytes():
    b = io.BytesIO()
    Image.new("RGB", (40, 30), (200, 120, 20)).save(b, "PNG")
    return b.getvalue()


BASE_REQ = {"name": "TEST_Parent", "email": "delivered@resend.dev", "phone": "555-0100"}


class TestRequests:
    def test_01_declic(self, U, mdb):
        r = requests.post(f"{LOCAL_API}/requests", headers=fwd(), json={**BASE_REQ, "type": "declic", "child_name": "TEST_Kid", "grade": "4",
                                                   "availability": "soirs", "message": "hi"}, timeout=30)
        assert r.status_code == 201, r.text
        CREATED["requests"].append(r.json()["id"]); S["declic"] = r.json()["id"]
        d = mdb.requests.find_one({"id": S["declic"]})
        assert d["service"] == "passerelle" and d["child_name"] == "TEST_Kid" and d["grade"] == "4"

    def test_02_jeex(self, U, mdb):
        r = requests.post(f"{LOCAL_API}/requests", headers=fwd(), json={**BASE_REQ, "type": "jeex", "situation": "descolarise", "grade": "19"},
                          timeout=30)
        assert r.status_code == 201, r.text
        CREATED["requests"].append(r.json()["id"]); S["jeex"] = r.json()["id"]
        assert mdb.requests.find_one({"id": S["jeex"]})["situation"] == "descolarise"

    def test_03_relais_validation(self, U, mdb):
        base = {**BASE_REQ, "type": "relais", "role": "Enseignant", "relais_kind": "relais"}
        r = requests.post(f"{LOCAL_API}/requests", headers=fwd(), json={**base, "organization": "TEST_Ecole", "student_info": "TEST_eleve X",
                                                   "consent_confirmed": False}, timeout=30)
        assert r.status_code == 400, r.text
        r = requests.post(f"{LOCAL_API}/requests", headers=fwd(), json={**base, "organization": ""}, timeout=30)
        assert r.status_code == 400, r.text
        r = requests.post(f"{LOCAL_API}/requests", headers=fwd(), json={**base, "organization": "TEST_Ecole", "student_info": "TEST_eleve X",
                                                   "consent_confirmed": True}, timeout=30)
        assert r.status_code == 201, r.text
        CREATED["requests"].append(r.json()["id"]); S["relais"] = r.json()["id"]
        d = mdb.requests.find_one({"id": S["relais"]})
        assert d["student_info"] == "TEST_eleve X" and d["consent_confirmed"] is True and d["service"] == "passerelle"

    def test_04_scope(self, U):
        for who in ("DIR", "SIAS1"):
            ids = {x["id"] for x in call(U, who, "GET", "/admin/requests").json()}
            assert {S["declic"], S["jeex"], S["relais"]} <= ids, who
            r = call(U, who, "GET", "/admin/requests", params={"type": "relais"})
            assert all(x["type"] == "relais" for x in r.json())
        par = call(U, "PAR1", "GET", "/admin/requests")
        assert par.status_code == 200
        pids = {x["id"] for x in par.json()}
        assert not ({S["declic"], S["jeex"], S["relais"]} & pids)
        assert call(U, "PAR1", "PATCH", f"/admin/requests/{S['relais']}", json={"status": "en_cours"}).status_code == 404
        st = call(U, "DIR", "GET", "/admin/stats").json()
        assert all(k in st for k in ("declic", "jeex", "relais")) and st["relais"]["total"] >= 1
        assert call(U, "PAR1", "GET", "/admin/stats").json()["relais"]["total"] == 0


class TestGallery:
    def test_10_upload_rules(self, U):
        f = {"file": ("t.png", png_bytes(), "image/png")}
        d = {"album": "maya", "caption_fr": "TEST_fr", "caption_en": "TEST_en", "consent": "true"}
        assert call(None, None, "POST", "/admin/gallery", files=f, data=d).status_code == 401
        assert call(U, "VIS", "POST", "/admin/gallery", files=f, data=d).status_code == 403
        assert call(U, "SIAS1", "POST", "/admin/gallery", files=f, data={**d, "consent": "false"}).status_code == 400
        assert call(U, "SIAS1", "POST", "/admin/gallery", files={"file": ("t.pdf", b"%PDF-1.4", "application/pdf")},
                    data=d).status_code == 415
        r = call(U, "SIAS1", "POST", "/admin/gallery", files=f, data=d)
        assert r.status_code == 201, r.text
        j = r.json(); CREATED["photos"].append(j["id"]); S["photo"] = j["id"]
        assert "storage_path" not in j and j["album"] == "maya"

    def test_11_public_and_bytes(self, U, mdb):
        rec = mdb.gallery.find_one({"id": S["photo"]})
        assert rec["storage_path"].startswith("ucbh-london/") and rec["owner_id"] and rec["is_deleted"] is False
        lst = requests.get(f"{API}/gallery", timeout=30).json()
        mine = [p for p in lst if p["id"] == S["photo"]]
        assert mine and "storage_path" not in mine[0]
        assert all("storage_path" not in p for p in lst)
        img = requests.get(f"{API}/gallery/{S['photo']}/image", timeout=60)
        assert img.status_code == 200 and img.headers["content-type"] == "image/png" and img.content == png_bytes()
        assert call(U, "SIAS1", "GET", "/admin/gallery").status_code == 200
        assert call(None, None, "GET", "/admin/gallery").status_code == 401

    def test_12_hide_delete(self, U):
        assert call(U, "SIAS1", "PATCH", f"/admin/gallery/{S['photo']}", json={"active": False}).status_code == 200
        assert S["photo"] not in {p["id"] for p in requests.get(f"{API}/gallery", timeout=30).json()}
        assert requests.get(f"{API}/gallery/{S['photo']}/image", timeout=30).status_code == 404
        assert call(U, "SIAS1", "GET", f"/admin/gallery/{S['photo']}/image").status_code == 200
        assert call(U, "SIAS1", "DELETE", f"/admin/gallery/{S['photo']}").status_code == 200
        assert S["photo"] not in {p["id"] for p in call(U, "SIAS1", "GET", "/admin/gallery").json()}
        assert call(U, "SIAS1", "DELETE", f"/admin/gallery/{S['photo']}").status_code == 404


class TestComplaints:
    def test_20_forbidden(self, U):
        body = {"subject": "TEST_sujet", "description": "TEST_desc"}
        assert call(None, None, "GET", "/plaintes").status_code == 401
        for who in ("SIAS1", "PAR1", "VIS"):
            assert call(U, who, "GET", "/plaintes").status_code == 403
            assert call(U, who, "POST", "/plaintes", json=body).status_code == 403

    def test_21_crud(self, U):
        r = call(U, "DIR", "POST", "/plaintes", json={"subject": "TEST_Plainte confidentielle", "description": "TEST_desc",
                                                      "anonymous": True, "complainant_name": "TEST_Nom",
                                                      "complainant_contact": "x@example.com", "severity": "elevee"})
        assert r.status_code == 201, r.text
        j = r.json(); CREATED["complaints"].append(j["id"]); S["pl"] = j["id"]
        import re
        assert re.match(r"^PL-\d{4}-\d{4}$", j["code"]) and j["complainant_name"] == "" and j["complainant_contact"] == ""
        for who in ("SIAS1", "PAR1", "VIS"):
            assert call(U, who, "GET", f"/plaintes/{S['pl']}").status_code == 403
            assert call(U, who, "PATCH", f"/plaintes/{S['pl']}", json={"status": "fermee"}).status_code == 403
            assert call(U, who, "POST", f"/plaintes/{S['pl']}/entries", json={"body": "x"}).status_code == 403
        assert call(U, "DIR", "PATCH", f"/plaintes/{S['pl']}", json={"status": "en_examen", "severity": "faible"}).status_code == 200
        assert call(U, "DIR", "POST", f"/plaintes/{S['pl']}/entries", json={"kind": "action", "body": "TEST_entry"}).status_code == 201
        g = call(U, "DIR", "GET", f"/plaintes/{S['pl']}").json()
        assert g["status"] == "en_examen" and g["severity"] == "faible" and g["entries"][0]["body"] == "TEST_entry"
        assert any(x["id"] == S["pl"] for x in call(U, "DIR", "GET", "/plaintes").json())
        assert call(U, "DIR", "GET", "/plaintes/nope").status_code == 404

    def test_22_journal_and_isolation(self, U):
        acts = {x["action"] for x in call(U, "DIR", "GET", "/centrale/journal").json() if x.get("resource_id") == S["pl"]}
        assert {"complaint_create", "complaint_view", "complaint_edit", "complaint_entry"} <= acts, acts
        d = call(U, "DIR", "GET", "/centrale/dossiers", params={"q": "TEST_Plainte"}).json()
        assert not d
        exp = call(U, "DIR", "GET", "/centrale/export")
        assert "TEST_Plainte" not in exp.text and "PL-" not in exp.text


class TestCodeExport:
    def test_30_forbidden(self, U):
        assert call(None, None, "POST", "/admin/code-export").status_code == 401
        for who in ("SIAS1", "PAR1", "VIS"):
            assert call(U, who, "POST", "/admin/code-export").status_code == 403
            assert call(U, who, "GET", "/admin/code-export").status_code == 403

    def test_31_export_zip(self, U):
        r = call(U, "DIR", "POST", "/admin/code-export")
        assert r.status_code == 201, r.text
        j = r.json(); CREATED["exports"].append(j["id"])
        assert "storage_path" not in j
        assert any(x["id"] == j["id"] for x in call(U, "DIR", "GET", "/admin/code-export").json())
        assert call(U, "SIAS1", "GET", f"/admin/code-export/{j['id']}").status_code == 403
        z = call(U, "DIR", "GET", f"/admin/code-export/{j['id']}")
        assert z.status_code == 200 and z.headers["content-type"] == "application/zip"
        names = zipfile.ZipFile(io.BytesIO(z.content)).namelist()
        print("zip entries", len(names), "size", len(z.content))
        assert any(n.startswith("ucbh-site/frontend/src/") for n in names)
        assert any(n.startswith("ucbh-site/backend/") for n in names)
        assert "ucbh-site/README.md" in names and "ucbh-site/netlify.toml" in names
        assert any(n.startswith("ucbh-site/frontend/public/images/") for n in names)
        bad = [n for n in names if n.rsplit("/", 1)[-1].startswith(".env") or "/memory/" in n or "/test_reports/" in n
               or "node_modules" in n]
        assert not bad, bad
        open("/tmp/ucbh_zip_names.json", "w").write(json.dumps(names))
