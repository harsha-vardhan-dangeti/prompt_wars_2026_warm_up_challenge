"""
Google Maps service.

Thin wrapper around Places Autocomplete (New) API. We only use it to
power the destination input chip-suggest; lat/lng of activities comes
from Gemini directly (cheaper, faster, good enough for a demo).
"""
from __future__ import annotations

import logging
import os
from typing import Optional

import httpx

from models import PlaceSuggestion

logger = logging.getLogger(__name__)

MAPS_API_KEY = os.getenv("MAPS_API_KEY", "")
PLACES_AUTOCOMPLETE_URL = "https://places.googleapis.com/v1/places:autocomplete"


async def autocomplete(query: str) -> list[PlaceSuggestion]:
    """Return Place suggestions for a partial query. Empty list on failure."""
    if not MAPS_API_KEY or not query.strip():
        return []

    headers = {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": MAPS_API_KEY,
    }
    payload = {
        "input": query,
        "includedPrimaryTypes": ["locality", "country", "administrative_area_level_1"],
    }

    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            r = await client.post(PLACES_AUTOCOMPLETE_URL, json=payload, headers=headers)
            if r.status_code != 200:
                logger.warning(f"Places API non-200: {r.status_code} {r.text[:200]}")
                return []
            data = r.json()
    except httpx.HTTPError as e:
        logger.warning(f"Places API request failed: {e}")
        return []

    suggestions: list[PlaceSuggestion] = []
    for s in data.get("suggestions", [])[:5]:
        pred = s.get("placePrediction", {})
        text = pred.get("text", {}).get("text")
        pid = pred.get("placeId")
        if text and pid:
            suggestions.append(PlaceSuggestion(description=text, place_id=pid))
    return suggestions
