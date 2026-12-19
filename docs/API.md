# API reference

Base URL `http://127.0.0.1:8000`. Interactive docs: `/docs`. Errors are JSON: `{"detail": "..."}` (404, 409, 422, 500).

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | service status, AWS mode |
| GET | `/api/dashboard/overview` | KPI counts, averages, 24 h energy trend, top-risk devices |
| GET | `/api/devices` | all devices with latest state, risk, health |
| GET | `/api/devices/{device_id}` | detail: history, risk factors, anomaly explanation, alerts, maintenance |
| GET | `/api/sensors/latest` | latest reading of every device |
| GET | `/api/sensors/history/{device_id}?limit=&minutes=` | time series |
| POST | `/api/sensors/ingest` | ingest one reading -> detection, risk, alert |
| POST | `/api/simulator/start` / `stop` | control built-in simulator (`GET /api/simulator/status`) |
| POST | `/api/simulator/inject-anomaly` | `{device_id, mode: normal\|warning\|fault, anomaly_type?, duration_seconds?}` |
| GET | `/api/anomalies?device_id=&hours=&limit=` | flagged readings, scatter data, model info |
| GET | `/api/alerts?status=open\|active\|acknowledged\|resolved&severity=` | alerts + summary |
| PATCH | `/api/alerts/{id}` | `{status: acknowledged\|resolved, note?}` |
| GET | `/api/maintenance` | recommendations by priority |
| PATCH | `/api/maintenance/{device_id}` | `{status: scheduled\|in_progress\|completed\|clear}` |
| GET | `/api/analytics?hours=` | totals, hourly series, per-device energy, risk distribution |
| GET/PUT | `/api/settings` | thresholds (+ `POST /api/settings/reset`) |
| POST | `/api/admin/reset` | wipe and regenerate simulated history |

| GET/POST | `/api/assistant/status`, `/chat`, `/explain-alert/{id}`, `/report/{device_id}` | Gemini AI features (need `GEMINI_API_KEY`) |
| POST | `/api/auth/register`, `/api/auth/login` · GET `/api/auth/me` | accounts (all other `/api` routes except health and ingest need `Authorization: Bearer <token>`) |

## Ingest example
```bash
curl -X POST http://127.0.0.1:8000/api/sensors/ingest -H "Content-Type: application/json" -d '{
  "device_id": "TX-001", "voltage": 340, "current": 255, "temperature": 112,
  "operating_status": "fault", "simulated": true
}'
```
Response includes `is_anomaly`, `anomaly_score`, `affected_sensors`, `reason`, `risk_score`, `risk_level`, `risk_factors`, `alert`.
Unknown `device_id`s are registered automatically. Real sensors must send `"simulated": false`.
