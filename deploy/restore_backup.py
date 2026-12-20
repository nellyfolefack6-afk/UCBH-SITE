"""Restaure une sauvegarde .json.gz dans une base VIDE (jamais par-dessus des données existantes).

Usage : MONGO_URL=... python deploy/restore_backup.py sauvegarde.json.gz <base_cible_vide>
Ensuite, vérifiez la base restaurée avant de pointer DB_NAME dessus.
"""
import gzip
import sys

from bson import json_util
from pymongo import MongoClient
import os


def restore(path: str, target: str, mongo_url: str) -> dict:
    with gzip.open(path, "rt", encoding="utf-8") as f:
        data = json_util.loads(f.read())
    cols = data.get("collections", data)
    db = MongoClient(mongo_url)[target]
    if db.list_collection_names():
        raise SystemExit(f"Refus : la base « {target} » n'est pas vide. Choisissez une base neuve.")
    counts = {}
    for name, docs in cols.items():
        if docs:
            db[name].insert_many(docs, ordered=False)
        counts[name] = len(docs)
    return counts


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    result = restore(sys.argv[1], sys.argv[2], os.environ["MONGO_URL"])
    print(f"Restauré : {sum(result.values())} documents dans {len(result)} collections.")
    for k, v in sorted(result.items()):
        print(f"  {k}: {v}")
