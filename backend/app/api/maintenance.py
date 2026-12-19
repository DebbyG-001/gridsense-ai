from fastapi import APIRouter, HTTPException

from app.database import repository as repo
from app.schemas.sensor import MaintenanceUpdate
from app.services import maintenance_service

router = APIRouter(prefix="/api/maintenance", tags=["maintenance"])

NOTE = (
    "Recommendations are risk-based and meant for authorised technicians to review. "
    "They are not failure predictions and carry no failure date."
)


@router.get("")
def list_maintenance():
    items = maintenance_service.build_all()
    return {"items": items, "count": len(items), "note": NOTE}


@router.patch("/{device_id}")
def update_status(device_id: str, body: MaintenanceUpdate):
    device_id = device_id.upper()
    d = repo.get_device(device_id)
    if d is None:
        raise HTTPException(404, f"Device '{device_id}' not found")
    if body.status == "completed":
        repo.update_device(device_id, {"maintenance_override": None,
                                       "last_inspection": repo.iso(repo.utcnow())})
    elif body.status == "clear":
        repo.update_device(device_id, {"maintenance_override": None})
    else:
        repo.update_device(device_id, {"maintenance_override": body.status})
    return maintenance_service.build(repo.get_device(device_id))
