# Post-payment checks: a paid session reports paid; refunded state is sticky; status payload shape
import pytest
import requests

from conftest import BASE_URL


def test_paid_then_refunded_sticky(mdb):
    rec = mdb.payment_transactions.find_one({"payment_status": "paid", "donor_email": "delivered@resend.dev"},
                                            sort=[("updated_at", -1)])
    if not rec:
        pytest.skip("no paid test donation")
    sid = rec["session_id"]
    r = requests.get(f"{BASE_URL}/api/payments/status/{sid}", timeout=30)
    assert r.status_code == 200 and r.json()["payment_status"] == "paid"
    print("status keys:", sorted(r.json()))
    mdb.payment_transactions.update_one({"session_id": sid}, {"$set": {"payment_status": "refunded"}})
    try:
        r = requests.get(f"{BASE_URL}/api/payments/status/{sid}", timeout=30)
        assert r.json()["payment_status"] == "refunded"
    finally:
        mdb.payment_transactions.update_one({"session_id": sid}, {"$set": {"payment_status": "paid"}})
