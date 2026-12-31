# syntax=docker/dockerfile:1
ARG TARGET=api
FROM node:22-bookworm-slim AS deps
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund

FROM node:22-bookworm-slim AS web
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
ARG REACT_APP_SITE_URL
ARG REACT_APP_SCHOOL_NAME
ENV GENERATE_SOURCEMAP=false
RUN test -n "$REACT_APP_SITE_URL" && npm run build

FROM python:3.12-slim-bookworm AS api
RUN apt-get update && apt-get install -y --no-install-recommends libstdc++6 libgomp1 gosu ca-certificates \
    && rm -rf /var/lib/apt/lists/* && useradd --create-home guardian
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=5000 COOKIE_SECURE=true \
    GUARDIAN_DB=/var/data/guardian.sqlite PYTHON_BIN=/usr/local/bin/python \
    OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
COPY --from=deps /usr/local/bin/node /usr/local/bin/node
COPY ai-models/requirements.txt ai-models/
RUN pip install --no-cache-dir -r ai-models/requirements.txt
COPY ai-models/ ai-models/
RUN python ai-models/train_all_models.py --use-accumulated-data false
COPY --from=deps /app/backend/ backend/
COPY backend/src/ backend/src/
COPY Sovereign-Identity-Guardian-QA.pdf ./
COPY scripts/container-start.sh ./
EXPOSE 5000
ENTRYPOINT ["sh", "/app/container-start.sh"]

FROM api AS full
COPY --from=web /app/frontend/build/ frontend/build/

FROM ${TARGET} AS runtime
