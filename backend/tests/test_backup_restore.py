import gzip
import sys
import uuid
from pathlib import Path

import requests
from bson import json_util

from conftest import BASE_URL, _env_file, hdr

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "deploy"))
from restore_backup import restore  # noqa: E402

API = f"{BASE_URL}/api"
EXPECTED = {"requests", "dossiers", "notes", "users", "workshops", "sessions", "events", "complaints",
            "hr_records", "schools", "gallery", "documents", "payment_transactions", "access_log"}


class TestBackupRestore:
    def test_backup_covers_and_restores(self, clerk_users, mdb, tmp_path):
        tok = clerk_users["admin"]["token"]
        r = requests.post(f"{API}/admin/backups", headers=hdr(tok), timeout=120)
        assert r.status_code == 201, r.text
        bid = r.json()["id"]
        raw = requests.get(f"{API}/admin/backups/{bid}", headers=hdr(tok), timeout=120)
        assert raw.status_code == 200
        f = tmp_path / "b.json.gz"
        f.write_bytes(raw.content)
        cols = json_util.loads(gzip.decompress(raw.content))["collections"]
        live = set(mdb.list_collection_names())
        assert (EXPECTED & live) <= set(cols), sorted((EXPECTED & live) - set(cols))
        assert "email_outbox" not in cols
        for name in ("requests", "dossiers", "users"):
            if name in live:
                assert len(cols[name]) <= mdb[name].count_documents({}) + 5
        target = f"restore_test_{uuid.uuid4().hex[:8]}"
        client = mdb.client
        try:
            counts = restore(str(f), target, _env_file("MONGO_URL"))
            rdb = client[target]
            for name, docs in cols.items():
                assert rdb[name].count_documents({}) == len(docs) == counts[name]
            sample = cols.get("requests") or []
            if sample:
                got = rdb.requests.find_one({"_id": sample[0]["_id"]})
                assert got == sample[0]
            try:
                restore(str(f), target, _env_file("MONGO_URL"))
                raise AssertionError("restore over a non-empty base must be refused")
            except SystemExit:
                pass
        finally:
            assert target.startswith("restore_test_")  # only the scratch base created above
            client.drop_database(target)
            mdb.backups.delete_one({"id": bid})
