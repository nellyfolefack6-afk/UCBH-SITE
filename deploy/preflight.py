"""Vérification en LECTURE SEULE de l'infrastructure existante (Atlas, Clerk). N'écrit rien.

Usage : MONGO_URL=... DB_NAME=... CLERK_SECRET_KEY=... python deploy/preflight.py
"""
import json
import os
import urllib.request

from pymongo import MongoClient

SITE_COLLECTIONS = {
    "access_log", "backups", "code_exports", "complaints", "counters", "cron_runs", "documents", "dossiers",
    "email_outbox", "events", "gallery", "hr_records", "jobs", "notes", "payment_transactions", "requests",
    "schools", "sessions", "status_checks", "users", "workshops",
}
SITE_USER_FIELDS = {"user_id", "email", "role"}


def mongo():
    url, name = os.environ.get("MONGO_URL"), os.environ.get("DB_NAME")
    if not url or not name:
        print("[Atlas] MONGO_URL et DB_NAME requis."); return
    client = MongoClient(url, serverSelectionTimeoutMS=8000)
    client.admin.command("ping")
    print("[Atlas] Connexion OK. Bases visibles :", ", ".join(client.list_database_names()))
    db = client[name]
    existing = set(db.list_collection_names())
    print(f"[Atlas] Base cible « {name} » : {len(existing)} collection(s).")
    if not existing:
        print("  -> Base vide : aucun risque de conflit. Le site y créera ses collections."); return
    clash = sorted(existing & SITE_COLLECTIONS)
    for c in sorted(existing):
        print(f"   - {c}: {db[c].estimated_document_count()} document(s){'  <-- MÊME NOM QUE LE SITE' if c in clash else ''}")
    if clash:
        print("\n  ATTENTION : collections de même nom. Ne PAS déployer sur cette base sans analyse.")
        sample = db.users.find_one({}, {"_id": 0}) if "users" in clash else None
        if sample:
            print("  Champs d'un compte existant :", sorted(sample.keys()))
            print("  Compatible avec le site :", SITE_USER_FIELDS <= set(sample.keys()))
        print("  Recommandation : utiliser un DB_NAME distinct (ex. ucbh_site) sur le même cluster Atlas.")


def clerk():
    key = os.environ.get("CLERK_SECRET_KEY")
    if not key:
        print("[Clerk] CLERK_SECRET_KEY non fourni, vérification ignorée."); return
    req = urllib.request.Request("https://api.clerk.com/v1/users/count", headers={"Authorization": f"Bearer {key}",
                                                                                     "User-Agent": "ucbh-preflight"})
    with urllib.request.urlopen(req, timeout=10) as r:
        total = json.load(r).get("total_count")
    mode = "PRODUCTION" if key.startswith("sk_live_") else "TEST"
    print(f"[Clerk] Clé valide ({mode}). {total} compte(s) existant(s) : ils seront réutilisés tels quels.")


if __name__ == "__main__":
    for step in (mongo, clerk):
        try:
            step()
        except Exception as e:
            print(f"[{step.__name__}] ÉCHEC : {e}")
        print()
