from fastapi import APIRouter, HTTPException

from app.schemas.sensor import InjectAnomaly, SimulatorStart
from app.simulator.fleet import simulator

router = APIRouter(prefix="/api/simulator", tags=["simulator"])


@router.get("/status")
def status():
    return simulator.status()


@router.post("/start")
async def start(body: SimulatorStart | None = None):
    simulator.start(body.interval_seconds if body else None)
    return simulator.status()


@router.post("/stop")
async def stop():
    await simulator.stop()
    return simulator.status()


@router.post("/inject-anomaly")
def inject(body: InjectAnomaly):
    device_id = body.device_id.upper()
    try:
        state = simulator.inject(device_id, body.mode, body.anomaly_type, body.duration_seconds)
    except KeyError:
        raise HTTPException(404, f"Simulated device '{device_id}' not found")
    note = None if simulator.running else "Simulator is stopped - start it to see the effect."
    return {"device": state, "simulator_running": simulator.running, "note": note,
            "data_source": "SIMULATED"}
