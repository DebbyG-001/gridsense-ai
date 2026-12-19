#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/backend"
[ -d .venv ] || python3 -m venv .venv
source .venv/bin/activate
pip install -q -r requirements.txt
[ -f .env ] || cp .env.example .env
echo "Backend on http://127.0.0.1:8000  (API docs: /docs)"
uvicorn app.main:app --reload --port 8000
