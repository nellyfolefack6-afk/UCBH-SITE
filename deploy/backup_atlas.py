"""Sauvegarde complète en LECTURE SEULE d'une base MongoDB vers un fichier local .json.gz.

Usage : MONGO_URL=... DB_NAME=... python deploy/backup_atlas.py   (à lancer AVANT toute migration)
"""
import gzip
import os
from datetime import datetime, timezone

from bson import json_util
from pymongo import MongoClient

db = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
dump = {c: list(db[c].find({})) for c in db.list_collection_names()}
name = f"sauvegarde-{os.environ['DB_NAME']}-{datetime.now(timezone.utc):%Y%m%d-%H%M}.json.gz"
with gzip.open(name, "wt", encoding="utf-8") as f:
    f.write(json_util.dumps(dump))
print(f"{name} : {sum(len(v) for v in dump.values())} documents, {len(dump)} collections.")
print("Conservez ce fichier hors ligne. Restauration : mongorestore ou script inverse, jamais par-dessus sans vérifier.")
