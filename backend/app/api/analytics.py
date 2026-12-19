from datetime import timedelta

from fastapi import APIRouter, Query

from app.database import repository as repo

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("")
def analytics(hours: int = Query(24, ge=1, le=720)):
    since = repo.iso(repo.utcnow() - timedelta(hours=hours))
    devices = repo.list_devices()
    by_device = repo.energy_by_device(since)
    loc = {d["device_id"]: d["location"] for d in devices}
    anomalies = {a["device_id"]: a["anomalies"] for a in repo.anomaly_counts_by_device(since)}
    for row in by_device:
        row["location"] = loc.get(row["device_id"])
        row["anomalies"] = anomalies.get(row["device_id"], 0)
    totals = repo.fleet_totals(since)
    dist = {"LOW": 0, "MEDIUM": 0, "HIGH": 0, "CRITICAL": 0}
    for d in devices:
        dist[d["risk_level"]] += 1
    alerts = repo.list_alerts(limit=1000)
    sev = {"critical": 0, "warning": 0}
    for a in alerts:
        if a["detected_at"] >= since:
            sev[a["severity"]] += 1
    return {
        "hours": hours,
        "totals": {
            "energy_kwh": round(totals["energy"], 1),
            "readings": totals["n"],
            "anomalies": int(totals["anomalies"]),
            "anomaly_rate_pct": round(100 * totals["anomalies"] / totals["n"], 2) if totals["n"] else 0,
            "alerts_critical": sev["critical"],
            "alerts_warning": sev["warning"],
        },
        "hourly": repo.hourly_trend(since),
        "by_device": by_device,
        "risk_distribution": [{"level": k, "devices": v} for k, v in dist.items()],
        "data_source": "SIMULATED" if all(d["simulated"] for d in devices) else "MIXED/LIVE",
    }
