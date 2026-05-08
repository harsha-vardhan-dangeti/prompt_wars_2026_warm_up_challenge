"""Tests for Voyage Pydantic schemas. Run with: pytest backend/tests"""
from __future__ import annotations

import sys
from pathlib import Path

# Allow tests to import from backend/ without packaging
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pytest
from pydantic import ValidationError

from models import Activity, DayPlan, Itinerary, ChatMessage, ChatRequest


def _sample_activity(**overrides) -> Activity:
    base = dict(
        time_block="morning",
        title="Visit Fontainhas",
        description="Wander pastel-coloured Latin Quarter lanes.",
        location_name="Fontainhas, Panjim",
        lat=15.4989,
        lng=73.8278,
        estimated_cost_usd=0,
        duration_minutes=120,
        category="culture",
    )
    base.update(overrides)
    return Activity(**base)


def test_activity_valid():
    a = _sample_activity()
    assert a.title.startswith("Visit")
    assert a.duration_minutes == 120


def test_activity_rejects_invalid_lat():
    with pytest.raises(ValidationError):
        _sample_activity(lat=999.0)


def test_activity_rejects_negative_cost():
    with pytest.raises(ValidationError):
        _sample_activity(estimated_cost_usd=-50)


def test_dayplan_daily_cost_sums_activities():
    a1 = _sample_activity(estimated_cost_usd=10)
    a2 = _sample_activity(time_block="afternoon", estimated_cost_usd=25)
    day = DayPlan(day_number=1, theme="Old City", activities=[a1, a2])
    assert day.daily_cost == 35


def test_itinerary_requires_at_least_one_day():
    with pytest.raises(ValidationError):
        Itinerary(destination="Goa", summary="...", days=[])


def test_chat_request_rejects_empty_message():
    with pytest.raises(ValidationError):
        ChatRequest(messages=[], user_message="")


def test_chat_message_can_carry_itinerary():
    a = _sample_activity()
    day = DayPlan(day_number=1, theme="x", activities=[a])
    it = Itinerary(destination="Goa", summary="A trip.", days=[day])
    msg = ChatMessage(role="assistant", content="here you go", itinerary=it)
    assert msg.itinerary is not None
    assert msg.itinerary.days[0].activities[0].title.startswith("Visit")
