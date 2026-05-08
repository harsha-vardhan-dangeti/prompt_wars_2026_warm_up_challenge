# Voyage — Quickstart

> If you have 5 minutes, read this. If you have 30, read [README.md](./README.md). If you're presenting, read [ARCHITECTURE.md](./ARCHITECTURE.md).

## 1. Get two API keys

| Key | Where | Time |
|---|---|---|
| `GEMINI_API_KEY` | https://aistudio.google.com/apikey | 2 min |
| `MAPS_API_KEY` | https://console.cloud.google.com/apis/credentials (enable Maps JS API + Places API New + Geocoding API first) | 5 min |

## 2. Run locally

```bash
cp .env.example .env
# fill in both keys

# Terminal 1 — backend
cd backend
pip install -r requirements.txt
export $(grep -v '^#' ../.env | xargs)
uvicorn main:app --reload --port 8080

# Terminal 2 — frontend
cd frontend
npm install
npm run dev
# open http://localhost:5173
```

## 3. Deploy to Cloud Run

```bash
gcloud auth login
gcloud config set project YOUR_PROJECT_ID    # billing must be enabled
export GEMINI_API_KEY=...
export MAPS_API_KEY=...
./deploy.sh
```

Script prints the live URL. Done.

## 4. Try it

- "4 days in Goa, beachy + chill, $500"
- "Weekend in Tokyo, foodie focused"
- After it commits a plan: "make day 2 more relaxed"
- Click **Export** to download the JSON itinerary

## Common gotchas

- **Empty map** → Maps API key restrictions don't include all 3 required APIs. Un-restrict or include Maps JS + Places + Geocoding.
- **403 on deploy** → Billing not linked to GCP project. Visit https://console.cloud.google.com/billing.
- **`asia-south1` not available** → `REGION=us-central1 ./deploy.sh`
- **"Demo mode" pill in header** → `GEMINI_API_KEY` not reaching the container. Re-run `./deploy.sh` with the env exported.
