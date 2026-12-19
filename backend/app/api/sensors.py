from datetime import timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from app.database import repository as repo
from app.schemas.sensor import SensorReadingIn
from app.services.auth import require_ingest_key
from app.services.pipeline import process_reading

router = APIRouter(prefix="/api/sensors", tags=["sensors"])
ingest_router = APIRouter(prefix="/api/sensors", tags=["sensors"])

LATEST_FIELDS = (
    "device_id", "name", "location", "voltage", "current", "temperature", "power_kw",
    "operating_status", "risk_score", "risk_level", "health_status", "is_anomaly",
    "anomaly_score", "simulated", "last_seen",
)


@router.get("/latest")
def latest_readings():
    """Latest reading of every device (this is what the live tables/cards show)."""
    items = [{k: d[k] for k in LATEST_FIELDS} for d in repo.list_devices()]
    for it in items:
        it["data_source"] = "SIMULATED" if it["simulated"] else "LIVE"
    return {"items": items, "count": len(items)}


@router.get("/history/{device_id}")
def sensor_history(
    device_id: str,
    limit: int = Query(120, ge=1, le=3000),
    minutes: Optional[int] = Query(None, ge=1, le=10080, description="Only the last N minutes"),
):
    device_id = device_id.upper()
    if repo.get_device(device_id) is None:
        raise HTTPException(404, f"Device '{device_id}' not found")
    since = None
    if minutes:
        since = repo.iso(repo.utcnow() - timedelta(minutes=minutes))
    rows = repo.history(device_id, limit, since)
    keep = ("ts", "voltage", "current", "temperature", "power_kw", "energy_kwh", "is_anomaly",
            "anomaly_score", "risk_score", "risk_level", "simulated")
    return {"device_id": device_id, "count": len(rows),
            "items": [{k: r[k] for k in keep} for r in rows]}


@ingest_router.post("/ingest", status_code=201, dependencies=[Depends(require_ingest_key)])
def ingest(reading: SensorReadingIn):
    """Validate -> ML anomaly detection -> risk score -> store -> alert.

    The built-in simulator, the standalone simulator script and the AWS
    IoT Core Lambda all end up here (or call the same pipeline function).
    """
    try:
        return process_reading(reading)
    except ValueError as e:
        raise HTTPException(422, str(e))
