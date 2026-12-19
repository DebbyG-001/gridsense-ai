import asyncio
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api import alerts, analytics, anomalies, assistant, auth as auth_api, dashboard, devices, health, maintenance
from app.api import sensors, settings as settings_api, simulator as simulator_api
from app.config import settings
from app.database import repository as repo
from app.ml.anomaly import get_detector
from app.services import seed
from app.services.auth import current_user
from app.simulator.fleet import simulator

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("gridsense")


@asynccontextmanager
async def lifespan(app: FastAPI):
    repo.init_db()
    await asyncio.to_thread(get_detector)  # load saved model or train a new one
    if settings.seed_on_startup and repo.count_readings() == 0:
        log.info("Empty database: generating 24h of simulated history...")
        n = await asyncio.to_thread(seed.seed_history)
        log.info("Seeded %d simulated readings", n)
    else:
        seed.register_fleet()
    if settings.autostart_simulator:
        simulator.start()
        log.info("Sensor simulator started (every %.1fs)", simulator.interval)
    yield
    await simulator.stop()


app = FastAPI(
    title="GridSense AI",
    description=(
        "Anomaly detection, risk scoring and maintenance recommendations for electrical "
        "equipment. DEMONSTRATION SYSTEM: sensor data is simulated and thresholds are not "
        "certified safety limits."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.frontend_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Public: health check, sign-in/registration, device ingestion (optional API key).
app.include_router(health.router)
app.include_router(auth_api.router)
app.include_router(sensors.ingest_router)
# Everything else needs a signed-in user.
for module in (dashboard, devices, sensors, simulator_api, anomalies, alerts,
               maintenance, analytics, settings_api, assistant):
    app.include_router(module.router, dependencies=[Depends(current_user)])


@app.exception_handler(Exception)
async def unhandled(request: Request, exc: Exception):
    log.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


# ---- Optional: serve the built dashboard from this same server (one URL to share) ----
# Docker image: /app/static. Local: <repo>/frontend/dist after `npm run build`.
_dist = Path(os.getenv("FRONTEND_DIST", Path(__file__).resolve().parents[2] / "frontend" / "dist"))
if (_dist / "index.html").exists():
    app.mount("/assets", StaticFiles(directory=_dist / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    async def spa(path: str):
        if path.startswith("api/"):
            return JSONResponse(status_code=404, content={"detail": "Not found"})
        f = (_dist / path).resolve()
        if path and f.is_file() and _dist.resolve() in f.parents:
            return FileResponse(f)
        return FileResponse(_dist / "index.html")  # client-side routes (/live, /alerts ...)
