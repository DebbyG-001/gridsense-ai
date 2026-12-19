from datetime import timedelta
from statistics import mean

from fastapi import APIRouter

from app.aws import sync
from app.database import repository as repo
from app.simulator.fleet import simulator

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


def data_source(devices: list[dict]) -> str:
    flags = {bool(d["simulated"]) for d in devices if d["last_seen"]}
    if not flags:
        return "NO DATA"
    if flags == {True}:
        return "SIMULATED"
    if flags == {False}:
        return "LIVE"
    return "MIXED"


@router.get("/overview")
def overview():
    devices = repo.list_devices()
    seen = [d for d in devices if d["last_seen"]]
    healthy = sum(1 for d in devices if d["risk_level"] == "LOW")
    attention = sum(1 for d in devices if d["risk_level"] in ("MEDIUM", "HIGH"))
    critical = sum(1 for d in devices if d["risk_level"] == "CRITICAL")
    alerts = repo.alert_counts()
    since = repo.iso(repo.utcnow() - timedelta(hours=24))
    totals = repo.fleet_totals(since)

    def avg(key):
        vals = [d[key] for d in seen if d[key] is not None]
        return round(mean(vals), 1) if vals else None

    return {
        "data_source": data_source(devices),
        "total_devices": len(devices),
        "healthy_devices": healthy,
        "attention_devices": attention,
        "critical_devices": critical,
        "active_critical_alerts": alerts["critical_active"],
        "active_warning_alerts": alerts["warning_active"],
        "avg_voltage": avg("voltage"),
        "avg_current": avg("current"),
        "avg_temperature": avg("temperature"),
        "current_power_kw": round(sum(d["power_kw"] or 0 for d in seen), 1),
        "energy_kwh_24h": round(totals["energy"], 1),
        "anomalies_24h": int(totals["anomalies"]),
        "trend_24h": repo.hourly_trend(since),
        "top_risk_devices": [
            {k: d[k] for k in ("device_id", "location", "risk_score", "risk_level", "health_status", "temperature")}
            for d in sorted(devices, key=lambda x: -x["risk_score"])[:5]
        ],
        "simulator": {"running": simulator.running, "interval_seconds": simulator.interval},
        "aws": sync.status(),
        "updated_at": repo.iso(repo.utcnow()),
    }
