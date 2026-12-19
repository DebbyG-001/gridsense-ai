"""The simulated fleet and the background runner that feeds the pipeline.

The runner calls the same `process_reading` function that POST /api/sensors/ingest
(and, later, an AWS IoT Core -> Lambda path) uses, so swapping the data source
needs no backend changes.
"""
import asyncio
import logging
from datetime import datetime, timezone
from typing import Optional

from app.config import settings
from app.simulator.device import DeviceSimulator

log = logging.getLogger("gridsense.simulator")

# Illustrative, fictional demo fleet.
DEVICE_CATALOG = [
    # id,      name,                        location,               base load, phase
    ("TX-001", "Ikeja Industrial TX",       "Ikeja Industrial Estate", 0.62, 0.0),
    ("TX-002", "Lekki Phase 1 TX",          "Lekki Phase 1",           0.55, 0.8),
    ("TX-003", "Victoria Island TX",        "Victoria Island",         0.72, 1.6),
    ("TX-004", "Surulere Distribution TX",  "Surulere",                0.58, 2.4),
    ("TX-005", "Yaba Tech Hub TX",          "Yaba",                    0.66, 3.2),
    ("TX-006", "Apapa Port TX",             "Apapa Port",              0.78, 4.0),
    ("TX-007", "Ikorodu Industrial TX",     "Ikorodu Industrial Area", 0.60, 4.8),
    ("TX-008", "Agege Distribution TX",     "Agege",                   0.50, 5.6),
]


def build_fleet(seed: int = 7) -> dict[str, DeviceSimulator]:
    return {
        did: DeviceSimulator(did, loc, base, phase, seed + n)
        for n, (did, _name, loc, base, phase) in enumerate(DEVICE_CATALOG)
    }


class SimulatorService:
    def __init__(self) -> None:
        self.fleet = build_fleet()
        self.running = False
        self.interval = settings.sim_interval_seconds
        self.ticks = 0
        self.started_at: Optional[str] = None
        self._task: Optional[asyncio.Task] = None

    # ----------------------------------------------------------- one tick
    def tick_once(self) -> int:
        from app.schemas.sensor import SensorReadingIn
        from app.services.pipeline import process_reading

        now = datetime.now(timezone.utc)
        n = 0
        for dev in self.fleet.values():
            try:
                reading = SensorReadingIn(**dev.step(now))
                process_reading(reading)
                n += 1
            except Exception:  # keep the simulator alive no matter what
                log.exception("simulator tick failed for %s", dev.device_id)
        self.ticks += 1
        return n

    async def _loop(self) -> None:
        loop = asyncio.get_running_loop()
        while self.running:
            t0 = loop.time()
            await asyncio.to_thread(self.tick_once)
            await asyncio.sleep(max(0.05, self.interval - (loop.time() - t0)))

    # ------------------------------------------------------------ control
    def start(self, interval: Optional[float] = None) -> None:
        if interval:
            self.interval = interval
        if self.running:
            return
        self.running = True
        self.started_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
        self._task = asyncio.get_running_loop().create_task(self._loop())

    async def stop(self) -> None:
        self.running = False
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except (asyncio.CancelledError, Exception):
                pass
            self._task = None

    def inject(self, device_id: str, mode: str, anomaly_type: Optional[str] = None,
               duration: Optional[int] = None) -> dict:
        dev = self.fleet.get(device_id)
        if dev is None:
            raise KeyError(device_id)
        dev.set_mode(mode, anomaly_type, duration, datetime.now(timezone.utc))
        return dev.state()

    def status(self) -> dict:
        return {
            "running": self.running,
            "interval_seconds": self.interval,
            "ticks": self.ticks,
            "started_at": self.started_at,
            "data_source": "SIMULATED",
            "devices": [d.state() for d in self.fleet.values()],
        }


simulator = SimulatorService()
