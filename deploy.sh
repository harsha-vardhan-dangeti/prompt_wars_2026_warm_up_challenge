#!/usr/bin/env bash
# deploy.sh — one-command Cloud Run deploy for Voyage.
#
# Prerequisites:
#   1. gcloud CLI installed: https://cloud.google.com/sdk/docs/install
#   2. Authenticated:        gcloud auth login
#   3. Project set:          gcloud config set project YOUR_PROJECT_ID
#   4. Billing enabled on the project
#   5. GEMINI_API_KEY and MAPS_API_KEY in your shell or .env
#
# Usage:
#   ./deploy.sh
#   GEMINI_API_KEY=xxx MAPS_API_KEY=yyy ./deploy.sh
#   REGION=us-central1 ./deploy.sh
set -euo pipefail

SERVICE="${SERVICE:-voyage}"
REGION="${REGION:-asia-south1}"

# Source .env if present (for local convenience)
if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi

if [ -z "${GEMINI_API_KEY:-}" ]; then
  echo "❌ GEMINI_API_KEY not set. Get one at https://aistudio.google.com/apikey"
  exit 1
fi
if [ -z "${MAPS_API_KEY:-}" ]; then
  echo "⚠️  MAPS_API_KEY not set — map will not render."
fi

PROJECT_ID="$(gcloud config get-value project 2>/dev/null || echo '')"
if [ -z "$PROJECT_ID" ]; then
  echo "❌ No active gcloud project. Run: gcloud config set project YOUR_PROJECT_ID"
  exit 1
fi

echo "▶ Enabling required APIs (idempotent, ~30s on first run)..."
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  generativelanguage.googleapis.com \
  --project="$PROJECT_ID"

echo "▶ Deploying $SERVICE to $REGION..."
gcloud run deploy "$SERVICE" \
  --source . \
  --region "$REGION" \
  --project "$PROJECT_ID" \
  --allow-unauthenticated \
  --memory 512Mi \
  --cpu 1 \
  --max-instances 3 \
  --timeout 60 \
  --set-env-vars "GEMINI_API_KEY=${GEMINI_API_KEY},MAPS_API_KEY=${MAPS_API_KEY:-},GEMINI_MODEL=gemini-2.0-flash" \
  --quiet

URL="$(gcloud run services describe "$SERVICE" --region "$REGION" --project "$PROJECT_ID" --format='value(status.url)')"
echo ""
echo "✅ Deployed!"
echo "   URL:    $URL"
echo "   Health: $URL/api/health"
echo "   Docs:   $URL/docs"
