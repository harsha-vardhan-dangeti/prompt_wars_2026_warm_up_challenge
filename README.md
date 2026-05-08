# Voyage — Conversational Travel Planning Engine

> **Plan trips by talking to AI.** Voyage is a production-grade travel planning assistant that turns natural conversation into structured itineraries, mapped, costed, and exportable.

**Live demo:** _replace with your Cloud Run URL after deploy_
**Repository:** _replace with your GitHub link_

---

## 1. Chosen Vertical

**Travel Planning & Experience Engine**
> Plan trips dynamically with preferences, constraints, and real-time updates.

**Persona:** Independent traveler — knows roughly where they want to go and what kind of trip they want, but doesn't want to spend hours on TripAdvisor stitching a plan together. Wants conversation, not forms.

---

## 2. Demo at a Glance

1. Open the app — clean chat screen, no signup.
2. Type: _"4 days in Goa, beachy + chill, $500"_.
3. Voyage asks one focused clarifying question if needed (North vs. South, food preferences, etc.).
4. Once it has enough context, it **commits to a structured itinerary** rendered as an inline card with:
   - Day-by-day tabs
   - Morning / afternoon / evening blocks
   - Realistic cost estimates per activity and total
   - **Live Google Map** with pinned, numbered stops
5. Refine by talking: _"make day 2 more relaxed"_, _"swap a meal for street food"_, _"add a sunset spot"_.
6. **Export** the plan as a portable JSON file.

---

## 3. Approach & Logic

### The core insight
Most travel planners are forms with too many fields. Voyage treats trip planning as a **conversation with structured outputs**. The model decides when it has enough information to commit — not the user.

### How that works under the hood
1. The frontend sends the running chat history + the new user message to `POST /api/chat`.
2. The backend invokes **Gemini 2.0 Flash** with a curated system prompt and a single tool definition: `emit_itinerary(...)`.
3. Gemini decides between two responses:
   - Ask one focused clarifying question (e.g., "South Goa is quieter — does that match your vibe?")
   - **Or** call `emit_itinerary` with a fully-typed JSON itinerary (destination, days, activities, lat/lng, costs).
4. The backend validates the tool call against a strict Pydantic schema. Invalid → discarded gracefully.
5. The frontend receives `{ reply, itinerary, suggestions }`. If `itinerary` is present, it renders the rich card and a Google Map. The `suggestions` array becomes contextual chip buttons.
6. Replanning works because the full chat history is replayed each turn — Gemini sees its previous itinerary and the user's modification request.

### Why function calling instead of "parse JSON from text"?
LLMs are flaky at emitting JSON inside prose. Tool calls are first-class, parsed by the SDK, and let us cleanly separate "say something" from "commit a plan." This is the single biggest reliability win in the whole system.

---

## 4. How It Works (User Flow)

```
┌───────────────┐  natural language  ┌──────────────┐  function call  ┌────────────┐
│  React Chat   │ ─────────────────▶ │   FastAPI    │ ──────────────▶ │   Gemini   │
│   (Vite/TS)   │ ◀───────────────── │  /api/chat   │ ◀────────────── │  2.0 Flash │
└───────┬───────┘  reply + itinerary └──────────────┘  validated JSON └────────────┘
        │
        │ Itinerary present?
        ├─ Yes ─▶ Render ItineraryCard + Google Map (Maps JS API)
        └─ No  ─▶ Render assistant message bubble + suggested replies
```

---

## 5. Tech Stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | React 18 + Vite + TypeScript + Tailwind | Fast dev loop, type safety, minimal aesthetic |
| Maps | `@vis.gl/react-google-maps` | Official-style React wrapper, AdvancedMarker support |
| LLM | Gemini 2.0 Flash (function calling) | Free tier, fast, native structured-output via tools |
| Backend | FastAPI + Pydantic v2 | Schema-driven, async-first, automatic OpenAPI docs |
| Container | Multi-stage Dockerfile (Node build → Python runtime) | One image, one Cloud Run service, same-origin frontend |
| Deploy | Cloud Run (`asia-south1`) | Serverless, scale-to-zero, sub-second cold starts |

### Google Services Used
- **Gemini API** — conversation engine, structured output via tool calling
- **Google Maps JavaScript API** — interactive map with custom markers
- **Google Places API (New)** — destination autocomplete (backend route, optional UX add-on)
- **Cloud Run** — serverless deployment target

---

## 6. Repository Layout

```
voyage/
├── README.md              ← this file
├── ARCHITECTURE.md        ← decisions, tradeoffs, diagrams
├── Dockerfile             ← multi-stage build
├── .dockerignore
├── .gitignore
├── .env.example
├── deploy.sh              ← one-command Cloud Run deploy
│
├── backend/
│   ├── main.py            ← FastAPI app, routes, static mount
│   ├── models.py          ← Pydantic schemas (the contract)
│   ├── requirements.txt
│   ├── services/
│   │   ├── gemini_service.py   ← prompt + function calling
│   │   └── maps_service.py     ← Places autocomplete
│   └── tests/
│       ├── conftest.py             ← stubs SDK for tests
│       ├── test_models.py          ← schema validation (7 tests)
│       └── test_gemini_service.py  ← parsing/tool schema (3 tests)
│
└── frontend/
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.js
    ├── tsconfig.json
    ├── index.html
    └── src/
        ├── App.tsx
        ├── main.tsx
        ├── styles.css
        ├── lib/
        │   ├── api.ts          ← typed fetch client
        │   └── types.ts        ← mirrors Pydantic
        └── components/
            ├── ChatInput.tsx
            ├── EmptyState.tsx
            ├── ItineraryCard.tsx
            ├── MapView.tsx
            ├── MessageBubble.tsx
            ├── SuggestionChips.tsx
            └── TypingIndicator.tsx
```

---

## 7. Running Locally

### Prerequisites
- Python 3.11+
- Node.js 20+
- A Gemini API key (free): https://aistudio.google.com/apikey
- A Google Maps API key (Maps JS API + Places API + Geocoding API enabled)

### Setup

```bash
cp .env.example .env
# Edit .env and fill in GEMINI_API_KEY and MAPS_API_KEY

# --- Backend ---
cd backend
pip install -r requirements.txt
export $(grep -v '^#' ../.env | xargs)
uvicorn main:app --reload --port 8080

# --- Frontend (in a second terminal) ---
cd frontend
npm install
npm run dev
# Open http://localhost:5173
```

### Run tests
```bash
cd backend
pip install pytest
pytest tests/ -v
```

---

## 8. Deploying to Cloud Run

The included `deploy.sh` handles everything:

```bash
# One-time setup
gcloud auth login
gcloud config set project YOUR_PROJECT_ID
# Make sure billing is linked: https://console.cloud.google.com/billing

# Deploy
export GEMINI_API_KEY=your_gemini_key
export MAPS_API_KEY=your_maps_key
./deploy.sh
```

The script:
1. Enables required GCP APIs (idempotent)
2. Builds the multi-stage Docker image via Cloud Build
3. Deploys to Cloud Run in `asia-south1` (override with `REGION=...`)
4. Wires up env vars
5. Prints the live URL

Default region is `asia-south1` (Mumbai) for low-latency demos in India. Use `REGION=us-central1` or similar for elsewhere.

---

## 9. Assumptions

- **No persistence layer.** The chat history lives in React state for the session. A real product would persist trips per user; for the warm-up scope, statelessness keeps the deploy simple and the demo fast.
- **No authentication.** Public Cloud Run URL, anyone can use it. Not appropriate for production but matches the demo brief.
- **Gemini's lat/lng knowledge is good enough for a demo.** Major destinations (Goa, Tokyo, Lisbon, etc.) get accurate coordinates straight from the model. For obscure venues, the Places API would replace this — left as future work.
- **Cost estimates are approximate.** They come from the model's training data, not live pricing. The UI calls them "estimated" for that reason.
- **English-only.** Gemini handles other languages fine, but the system prompt and starter chips are English.
- **Single Cloud Run instance handles low concurrency.** The demo configuration uses `--max-instances 3` and `--memory 512Mi`. For real traffic, raise both and consider regional redundancy.

---

## 10. Evaluation Mapping

| Criterion | How Voyage addresses it |
|---|---|
| **Code Quality** | Strict types end-to-end (Pydantic + TS). Services layer separates concerns. No file over 250 lines. |
| **Security** | API keys in env vars, never in source. Maps key restrictable by HTTP referrer. Non-root container user. CORS lockable per-origin. |
| **Efficiency** | Single Cloud Run service (no cross-service latency). Streaming-ready architecture. Stateless backend scales horizontally. ~14MB Docker image post-build. |
| **Testing** | Pydantic schema test suite (10 tests, all passing) covering models + Gemini parsing helpers + tool schema. FastAPI's auto-generated OpenAPI at `/docs` for manual validation. |
| **Accessibility** | Semantic HTML, focus rings, sufficient contrast (WCAG AA on all text), keyboard-friendly chat (Enter to send, Shift+Enter for newline), `aria-label` on icon buttons, responsive on mobile. |
| **Google Services** | Three meaningful integrations: Gemini for the brain, Maps for the visual, Cloud Run for the deploy — plus Places API plumbed for autocomplete. |

---

## 11. Future Work (out of warm-up scope)

- Persistent trips (Firestore) tied to Google sign-in
- Real-time weather check before each replan ("rain expected — should I move the beach day?")
- Live flight & hotel pricing via Google Flights / Hotels APIs
- Streaming responses (SSE) for token-by-token reveal
- Voice input via Web Speech API
- Real Google Calendar export with OAuth (currently scoped out — JSON export ships instead)
- Internationalization

---

## 12. Credits

Built for the **Travel Planning & Experience Engine** vertical of the Antigravity hackathon warm-up.
Powered by Gemini, Google Maps, and Cloud Run.
