# ---------- Stage 1: Build the React frontend ----------
FROM node:20-alpine AS frontend-build
WORKDIR /app/frontend

# Install deps (cached when package.json unchanged)
COPY frontend/package.json frontend/package-lock.json* ./
RUN npm install --no-audit --no-fund --loglevel=error

# Build
COPY frontend/ ./
RUN npm run build

# ---------- Stage 2: Python runtime ----------
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PORT=8080

WORKDIR /app

# System deps kept minimal
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Backend deps first (better layer caching)
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install -r backend/requirements.txt

# Backend source
COPY backend/ ./backend/

# Pull in built frontend from stage 1
COPY --from=frontend-build /app/frontend/dist ./frontend/dist

# Drop privileges
RUN useradd -m -u 1000 voyage && chown -R voyage:voyage /app
USER voyage

EXPOSE 8080

# Cloud Run uses $PORT — bind to it. Single worker is fine for demo and works
# best with Gemini's per-instance state.
CMD ["sh", "-c", "cd backend && exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8080} --workers 1"]
