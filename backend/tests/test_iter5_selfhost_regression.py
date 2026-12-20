# Iteration 5: self-hosting switches (Resend/GCS/Clerk proxy/PUBLIC_SITE_URL/TRUSTED_CLIENT_IP_HEADER) must not change preview
# Run right after a backend restart (rate limiter is in-memory, 6 requests/IP/10 min). Run with -n0.
import io
import zipfile

import pytest
import requests
from PIL import Image

from conftest import LOCAL_API, BASE_URL, fwd, hdr, _get_user, _token

API = f"{BASE_URL}/api"
PEOPLE = {"DIR": ("ucbh-dir+clerk_test@example.com", "admin", []),
          "SIAS1": ("ucbh-sias1+clerk_test@example.com", "equipe", ["sias"])}
S = {}
CREATED = {"requests": [], "photos": [], "exports": [], "sessions": []}
BASE_REQ = {"name": "TEST_Parent", "email": "delivered@resend.dev", "phone": "555-0100"}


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
    for pid in CREATED["photos"]:
        mdb.gallery.update_one({"id": pid}, {"$set": {"is_deleted": True, "active": False}})
    for eid in CREATED["exports"]:
        mdb.code_exports.delete_one({"id": eid})
    for sid in CREATED["sessions"]:
        mdb.payment_transactions.delete_one({"session_id": sid})


def call(U, who, method, url, **kw):
    h = hdr(U[who]["token"]) if who else {}
    return requests.request(method, f"{API}{url}", headers=h, timeout=120, **kw)


def png_bytes():
    b = io.BytesIO()
    Image.new("RGB", (40, 30), (20, 120, 200)).save(b, "PNG")
    return b.getvalue()


# Public forms + rate limit (default right-most XFF, TRUSTED_CLIENT_IP_HEADER unset)
class TestForms:
    @pytest.mark.parametrize("extra", [
        {"type": "appointment", "service": "sias"},
        {"type": "declic", "child_name": "TEST_Kid", "grade": "4", "availability": "soirs"},
        {"type": "jeex", "situation": "descolarise", "grade": "19"},
        {"type": "relais", "role": "Enseignant", "relais_kind": "relais", "organization": "TEST_Ecole",
         "student_info": "TEST_eleve", "consent_confirmed": True},
    ])
    def test_01_forms(self, mdb, extra):
        r = requests.post(f"{LOCAL_API}/requests", headers=fwd(), json={**BASE_REQ, **extra}, timeout=30)
        assert r.status_code == 201, r.text
        rid = r.json()["id"]
        CREATED["requests"].append(rid)
        d = mdb.requests.find_one({"id": rid}, {"_id": 0})
        assert d and d["type"] == extra["type"] and d["name"] == "TEST_Parent"

    def test_02_rate_limit_not_bypassable(self, mdb):
        codes = []
        for i in range(8):
            h = {"X-Forwarded-For": f"10.9.9.{i}", "x-nf-client-connection-ip": f"10.8.8.{i}"}
            r = requests.post(f"{API}/requests", headers=h, json={**BASE_REQ, "type": "appointment", "service": "sias"},
                              timeout=30)
            codes.append(r.status_code)
            if r.status_code == 201:
                CREATED["requests"].append(r.json()["id"])
        print("codes", codes)
        assert codes[-2:] == [429, 429], codes  # spoofed headers never reset the per-IP limit


# Emergent object storage path (GCS_BUCKET unset)
class TestGallery:
    def test_10_upload_download_delete(self, U, mdb):
        r = call(U, "DIR", "POST", "/admin/gallery", files={"file": ("t.png", png_bytes(), "image/png")},
                 data={"album": "maya", "caption_fr": "TEST_fr", "caption_en": "TEST_en", "consent": "true"})
        assert r.status_code == 201, r.text
        pid = r.json()["id"]
        CREATED["photos"].append(pid)
        assert "storage_path" not in r.json()
        rec = mdb.gallery.find_one({"id": pid})
        assert rec["storage_path"].startswith("ucbh-london/")
        img = requests.get(f"{API}/gallery/{pid}/image", timeout=60)
        assert img.status_code == 200 and img.headers["content-type"] == "image/png" and img.content == png_bytes()
        assert call(U, "DIR", "DELETE", f"/admin/gallery/{pid}").status_code == 200
        assert requests.get(f"{API}/gallery/{pid}/image", timeout=30).status_code == 404


# Code ZIP export includes deploy files, excludes secrets
class TestExport:
    def test_20_zip(self, U):
        r = call(U, "DIR", "POST", "/admin/code-export")
        assert r.status_code == 201, r.text
        j = r.json(); CREATED["exports"].append(j["id"])
        z = call(U, "DIR", "GET", f"/admin/code-export/{j['id']}")
        assert z.status_code == 200 and z.headers["content-type"] == "application/zip"
        names = zipfile.ZipFile(io.BytesIO(z.content)).namelist()
        print("zip entries", len(names), "size", len(z.content))
        for need in ("DEPLOIEMENT.md", "netlify.toml", "deploy/cloudrun/Dockerfile", "deploy/cloudrun/cloudbuild.yaml",
                     "deploy/cloudrun/Dockerfile.dockerignore", "backend/requirements-cloudrun.txt",
                     "backend/requirements.txt", "frontend/package.json", "frontend/yarn.lock"):
            assert f"ucbh-site/{need}" in names, need
        assert any(n.startswith("ucbh-site/frontend/src/") for n in names)
        assert any(n.startswith("ucbh-site/frontend/public/images/") for n in names)
        assert "ucbh-site/frontend/public/_redirects" not in names
        bad = [n for n in names if n.rsplit("/", 1)[-1].startswith(".env") or n.endswith(".env")
               or n.endswith("env.yaml") or "/memory/" in n or "/test_reports/" in n or "node_modules" in n
               or "/tests/" in n]
        assert not bad, bad


# Stripe checkout origin check (PUBLIC_SITE_URL unset)
class TestCheckout:
    def test_30_preview_origin(self):
        r = requests.post(f"{API}/payments/checkout", json={"lookup_key": "don_25", "origin_url": BASE_URL}, timeout=60)
        assert r.status_code == 200, r.text
        j = r.json(); CREATED["sessions"].append(j["session_id"])
        assert j["checkout_url"].startswith("https://checkout.stripe.com/")

    @pytest.mark.parametrize("origin", ["https://evil.example", "https://ucbh-london.ca", ""])
    def test_31_foreign_origin(self, origin):
        r = requests.post(f"{API}/payments/checkout", json={"lookup_key": "don_25", "origin_url": origin}, timeout=30)
        assert r.status_code == 400, r.text


# Clerk config in preview (dev instance, no proxy)
class TestClerk:
    def test_40_config(self):
        j = requests.get(f"{API}/clerk/config", timeout=30).json()
        assert j["enabled"] is True and j["proxy_url"] == "" and j["publishable_key"].startswith("pk_test_")

    def test_41_proxy_404_in_dev(self):
        assert requests.get(f"{API}/__clerk/v1/environment", timeout=30).status_code == 404

    def test_42_admin_me(self, U):
        r = call(U, "DIR", "GET", "/me")
        assert r.status_code == 200 and r.json().get("role") == "admin", r.text
        assert requests.get(f"{API}/me", timeout=30).status_code == 401
