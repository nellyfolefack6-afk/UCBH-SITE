import os
import uuid
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient

load_dotenv(Path(__file__).parent / ".env")

client = AsyncIOMotorClient(os.environ["MONGO_URL"])
db = client[os.environ["DB_NAME"]]
TEAM_EMAIL = os.environ["TEAM_EMAIL"]

SERVICE_SLUGS = ["sias", "parentalis", "prevention", "dici-ailleurs", "passerelle", "silfa", "clic-et-vie"]
SERVICE_NAMES = {"sias": "SIAS", "parentalis": "PARENTALIS", "prevention": "Prévention sociale et juridique",
                 "dici-ailleurs": "D'ici & D'Ailleurs", "passerelle": "PASSERELLE", "silfa": "SILFA",
                 "clic-et-vie": "Clic & Vie"}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


async def audit(actor: dict, action: str, *, dossier_id: str = "", resource_id: str = "", detail: str = "",
                allowed: bool = True) -> None:
    await db.access_log.insert_one({
        "id": str(uuid.uuid4()), "at": now_iso(), "actor_id": actor.get("user_id", ""),
        "actor_email": actor.get("email", ""), "action": action, "dossier_id": dossier_id,
        "resource_id": resource_id, "detail": detail, "allowed": allowed})
