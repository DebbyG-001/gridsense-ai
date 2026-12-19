# One image = API + dashboard.  Build from the repo root:  docker build -t gridsense .
FROM node:20-alpine AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim
WORKDIR /app
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/app ./app
COPY --from=web /web/dist ./static
ENV FRONTEND_DIST=/app/static SEED_ON_STARTUP=true AUTOSTART_SIMULATOR=true \
    GRIDSENSE_DB_PATH=/data/gridsense.db FRONTEND_ORIGIN=*
RUN mkdir -p /data
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
