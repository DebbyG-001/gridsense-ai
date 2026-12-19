from fastapi import APIRouter, HTTPException

from app.database import repository as repo
from app.services import maintenance_service

router = APIRouter(prefix="/api/devices", tags=["devices"])


def _present(d: dict) -> dict:
    d = dict(d)
    d["data_source"] = "SIMULATED" if d.get("simulated") else "LIVE"
    return d


@router.get("")
def list_devices():
    items = [_present(d) for d in repo.list_devices()]
    return {"items": items, "count": len(items)}


@router.get("/{device_id}")
def device_detail(device_id: str):
    device_id = device_id.upper()
    d = repo.get_device(device_id)
    if d is None:
        raise HTTPException(404, f"Device '{device_id}' not found")
    recent = repo.recent_readings(device_id, 1)
    latest = recent[-1] if recent else None
    history = repo.history(device_id, 120)
    return {
        "device": _present(d),
        "latest_reading": latest,
        "risk_factors": latest["risk_factors"] if latest else [],
        "anomaly_explanation": {
            "is_anomaly": latest["is_anomaly"] if latest else False,
            "score": latest["anomaly_score"] if latest else 0,
            "affected_sensors": latest["affected_sensors"] if latest else [],
            "reason": latest["reason"] if latest else "",
        },
        "history": [
            {k: r[k] for k in ("ts", "voltage", "current", "temperature", "power_kw",
                               "is_anomaly", "risk_score")} for r in history
        ],
        "recent_anomalies": repo.list_anomalies(10, device_id),
        "alerts": repo.list_alerts(device_id=device_id, limit=10),
        "maintenance": maintenance_service.build(d),
    }
