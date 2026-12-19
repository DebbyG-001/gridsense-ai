from datetime import timedelta
from typing import Optional

from fastapi import APIRouter, Query

from app.database import repository as repo
from app.ml.anomaly import get_detector

router = APIRouter(prefix="/api/anomalies", tags=["anomalies"])


@router.get("")
def list_anomalies(
    limit: int = Query(100, ge=1, le=1000),
    device_id: Optional[str] = None,
    hours: int = Query(24, ge=1, le=720),
):
    since = repo.iso(repo.utcnow() - timedelta(hours=hours))
    items = repo.list_anomalies(limit, device_id.upper() if device_id else None, since)
    keep = ("id", "device_id", "ts", "voltage", "current", "temperature", "power_kw",
            "anomaly_score", "affected_sensors", "reason", "risk_score", "risk_level", "simulated")
    return {
        "items": [{k: r[k] for k in keep} for r in items],
        "count": len(items),
        "by_device": repo.anomaly_counts_by_device(since),
        "scatter": [
            {"device_id": r["device_id"], "temperature": r["temperature"], "current": r["current"],
             "voltage": r["voltage"], "is_anomaly": r["is_anomaly"], "score": r["anomaly_score"]}
            for r in repo.scatter_sample(600)
        ],
        "model": get_detector().info(),
    }
