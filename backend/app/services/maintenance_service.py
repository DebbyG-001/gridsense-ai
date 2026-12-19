"""Predictive-maintenance RECOMMENDATIONS (not failure forecasts).

The platform recommends *when to have an authorised technician look at a
device* based on its current risk and recent abnormal readings. It does NOT
predict a failure date: that would need a validated forecasting model and real
failure history, which this demo does not have.
"""
from app.database import repository as repo

PRIORITY = {
    "CRITICAL": ("P1", "Immediate"),
    "HIGH": ("P2", "Within 24 hours"),
    "MEDIUM": ("P3", "Next scheduled visit"),
    "LOW": ("P4", "Routine"),
}
STATUS_LABEL = {
    "none": "No action required",
    "recommended": "Inspection recommended",
    "scheduled": "Inspection scheduled",
    "in_progress": "Inspection in progress",
}


def build(device: dict) -> dict:
    level = device["risk_level"]
    code, window = PRIORITY[level]
    recent = repo.recent_readings(device["device_id"], 30)
    flagged = [r for r in recent if r["is_anomaly"]]
    latest = recent[-1] if recent else None

    # Which sensors keep showing up in recent abnormal readings?
    counts: dict[str, int] = {}
    for r in flagged:
        for a in r["affected_sensors"]:
            counts[a["label"]] = counts.get(a["label"], 0) + 1
    repeated = [k for k, _ in sorted(counts.items(), key=lambda kv: -kv[1])][:3]

    if flagged:
        detected = flagged[-1]["reason"]
    elif latest and level != "LOW":
        top = [f["factor"] for f in latest["risk_factors"] if f["points"] > 0][:2]
        detected = "Elevated: " + ", ".join(top) if top else "Elevated risk indicators"
    else:
        detected = "No abnormal pattern in recent readings"

    if level == "LOW":
        recommendation = "No action required. Continue routine monitoring."
    else:
        what = f" Repeated abnormal {', '.join(r.lower() for r in repeated)} readings." if repeated else ""
        recommendation = (
            f"Recommend inspection by an authorised technician ({window.lower()}).{what} "
            "This is a risk-based recommendation, not a failure prediction."
        )

    override = device.get("maintenance_override")
    if override in ("scheduled", "in_progress"):
        status_key = override
    else:
        status_key = "none" if level == "LOW" else "recommended"

    return {
        "device_id": device["device_id"],
        "name": device.get("name"),
        "location": device["location"],
        "risk_score": device["risk_score"],
        "risk_level": level,
        "priority_code": code,
        "priority": f"{code} - {window}",
        "detected_anomaly": detected,
        "repeated_sensors": repeated,
        "anomalies_last_30": len(flagged),
        "recommendation": recommendation,
        "maintenance_status": STATUS_LABEL[status_key],
        "maintenance_status_key": status_key,
        "last_inspection": device.get("last_inspection"),
        "last_seen": device.get("last_seen"),
    }


def build_all() -> list[dict]:
    items = [build(d) for d in repo.list_devices()]
    items.sort(key=lambda m: -m["risk_score"])
    return items
