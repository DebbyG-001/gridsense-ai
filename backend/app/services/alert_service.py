"""Turns risk results into alerts, with de-duplication.

Rules (demonstration values):
  risk level CRITICAL      -> critical alert
  risk level HIGH / MEDIUM -> warning alert
An alert is only raised if the device has no unresolved alert of the same or
higher severity, so the dashboard is not flooded. Administrators acknowledge
or resolve alerts in the Alert Centre.
"""
from typing import Optional

from app.aws import sync
from app.database import repository as repo

ACTIONS = {
    "critical": (
        "Escalate to the control room and arrange an urgent inspection by an authorised "
        "technician. Follow your utility's safety procedures."
    ),
    "warning": (
        "Schedule an inspection by an authorised technician and keep monitoring this device."
    ),
}


def evaluate(device_id: str, ts: str, risk: dict, detection: dict, simulated: bool,
             notify: bool = True) -> Optional[dict]:
    level = risk["risk_level"]
    if level == "CRITICAL":
        severity = "critical"
    elif level in ("HIGH", "MEDIUM"):
        severity = "warning"
    else:
        return None

    blockers = ["critical"] if severity == "critical" else ["warning", "critical"]
    if repo.open_alert_exists(device_id, blockers):
        return None

    top = [f for f in risk["factors"] if f["points"] > 0][:3]
    drivers = "; ".join(f"{f['factor']} ({f['detail']})" for f in top) or "multiple factors"
    message = f"{detection['reason']} Main risk drivers: {drivers}."
    alert = repo.insert_alert({
        "device_id": device_id,
        "severity": severity,
        "title": f"{severity.capitalize()}: {level} risk on {device_id}",
        "message": message,
        "recommended_action": ACTIONS[severity],
        "risk_score": risk["risk_score"],
        "detected_at": ts,
        "simulated": simulated,
    })
    if notify:
        sync.mirror_alert(alert)
        if severity == "critical":
            sync.publish_alert(alert)
    return alert
