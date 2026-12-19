import logging

from fastapi import APIRouter, HTTPException

from app.aws import sync
from app.config import settings as cfg
from app.database import repository as repo
from app.ml.anomaly import get_detector
from app.schemas.sensor import ThresholdUpdate
from app.services import gemini, seed, thresholds
from app.simulator.fleet import build_fleet, simulator

log = logging.getLogger("gridsense.settings")
router = APIRouter(prefix="/api", tags=["settings"])


def _payload() -> dict:
    return {
        "thresholds": thresholds.get_thresholds(),
        "defaults": thresholds.DEFAULT_THRESHOLDS,
        "labels": thresholds.THRESHOLD_LABELS,
        "disclaimer": thresholds.DISCLAIMER,
        "simulator": {"running": simulator.running, "interval_seconds": simulator.interval},
        "model": get_detector().info(),
        "aws": sync.status(),
        "gemini": gemini.status(),
        "environment": cfg.app_env,
        "authentication": "none (demo): every user acts as an administrator",
    }


@router.get("/settings")
def get_settings():
    return _payload()


@router.put("/settings")
def update_settings(body: ThresholdUpdate):
    try:
        thresholds.save_thresholds(body.thresholds)
    except ValueError as e:
        raise HTTPException(422, str(e))
    return _payload()


@router.post("/settings/reset")
def reset_settings():
    thresholds.reset_thresholds()
    return _payload()


@router.post("/admin/reset")
async def reset_demo():
    """Wipe all data and regenerate 24h of simulated history (clean slate for a demo)."""
    import asyncio

    was_running = simulator.running
    await simulator.stop()
    simulator.fleet = build_fleet()
    n = await asyncio.to_thread(seed.seed_history)
    if was_running:
        simulator.start()
    return {"status": "reset", "seeded_readings": n, "simulator_running": simulator.running}
