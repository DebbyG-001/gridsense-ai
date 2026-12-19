from fastapi import APIRouter

from app.aws import sync
from app.config import settings
from app.database import repository as repo

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
def health():
    return {
        "status": "ok",
        "service": "GridSense AI backend",
        "environment": settings.app_env,
        "data_source": "SIMULATED",
        "readings_stored": repo.count_readings(),
        "aws": sync.status(),
        "time": repo.iso(repo.utcnow()),
    }
