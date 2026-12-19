from typing import Literal, Optional

from fastapi import APIRouter, HTTPException, Query

from app.aws import sync
from app.database import repository as repo
from app.schemas.sensor import AlertUpdate

router = APIRouter(prefix="/api/alerts", tags=["alerts"])


@router.get("")
def list_alerts(
    status: Optional[Literal["open", "active", "acknowledged", "resolved"]] = Query(
        None, description="'open' = active + acknowledged"),
    severity: Optional[Literal["critical", "warning"]] = None,
    device_id: Optional[str] = None,
    limit: int = Query(200, ge=1, le=1000),
):
    items = repo.list_alerts(status, severity, device_id.upper() if device_id else None, limit)
    return {"items": items, "count": len(items), "summary": repo.alert_counts()}


@router.patch("/{alert_id}")
def update_alert(alert_id: int, body: AlertUpdate):
    alert = repo.get_alert(alert_id)
    if alert is None:
        raise HTTPException(404, f"Alert {alert_id} not found")
    if alert["status"] == "resolved":
        raise HTTPException(409, "Alert is already resolved")
    if body.status == "acknowledged" and alert["status"] == "acknowledged":
        raise HTTPException(409, "Alert is already acknowledged")
    now = repo.iso(repo.utcnow())
    fields: dict = {"status": body.status}
    if body.status == "acknowledged":
        fields["acknowledged_at"] = now
    else:
        fields["resolved_at"] = now
        fields["acknowledged_at"] = alert["acknowledged_at"] or now
    if body.note:
        fields["note"] = body.note
    updated = repo.update_alert(alert_id, fields)
    sync.mirror_alert(updated)
    return updated
