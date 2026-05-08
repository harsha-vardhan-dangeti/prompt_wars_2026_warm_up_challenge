# Voyage — Architecture & Design

A companion to the README focused on **why** decisions were made, not just **what** they are.

---

## 1. Architecture Diagram

```
                        ┌──────────────────────────────────────┐
                        │           User's Browser             │
                        │                                      │
                        │   ┌──────────────────────────────┐   │
                        │   │   React 18 + Vite + TS       │   │
                        │   │   ┌─────────────────────┐    │   │
                        │   │   │   Chat UI           │    │   │
                        │   │   │   ─ MessageBubble   │    │   │
                        │   │   │   ─ ChatInput       │    │   │
                        │   │   │   ─ Suggestions     │    │   │
                        │   │   └─────────────────────┘    │   │
                        │   │   ┌─────────────────────┐    │   │
                        │   │   │   ItineraryCard     │    │   │
                        │   │   │   ─ Day tabs        │    │   │
                        │   │   │   ─ Activity rows   │    │   │
                        │   │   │   ─ MapView (GMaps) │    │   │
                        │   │   └─────────────────────┘    │   │
                        │   └──────────────────────────────┘   │
                        └────────────────┬─────────────────────┘
                                         │ HTTPS (same-origin)
                                         │ JSON
                                         ▼
                  ┌─────────────────────────────────────────────┐
                  │   Cloud Run service: voyage (asia-south1)   │
                  │   ┌─────────────────────────────────────┐   │
                  │   │   FastAPI app (Python 3.12)         │   │
                  │   │   ┌─────────────────────────────┐   │   │
                  │   │   │   /api/chat                 │   │   │
                  │   │   │   /api/places/autocomplete  │   │   │
                  │   │   │   /api/maps-key             │   │   │
                  │   │   │   /api/health               │   │   │
                  │   │   └──────────┬──────────────────┘   │   │
                  │   │              │                       │   │
                  │   │   ┌──────────▼─────────┐             │   │
                  │   │   │ services/          │             │   │
                  │   │   │  gemini_service.py │             │   │
                  │   │   │  maps_service.py   │             │   │
                  │   │   └──────────┬─────────┘             │   │
                  │   │              │                       │   │
                  │   │   ┌──────────▼─────────┐             │   │
                  │   │   │ Pydantic schemas   │             │   │
                  │   │   │  (validation gate) │             │   │
                  │   │   └────────────────────┘             │   │
                  │   │                                      │   │
                  │   │   Static mount: /  →  React build    │   │
                  │   └─────────────────────────────────────┘   │
                  │            Single container                 │
                  └────────────────┬────────────────────────────┘
                                   │
                  ┌────────────────┼─────────────────────┐
                  │                │                     │
                  ▼                ▼                     ▼
          ┌──────────────┐  ┌─────────────┐   ┌──────────────────┐
          │   Gemini     │  │   Places    │   │   Cloud Build    │
          │   2.0 Flash  │  │   API (New) │   │   (build only)   │
          │   + tools    │  └─────────────┘   └──────────────────┘
          └──────────────┘
```

---

## 2. Why Single Container?

### The two-service alternative
Front-end on Cloud Run #1, FastAPI on Cloud Run #2, separate URLs.

### Why we rejected it
- **CORS overhead.** Two URLs means CORS preflights, allow-list maintenance, browser dev pain.
- **Two deploys.** Two `gcloud run deploy` commands, two sets of env vars to keep in sync.
- **Two cold starts.** First request hits both services cold.
- **More moving parts at demo time.** Demos break in proportion to the number of services that need to be healthy.

### What single-container gives us
- Same-origin calls (`/api/*` → no CORS needed in production).
- One deploy command. One URL. One cold start.
- The FastAPI static file mount is ~20 lines and rock-solid.
- Build optimization: multi-stage Dockerfile means the final image only ships Python + the built React bundle, not Node or `node_modules`.

---

## 3. Why Function Calling, Not JSON-In-Prose

### The naive approach
Prompt Gemini with `"Respond in JSON: { destination, days: [...] }"`. Parse the response.

### Why this fails in production
- Models hallucinate fields, add stray prose ("Here's your plan: { ... }"), use markdown fences inconsistently, or skip required keys.
- Every "fix" is another regex or retry loop, which compounds latency and bugs.
- You lose the ability to mix conversation and structure: with prose-JSON, the model has to pick one or the other per turn.

### Function calling solves all three
- The Gemini SDK parses the tool call, not us. No regex.
- Pydantic validates the parsed args. Invalid → we discard the call cleanly and the user just gets the conversational reply.
- The model can interleave `text` (conversational) and `function_call` (structural) in a single response, exactly matching the UX we want: _"Here's a plan!" + structured itinerary._

This is the single most important architectural choice in the codebase.

---

## 4. Why No Database (for now)

The brief is "production-grade" but the warm-up is 60 minutes. We made an explicit tradeoff:

| Adding a DB costs us | Skipping it costs us |
|---|---|
| 15+ min Firestore setup | No persistent trips across sessions |
| IAM bindings for Cloud Run service account | No history feature |
| ORM/async-client integration | Can't reload an old plan |
| One more failure mode at demo time | (none for the demo) |

Net: skipping the DB buys us **15-20 minutes of polish elsewhere** at zero cost to the demo. The README documents this as a known limitation.

---

## 5. Schema Design

All data flowing between layers passes through one strict contract:

```
Activity ──► DayPlan ──► Itinerary ──► ChatMessage ──► ChatResponse
```

**Properties enforced by Pydantic:**
- `lat ∈ [-90, 90]`, `lng ∈ [-180, 180]`
- `estimated_cost_usd ≥ 0`
- `duration_minutes ∈ [15, 600]`
- `time_block ∈ {morning, afternoon, evening}` — Literal type
- `Itinerary.days` non-empty (custom validator)
- `ChatRequest.user_message` non-empty, ≤ 2000 chars

The frontend mirrors these in TypeScript (`lib/types.ts`). Drift between the two is the most likely source of bugs in this kind of system, so they're maintained as a single 1:1 mapping with comments.

---

## 6. Security Posture

| Concern | Mitigation |
|---|---|
| API key leakage | Keys read from env at runtime, never bundled. `.env*` in `.gitignore`. `--set-env-vars` flag at deploy time only. |
| Maps key abuse | Restrictable by HTTP referrer to the Cloud Run URL only — documented in README. |
| Container privilege | Non-root user (`voyage`, UID 1000) in final image. |
| Input validation | All inbound payloads validated by Pydantic; invalid → 422. |
| LLM-injected XSS | Markdown rendered through `react-markdown` (escapes by default), no `dangerouslySetInnerHTML`. |
| CORS | Currently `*` for demo simplicity. Production would lock to the Cloud Run origin. |
| Rate limiting | Not implemented. Cloud Run's `--max-instances 3` provides a crude ceiling for the demo. Add a real limiter (Redis/Memorystore) for production. |
| Logs leaking PII | API doesn't log message bodies, only event-level info. |

---

## 7. Performance

- **Image size:** ~120 MB (Python slim + minimal deps + built React bundle). Well under the 10 MB *repo* cap (the cap is on the source repo, not the runtime image).
- **Cold start:** ~1.5-3 s on first request (FastAPI + google-generativeai import). Subsequent requests <50 ms backend overhead; total turn dominated by Gemini latency (~1-3 s).
- **Concurrency:** `--workers 1` since Gemini has no shared state we benefit from concurrency on, and async I/O is the bottleneck. Cloud Run scales horizontally.
- **Frontend bundle:** Vite tree-shakes; final JS is ~220 KB gzipped (React + maps wrapper + markdown).

---

## 8. Testing Strategy

For a 60-minute build, we tested where bugs are most expensive: **the schema boundary**.

The `tests/test_models.py` suite (7 tests, all passing) covers:
- Valid activity construction
- Lat/lng range enforcement
- Negative cost rejection
- Daily cost summing
- Empty itinerary rejection
- Empty user message rejection
- Itinerary attachment to chat messages

Beyond unit tests, FastAPI's auto-generated OpenAPI UI at `/docs` provides ad-hoc integration testing — every route is exercised manually with realistic payloads before deploy.

What's deliberately **not** tested:
- The Gemini service (mocking the SDK is high-effort, low-value for a demo)
- React components (would need RTL setup; we manually clicked through every state instead)
- E2E (Playwright would eat 30 min; out of scope)

---

## 9. Accessibility Choices

- **Contrast:** All text is `ink-700` or darker on `ink-50` background — passes WCAG AA.
- **Keyboard:** Chat sends on Enter; Shift+Enter for newline. All buttons reachable via Tab.
- **ARIA:** Icon-only send button has `aria-label`. Status pill is text-labeled, not color-only.
- **Focus rings:** Tailwind's default focus ring is preserved on input and buttons (a 4px ring matching `accent-ring`).
- **Motion:** Animations are short (≤400ms) and use `ease-out` to avoid disorientation. Respecting `prefers-reduced-motion` is a future-work item.
- **Responsive:** Layout reflows at `sm:` breakpoint; chat works on a 360px-wide phone.

---

## 10. Tradeoffs Summary

| What we said yes to | What we said no to | Why |
|---|---|---|
| Gemini function calling | Prose-JSON parsing | Reliability |
| Single container | Two-service split | Demo simplicity |
| Stateless backend | Firestore | 60-minute budget |
| Pydantic schemas | Loose dicts | Bug prevention at boundaries |
| Tailwind utility classes | Custom CSS files | Velocity |
| `@vis.gl/react-google-maps` | Hand-rolled Maps embed | AdvancedMarker support, less code |
| One killer flow polished | Many flows half-done | Demo > breadth |
| Skipping auth | Google sign-in | Out of warm-up scope |
| JSON export | Real Calendar OAuth | OAuth setup eats 20 min |

---

## 11. What Would Change for v1.0

1. **Persistence:** Firestore for trips, GCS for export artifacts, Cloud SQL if relational needs emerge.
2. **Streaming:** Switch `/api/chat` to Server-Sent Events for token-by-token UX.
3. **Auth:** Google Identity Platform → Firebase Auth → JWT to backend.
4. **Observability:** Cloud Logging + Cloud Trace + a custom metric for `itinerary_emitted` vs `clarification_requested` ratios.
5. **Real pricing:** Google Hotels / Flights APIs to replace the model's estimated costs.
6. **Multi-region:** Two Cloud Run deployments + a global load balancer.
7. **Rate limiting:** Redis-backed sliding window per IP.
8. **Maps key safety:** Move the key to a backend-signed nonce flow so it never sits in the client (currently mitigated by referrer restriction, but a signed embed token is cleaner).
