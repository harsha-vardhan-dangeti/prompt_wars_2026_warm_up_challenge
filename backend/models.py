"""
Pydantic schemas for Voyage.

These models are the contract between FastAPI, Gemini's function-calling
output, and the React frontend. Keep them strict — Gemini occasionally
hallucinates fields, and Pydantic validation catches it.
"""
from __future__ import annotations

from datetime import date
from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


TimeBlock = Literal["morning", "afternoon", "evening"]
Pace = Literal["packed", "balanced", "relaxed"]
Interest = Literal[
    "food", "adventure", "culture", "relaxation", "nightlife", "nature", "shopping", "history"
]


class Activity(BaseModel):
    """A single activity within a day."""
    time_block: TimeBlock
    title: str = Field(..., min_length=1, max_length=120)
    description: str = Field(..., max_length=400)
    location_name: str
    lat: Optional[float] = Field(None, ge=-90, le=90)
    lng: Optional[float] = Field(None, ge=-180, le=180)
    estimated_cost_usd: int = Field(0, ge=0)
    duration_minutes: int = Field(60, ge=15, le=600)
    category: str = "general"


class DayPlan(BaseModel):
    """One day of the itinerary."""
    day_number: int = Field(..., ge=1, le=30)
    date: Optional[date] = None
    theme: str
    activities: list[Activity]

    @property
    def daily_cost(self) -> int:
        return sum(a.estimated_cost_usd for a in self.activities)


class Itinerary(BaseModel):
    """Full trip itinerary emitted by the Gemini function call."""
    destination: str
    summary: str
    days: list[DayPlan]
    total_estimated_cost_usd: int = Field(0, ge=0)
    currency: str = "USD"

    @field_validator("days")
    @classmethod
    def days_not_empty(cls, v: list[DayPlan]) -> list[DayPlan]:
        if not v:
            raise ValueError("Itinerary must contain at least one day.")
        return v


class ChatMessage(BaseModel):
    """A single message in the chat history."""
    role: Literal["user", "assistant"]
    content: str
    itinerary: Optional[Itinerary] = None  # set when assistant emitted one


class ChatRequest(BaseModel):
    """Incoming chat request from the frontend."""
    messages: list[ChatMessage]
    user_message: str = Field(..., min_length=1, max_length=2000)


class ChatResponse(BaseModel):
    """What the backend returns after a chat turn."""
    reply: str
    itinerary: Optional[Itinerary] = None
    suggestions: list[str] = Field(default_factory=list)


class PlacesAutocompleteRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=100)


class PlaceSuggestion(BaseModel):
    description: str
    place_id: str
