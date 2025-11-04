from fastapi import FastAPI, APIRouter, HTTPException  # ADDED HTTPException
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List
import uuid
from datetime import datetime, timezone
import asyncio
import json


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

# MongoDB connection
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Queue for broadcasting new confessions to SSE clients
confession_queues: List[asyncio.Queue] = []


# ====================================================================
# NEW: FORBIDDEN KEYWORDS LIST (Restored from stash)
# ====================================================================
FORBIDDEN_KEYWORDS = [
    "darpan",
    "d@rpan",
    "d a r p a n",
    "darpan-iet",
    "darpanporwal",
    "drpan",
    "drpn",
    "dapan",
    "darpin",
    "derpan",
    "drban",
    "darran",
    "darpn",
    "dorpan",
    "owner",
    "site owner",
]
# ====================================================================


# Define Models
class StatusCheck(BaseModel):
    model_config = ConfigDict(extra="ignore")  # Ignore MongoDB's _id field

    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class StatusCheckCreate(BaseModel):
    client_name: str


class Confession(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    text: str  # No max_length constraint on response model
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ConfessionCreate(BaseModel):
    text: str = Field(..., max_length=200, min_length=1)  # Limit to 200 characters


# Add your routes to the router instead of directly to app
@api_router.get("/")
async def root():
    return {"message": "Hello World"}


@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.model_dump()
    status_obj = StatusCheck(**status_dict)

    # Convert to dict and serialize datetime to ISO string for MongoDB
    doc = status_obj.model_dump()
    doc["timestamp"] = doc["timestamp"].isoformat()

    _ = await db.status_checks.insert_one(doc)
    return status_obj


@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    # Exclude MongoDB's _id field from the query results
    status_checks = await db.status_checks.find({}, {"_id": 0}).to_list(1000)

    # Convert ISO string timestamps back to datetime objects
    for check in status_checks:
        if isinstance(check["timestamp"], str):
            check["timestamp"] = datetime.fromisoformat(check["timestamp"])

    return status_checks


@api_router.post("/confessions", response_model=Confession)
async def create_confession(input: ConfessionCreate):

    # ====================================================================
    # RESTORED FILTER LOGIC (Uncommitted locally)
    # ====================================================================
    text_lower = input.text.lower()

    for word in FORBIDDEN_KEYWORDS:
        if word in text_lower:
            # Simple, minimal, and funny message
            raise HTTPException(
                status_code=400,
                detail="Submission Filtered. Your public message about Darpan was intercepted. We advise you to contact the owner directly. This system is smarter than you think.",
            )
    # ====================================================================

    confession_dict = input.model_dump()
    confession_obj = Confession(**confession_dict)

    # Convert to dict and serialize datetime to ISO string for MongoDB
    doc = confession_obj.model_dump()
    doc["timestamp"] = doc["timestamp"].isoformat()

    _ = await db.confessions.insert_one(doc)

    # Broadcast to all connected SSE clients
    confession_json = confession_obj.model_dump(mode="json")
    confession_json["timestamp"] = confession_obj.timestamp.isoformat()

    for queue in confession_queues:
        try:
            await queue.put(confession_json)
        except Exception as e:
            logger.error(f"Error broadcasting to client: {e}")

    logger.info(
        f"New confession created and broadcast to {len(confession_queues)} clients"
    )
    return confession_obj


@api_router.get("/confessions", response_model=List[Confession])
async def get_confessions():
    # Exclude MongoDB's _id field from the query results
    # Sort by timestamp descending (newest first)
    confessions = (
        await db.confessions.find({}, {"_id": 0}).sort("timestamp", -1).to_list(1000)
    )

    # Convert ISO string timestamps back to datetime objects
    for confession in confessions:
        if isinstance(confession["timestamp"], str):
            confession["timestamp"] = datetime.fromisoformat(confession["timestamp"])

    return confessions


@api_router.get("/confessions/stream")
async def confession_stream():
    """
    Server-Sent Events (SSE) endpoint for real-time confession updates.
    Clients connect to this endpoint and receive new confessions as they're posted.
    """

    async def event_generator():
        # Create a queue for this client
        queue = asyncio.Queue()
        confession_queues.append(queue)

        try:
            logger.info(
                f"New SSE client connected. Total clients: {len(confession_queues)}"
            )

            # Send initial connection message
            yield f"data: {json.dumps({'type': 'connected'})}\n\n"

            # Keep connection alive and send new confessions
            while True:
                # Wait for new confession or timeout for heartbeat
                try:
                    confession = await asyncio.wait_for(queue.get(), timeout=30.0)
                    yield f"data: {json.dumps({'type': 'new_confession', 'confession': confession})}\n\n"
                except asyncio.TimeoutError:
                    # Send heartbeat to keep connection alive
                    yield f": heartbeat\n\n"

        except asyncio.CancelledError:
            logger.info("SSE client disconnected")
        finally:
            # Remove this client's queue when disconnected
            if queue in confession_queues:
                confession_queues.remove(queue)
            logger.info(
                f"SSE client removed. Remaining clients: {len(confession_queues)}"
            )

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
