#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${FRONTEND_URL:?Set FRONTEND_URL to the external HTTPS origin}"
export NODE_ENV=production COOKIE_SECURE=true HOST="${HOST:-0.0.0.0}"
npm ci --prefix backend --omit=dev
python3 -m venv .venv
.venv/bin/python -m pip install -r ai-models/requirements.txt
exec node backend/src/server.js
