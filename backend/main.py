"""
Voyage — FastAPI entrypoint.

This file is deliberately small. Heavy logic lives in services/.
The app serves both the JSON API at /api/* and the built React
frontend as static files at /. One container, one Cloud Run service.
"""
from __future__ import annotations

import logging
import os
from pathlib import Path

from dotenv import load_dotenv
load_dotenv()  # Load .env before any service imports read env vars

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from models import (
    ChatRequest,
    ChatResponse,
    PlacesAutocompleteRequest,
    PlaceSuggestion,
)
from services.gemini_service import chat_turn
from services.maps_service import autocomplete

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("voyage")

app = FastAPI(
    title="Voyage API",
    description="Conversational travel planning powered by Gemini.",
    version="0.1.0",
)

# CORS — permissive for the demo since we serve same-origin in production.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# -------------------- API routes --------------------

@app.get("/api/health")
async def health() -> dict:
    return {
        "status": "ok",
        "gemini_configured": bool(os.getenv("GEMINI_API_KEY")),
        "maps_configured": bool(os.getenv("MAPS_API_KEY")),
    }


@app.post("/api/chat", response_model=ChatResponse)
async def chat(req: ChatRequest) -> ChatResponse:
    try:
        reply, itinerary = await chat_turn(req.messages, req.user_message)
    except Exception as e:
        logger.exception("chat_turn failed")
        raise HTTPException(status_code=500, detail="Planning service unavailable") from e

    suggestions = _suggest_followups(itinerary is not None)
    return ChatResponse(reply=reply, itinerary=itinerary, suggestions=suggestions)


@app.post("/api/places/autocomplete", response_model=list[PlaceSuggestion])
async def places_autocomplete(req: PlacesAutocompleteRequest) -> list[PlaceSuggestion]:
    return await autocomplete(req.query)


@app.get("/api/maps-key")
async def maps_key() -> dict:
    """
    Returns the Maps JS API key for the frontend.
    Restrict the key by HTTP referrer in production — Cloud Run URL only.
    """
    return {"key": os.getenv("MAPS_API_KEY", "")}


def _suggest_followups(has_itinerary: bool) -> list[str]:
    if has_itinerary:
        return [
            "Make day 2 more relaxed",
            "Swap a meal for street food",
            "Add a sunset spot",
        ]
    return [
        "4 days in Goa, beachy + chill, $500",
        "Weekend in Tokyo, foodie focused",
        "5 days in Lisbon, history + wine",
    ]


# -------------------- Static frontend --------------------
# Mount the built React app. In dev this dir may not exist — that's fine.

FRONTEND_DIR = Path(__file__).parent.parent / "frontend" / "dist"

if FRONTEND_DIR.exists():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIR / "assets"), name="assets")

    @app.get("/")
    async def index() -> FileResponse:
        return FileResponse(FRONTEND_DIR / "index.html")

    @app.get("/{full_path:path}")
    async def spa_fallback(full_path: str) -> FileResponse:
        # Anything not /api/* and not a static asset goes to the SPA.
        if full_path.startswith("api/"):
            return JSONResponse({"detail": "Not Found"}, status_code=404)
        target = FRONTEND_DIR / full_path
        if target.exists() and target.is_file():
            return FileResponse(target)
        return FileResponse(FRONTEND_DIR / "index.html")
else:
    @app.get("/")
    async def index_dev() -> dict:
        return {
            "message": "Voyage API running. Frontend not built yet.",
            "docs": "/docs",
            "health": "/api/health",
        }
