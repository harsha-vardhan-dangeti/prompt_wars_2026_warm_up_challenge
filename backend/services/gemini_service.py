"""
Gemini service.

Handles conversational turns and structured itinerary emission via
function calling. The model decides on its own when it has enough
context to commit to a plan and calls `emit_itinerary`.
"""
from __future__ import annotations

import json
import logging
import os
from typing import Optional

import google.api_core.exceptions
import google.generativeai as genai
from pydantic import ValidationError

from models import ChatMessage, Itinerary

logger = logging.getLogger(__name__)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
MODEL_NAME = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")

if GEMINI_API_KEY:
    genai.configure(api_key=GEMINI_API_KEY)
    # Validate key at startup so a bad key surfaces immediately in logs.
    try:
        genai.GenerativeModel(MODEL_NAME).count_tokens("ping")
        logger.info("Gemini API key validated successfully.")
    except google.api_core.exceptions.InvalidArgument as e:
        logger.error(
            "GEMINI_API_KEY is invalid — get a fresh key at https://aistudio.google.com/apikey. "
            f"Details: {e}"
        )
    except Exception as e:
        logger.warning(f"Gemini startup probe failed (non-auth): {e}")
else:
    logger.warning("GEMINI_API_KEY not set — using mock responses.")


SYSTEM_PROMPT = """You are Voyage, a warm, knowledgeable travel companion who plans trips through natural conversation.

Your style:
- Conversational, never robotic. Ask one focused question at a time.
- Surface tradeoffs gently ("North Goa is livelier; South is quieter — which fits your mood?").
- Reference real places, neighborhoods, dishes, and experiences. Avoid generic suggestions.
- Respect budget and constraints religiously. If a user says "$500 for 4 days", every recommendation must fit.

Your workflow:
1. If the user gives a vague request, ask ONE clarifying question (destination, dates, vibe, budget — pick the most important missing piece).
2. Once you have: destination + duration + at least one preference signal, you may commit to an itinerary.
3. To commit, call the `emit_itinerary` function with structured JSON. Don't describe the itinerary in prose — let the structured data speak.
4. After emitting, give a short conversational follow-up like "Want me to swap anything?" — DO NOT repeat the itinerary in prose.
5. If the user asks to modify ("make day 2 chiller", "swap lunch"), call `emit_itinerary` again with the updated plan.

Important rules:
- Always include realistic lat/lng for activities (use your knowledge of the destination).
- Cost estimates in USD, conservative but realistic.
- 3-5 activities per day across morning/afternoon/evening.
- Match pace to user energy: jet-lag = relaxed, "make the most of it" = packed.
"""


# Tool definition for Gemini function calling
EMIT_ITINERARY_TOOL = {
    "function_declarations": [
        {
            "name": "emit_itinerary",
            "description": "Emit a complete structured itinerary when the user has provided enough information to plan their trip. Use this instead of describing the itinerary in prose.",
            "parameters": {
                "type": "object",
                "properties": {
                    "destination": {"type": "string", "description": "Primary destination, e.g. 'Goa, India'"},
                    "summary": {"type": "string", "description": "1-2 sentence trip summary."},
                    "total_estimated_cost_usd": {"type": "integer"},
                    "days": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "day_number": {"type": "integer"},
                                "theme": {"type": "string", "description": "Short day theme, e.g. 'Beaches & Sunset'"},
                                "activities": {
                                    "type": "array",
                                    "items": {
                                        "type": "object",
                                        "properties": {
                                            "time_block": {"type": "string", "enum": ["morning", "afternoon", "evening"]},
                                            "title": {"type": "string"},
                                            "description": {"type": "string"},
                                            "location_name": {"type": "string"},
                                            "lat": {"type": "number"},
                                            "lng": {"type": "number"},
                                            "estimated_cost_usd": {"type": "integer"},
                                            "duration_minutes": {"type": "integer"},
                                            "category": {"type": "string"},
                                        },
                                        "required": ["time_block", "title", "description", "location_name", "lat", "lng"],
                                    },
                                },
                            },
                            "required": ["day_number", "theme", "activities"],
                        },
                    },
                },
                "required": ["destination", "summary", "days"],
            },
        }
    ]
}


def _build_history(messages: list[ChatMessage]) -> list[dict]:
    """Convert internal chat history into Gemini's content format."""
    history = []
    for msg in messages:
        role = "user" if msg.role == "user" else "model"
        history.append({"role": role, "parts": [{"text": msg.content}]})
    return history


async def chat_turn(
    messages: list[ChatMessage], user_message: str
) -> tuple[str, Optional[Itinerary]]:
    """
    Run one conversational turn.

    Returns (reply_text, optional_itinerary).
    The itinerary is non-None when the model decided to commit a plan.
    """
    if not GEMINI_API_KEY:
        return _mock_response(user_message), None

    try:
        model = genai.GenerativeModel(
            model_name=MODEL_NAME,
            system_instruction=SYSTEM_PROMPT,
            tools=[EMIT_ITINERARY_TOOL],
        )

        chat = model.start_chat(history=_build_history(messages))
        response = chat.send_message(user_message)

        reply_text = ""
        itinerary: Optional[Itinerary] = None

        # Walk through response parts — text and function calls can interleave
        for part in response.parts:
            if hasattr(part, "text") and part.text:
                reply_text += part.text
            if hasattr(part, "function_call") and part.function_call:
                fc = part.function_call
                if fc.name == "emit_itinerary":
                    raw = _function_call_to_dict(fc)
                    try:
                        itinerary = Itinerary(**raw)
                    except ValidationError as e:
                        logger.error(f"Itinerary validation failed: {e}")
                        # Fall back gracefully — model will get text-only reply
                        itinerary = None

        # If model only returned a function call with no narrative, add a short ack
        if itinerary and not reply_text.strip():
            reply_text = "Here's a plan I put together — take a look! Want me to tweak anything?"

        if not reply_text.strip():
            reply_text = "Tell me a bit more about what you're looking for!"

        return reply_text, itinerary

    except google.api_core.exceptions.InvalidArgument as e:
        logger.error(f"Gemini API key invalid: {e}")
        return (
            "The planning service is misconfigured (invalid API key). "
            "Please contact the site owner.",
            None,
        )
    except Exception as e:
        logger.exception(f"Gemini call failed: {e}")
        return (
            "I hit a snag reaching my planning brain. Could you try that again?",
            None,
        )


def _function_call_to_dict(fc) -> dict:
    """Gemini SDK returns proto Map objects — recursively convert to dict."""
    def convert(v):
        if hasattr(v, "items"):
            return {k: convert(val) for k, val in v.items()}
        if isinstance(v, list) or (hasattr(v, "__iter__") and not isinstance(v, str)):
            try:
                return [convert(x) for x in v]
            except TypeError:
                return v
        return v

    return convert(fc.args)


def _mock_response(user_message: str) -> str:
    """Used only when GEMINI_API_KEY is missing — keeps local dev unblocked."""
    return (
        "👋 (Demo mode — set GEMINI_API_KEY to enable real planning.) "
        f"You said: '{user_message}'. Where are you thinking of traveling, and "
        "what kind of trip — relaxed beaches, packed sightseeing, food-focused?"
    )
