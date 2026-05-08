"""
Tests for gemini_service helpers.

We don't call the real Gemini API in tests — we exercise the parsing
and validation logic that wraps the SDK output.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import os

# Ensure the module imports cleanly even with no key set
os.environ.setdefault("GEMINI_API_KEY", "")

from services.gemini_service import _function_call_to_dict, _mock_response, EMIT_ITINERARY_TOOL


class _FakeFC:
    """Minimal stand-in for Gemini's proto FunctionCall.args object."""
    def __init__(self, data: dict):
        self._data = data

    def items(self):
        return self._data.items()


class _FakeFunctionCall:
    """Mimics Gemini's FunctionCall with an .args attribute."""
    def __init__(self, args: _FakeFC):
        self.args = args


def test_function_call_to_dict_handles_nested():
    inner = _FakeFC({
        "destination": "Goa",
        "days": [
            _FakeFC({"day_number": 1, "theme": "Beaches"}),
            _FakeFC({"day_number": 2, "theme": "Forts"}),
        ],
    })
    fc = _FakeFunctionCall(inner)
    result = _function_call_to_dict(fc)
    assert result["destination"] == "Goa"
    assert isinstance(result["days"], list)
    assert result["days"][0]["theme"] == "Beaches"
    assert result["days"][1]["day_number"] == 2


def test_mock_response_includes_user_text():
    out = _mock_response("Hello there")
    assert "Hello there" in out
    assert "Demo mode" in out


def test_emit_itinerary_tool_schema_is_well_formed():
    """The function declaration must have the shape Gemini expects."""
    decls = EMIT_ITINERARY_TOOL["function_declarations"]
    assert len(decls) == 1
    decl = decls[0]
    assert decl["name"] == "emit_itinerary"
    assert "parameters" in decl
    params = decl["parameters"]
    assert params["type"] == "object"
    assert "destination" in params["properties"]
    assert "days" in params["properties"]
    assert "destination" in params["required"]
    assert "days" in params["required"]
