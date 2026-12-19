# START HERE - GridSense AI

Everything is built: backend, simulator, ML model, risk engine, dashboard, AWS integration, docs.
This page tells you where to find things and how to run it in about 5 minutes.

## 1. Run it (5 minutes)

You need **Python 3.10+** and **Node 18+** installed.

**Windows**: double-click (or run in a terminal) in this order
1. `start-backend.bat`   (first run installs packages, ~2 min; leave the window open)
2. `start-frontend.bat`  (second window)

**macOS / Linux**
```bash
./start-backend.sh      # terminal 1
./start-frontend.sh     # terminal 2
```
Then open **http://localhost:5173**. You land on the public **home page**; click **Get started** to create an account (registration is open), then you are taken to the dashboard. Backend API docs: http://127.0.0.1:8000/docs

On first start the backend trains the ML model (a few seconds) and generates 24 h of
*simulated* history. The live simulator starts automatically.

## 1b. Turn on the Gemini AI assistant (required for the AI features)

1. Create a free key at https://aistudio.google.com/apikey (sign in with a Google account).
2. Open `backend/.env` (created on first start; or copy `.env.example`) and set `GEMINI_API_KEY=your-key`.
3. Restart the backend. **AI Assistant** in the sidebar now works, plus **Explain with AI** on alerts and **Draft report (AI)** on Predictive Maintenance.
4. If you see a "model not found" error, set `GEMINI_MODEL=gemini-2.5-flash` (or the newest flash model listed in AI Studio) in `.env`.

Never paste the key into code or commit `.env`. On Render add it under Environment as `GEMINI_API_KEY`.
Gemini only *explains* results; anomaly detection and risk scoring are still done by the scikit-learn model and risk engine.

## 2. The 2-minute demo (what judges should see)

0. Home page -> **Create account** (any name/email, password 8+ characters) -> you are signed in.
1. **Overview** - 8 devices healthy, charts filled, readings updating every 2 s.
2. In **Demo controls** pick `TX-003`, type *Overheating*, click **Inject fault**.
3. Watch the TX-003 row: temperature climbs, anomaly flagged, risk score jumps LOW -> HIGH -> CRITICAL.
4. **Alert Centre** - a warning then a critical alert appeared. Click **Acknowledge**, then **Resolve**.
5. **Anomaly Detection** - red dots on the scatter plot, with the ML explanation ("Temperature 108 °C is 6σ above normal").
6. **Predictive Maintenance** - TX-003 is P1, "inspection by an authorised technician". Click **Schedule**.
7. Alert Centre -> **Explain with AI**; AI Assistant -> ask "Which devices need attention first, and why?"
8. Click **Clear** in Demo controls; the risk score decays back to LOW.

Before a live demo: **Settings -> Reset demo data** gives a clean slate.

## 3. Where things are

| I want to... | Open |
|---|---|
| Understand the system | `docs/ARCHITECTURE.md` |
| Present it (slides outline, demo script, judge Q&A) | `docs/DEMO_SCRIPT.md` |
| Put it online (Render, EC2 or a quick tunnel) | `docs/HOSTING.md` + `render.yaml` |
| Deploy AWS services (IoT, DynamoDB, SNS, S3) | `docs/AWS_DEPLOYMENT.md` |
| See every API endpoint | `docs/API.md` (or `/docs` when running) |
| Change the ML model | `backend/app/ml/anomaly.py` |
| Change risk scoring / thresholds | `backend/app/services/risk_engine.py`, `thresholds.py` |
| Change simulated behaviour | `backend/app/simulator/device.py` |
| Change a dashboard page | `frontend/src/pages/` |
| Run tests | `cd backend && pytest` |

## 4. Be honest in the pitch (the brief requires it)

- All sensor data is **simulated** and labelled so in the UI.
- Risk thresholds are **demonstration values, not certified safety limits**.
- Anomaly detection **flags unusual readings; it does not predict failures or give failure dates**.
- Accounts are real (hashed passwords, signed sessions, login rate-limiting) but **demo-grade**: registration is open and every account is an administrator. No email verification or HTTPS by default; use Amazon Cognito for production.
- AWS is **optional and mirrored**: the app runs fully offline; with `AWS_ENABLED=true` it also
  writes to DynamoDB, publishes critical alerts to SNS and stores the model in S3.
  I could not deploy to a real AWS account from here, so the AWS path is **untested against live AWS**
  (the CloudFormation template passes `cfn-lint`). Do a dry run before the event.

## 5. Team split suggestion (24 h)

- **Person 1 (AWS):** `docs/AWS_DEPLOYMENT.md` - get the data services and IoT rule up early.
- **Person 2 (ML/backend):** tune the model/thresholds, add tests, own the story of explainability.
- **Person 3 (frontend):** polish visuals, check on a phone-width screen, screenshots for slides.
- **Person 4 (presentation):** `docs/DEMO_SCRIPT.md`, rehearse the demo twice.
