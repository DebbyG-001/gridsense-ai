"""Generate 24h of SIMULATED history so charts and analytics have data on first start.

Includes three short historical incidents so the Anomaly / Alert / Analytics
pages are not empty. Historical alerts are marked resolved; the live demo
starts clean with no active alerts.
"""
from datetime import timedelta

import pandas as pd

from app.database import repository as repo
from app.ml.anomaly import get_detector
from app.schemas.sensor import SensorReadingIn
from app.services.pipeline import process_reading
from app.services.thresholds import get_thresholds
from app.simulator.fleet import DEVICE_CATALOG, build_fleet

STEP_MINUTES = 10


def register_fleet() -> None:
    for did, name, loc, _b, _p in DEVICE_CATALOG:
        repo.ensure_device(did, loc, name)


def seed_history(hours: int = 24) -> int:
    repo.clear_all(keep_settings=True)
    register_fleet()
    fleet = build_fleet(seed=123)
    steps = int(hours * 60 / STEP_MINUTES)
    end = repo.utcnow().replace(microsecond=0) - timedelta(minutes=STEP_MINUTES)
    start = end - timedelta(minutes=STEP_MINUTES * (steps - 1))

    # (device, first step, length in steps, mode, type)
    episodes = [
        ("TX-004", int(steps * 0.40), 6, "warning", "overheating"),
        ("TX-007", int(steps * 0.64), 5, "fault", "voltage_sag"),
        ("TX-002", int(steps * 0.82), 5, "warning", "overload"),
    ]
    rows = []
    for k in range(steps):
        ts = start + timedelta(minutes=STEP_MINUTES * k)
        for did, first, length, mode, kind in episodes:
            if k == first:
                fleet[did].set_mode(mode, kind)
            elif k == first + length:
                fleet[did].set_mode("normal")
        for dev in fleet.values():
            rows.append(dev.step(ts, settle=True))

    detections = get_detector().detect_batch(pd.DataFrame(rows))
    thresholds = get_thresholds()
    for row, det in zip(rows, detections):
        process_reading(
            SensorReadingIn(**row), detection=det, thresholds=thresholds,
            dt_seconds=STEP_MINUTES * 60, historical=True,
        )
    repo.resolve_all_alerts("Historical simulated incident (closed automatically)")
    return len(rows)
