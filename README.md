# GridSense AI

AI-assisted anomaly detection, risk scoring and maintenance recommendations for electrical
infrastructure (transformers), built for an AWS hackathon.

> **Demonstration system.** All sensor data is simulated. Risk thresholds are demonstration values,
> not certified electrical safety limits. Anomaly detection flags unusual readings; it does not
> guarantee or forecast equipment failure.

See **START_HERE.md** for the quick start and demo flow.

## Stack
- Frontend: React 18, Vite, Tailwind CSS 4, Recharts, Lucide
- Backend: Python, FastAPI, Pydantic, scikit-learn (Isolation Forest), NumPy, Pandas, SQLite
- AI assistant: Google Gemini API (REST) for explanations, grounded chat and report drafts - needs `GEMINI_API_KEY`
- AWS (optional): IoT Core -> Lambda -> backend, DynamoDB mirror, S3 (model + history), SNS (critical alerts)

## Manual setup
```bash
# backend
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                   # Windows: copy .env.example .env
uvicorn app.main:app --reload --port 8000

# frontend (new terminal)
cd frontend
npm install
npm run dev                                            # http://localhost:5173
```

## Tests
```bash
cd backend && pytest        # 21 tests: ML, risk engine, API, auth, alert flow, simulator
cd frontend && npm run build
```

## Project layout
```
backend/app/
  api/         REST routers (14 required endpoints + a few extras)
  schemas/     Pydantic request models
  simulator/   physical model, device simulator, fleet runner, HTTP + IoT publishers
  ml/          Isolation Forest + explanations, train script
  services/    pipeline (the ingestion path), risk engine, alerts, maintenance, thresholds, seed
  database/    SQLite repository (all SQL lives here)
  aws/         optional DynamoDB / SNS / S3 sync
frontend/src/  pages/ (Home, Login, Register + 8 dashboard pages) components/ charts/ services/ hooks/
infrastructure/  CloudFormation template + Lambda forwarder
docs/          architecture, API, AWS guide, demo script
```

## Security notes
No AWS credentials or secrets are stored in this repo (`.env`, keys and databases are git-ignored).
Dashboard APIs require a signed-in account (open registration, all users are administrators - demo only). Do not leave it exposed after the event.
