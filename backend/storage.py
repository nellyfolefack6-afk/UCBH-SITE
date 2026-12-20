import os

import requests

STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
APP_NAME = "ucbh-london"
# Self-hosted mode: set GCS_BUCKET to use Google Cloud Storage (Cloud Run service account credentials).
GCS_BUCKET = os.environ.get("GCS_BUCKET") or ""


def _bucket():
    from google.cloud import storage as gcs
    return gcs.Client().bucket(GCS_BUCKET)


def storage_key() -> str:
    key = os.environ.get("EMERGENT_STORAGE_KEY")
    if not key:
        raise RuntimeError("EMERGENT_STORAGE_KEY is not set")
    return key


def put_object(path: str, data: bytes, content_type: str) -> dict:
    if GCS_BUCKET:
        _bucket().blob(path).upload_from_string(data, content_type=content_type)
        return {"path": path, "size": len(data)}
    resp = requests.put(f"{STORAGE_URL}/objects/{path}",
                        headers={"X-Storage-Key": storage_key(), "Content-Type": content_type},
                        data=data, timeout=120)
    resp.raise_for_status()
    return resp.json()


def get_object(path: str) -> tuple[bytes, str]:
    if GCS_BUCKET:
        blob = _bucket().blob(path)
        data = blob.download_as_bytes()
        return data, blob.content_type or "application/octet-stream"
    resp = requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": storage_key()}, timeout=60)
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")
