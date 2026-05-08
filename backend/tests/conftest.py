"""
Shared test fixtures for Voyage backend tests.

Stubs out google.generativeai so test modules can import the services
package without requiring the SDK to be installed in the test env.
The real SDK is only needed at runtime when calling Gemini.
"""
import sys
import types

# Only stub if not already installed (real SDK takes precedence)
if "google.generativeai" not in sys.modules:
    fake_genai = types.ModuleType("google.generativeai")
    fake_genai.configure = lambda **kwargs: None
    fake_genai.GenerativeModel = lambda **kwargs: None
    if "google" not in sys.modules:
        sys.modules["google"] = types.ModuleType("google")
    sys.modules["google.generativeai"] = fake_genai
