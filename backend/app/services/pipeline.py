"""THE ingestion pipeline. Everything that produces readings calls this.

    simulator / POST /api/sensors/ingest / AWS IoT Core -> Lambda -> API
                                  |
                       process_reading(reading)
                                  |
        validate -> ML anomaly detection -> risk engine -> store -> alerts

Swapping the data source (simulator -> IoT Core) therefore needs no changes here.
"""
import math
from datetime import datetime
from typing import Optional

from app.aws import sync
from app.database import repository as repo
from app.ml.anomaly import get_detector
from app.schemas.sensor import SensorReadingIn
from app.services import alert_service, risk_engine
from app.services.thresholds import get_thresholds
from app.simulator.profiles import calc_power_kw

DEFAULT_DT_SECONDS = 2.0
MAX_DT_SECONDS = 900.0


def process_reading(
    reading: SensorReadingIn,
    *,
    detection: Optional[dict] = None,
    thresholds: Optional[dict] = None,
    dt_seconds: Optional[float] = None,
    historical: bool = False,
) -> dict:
    ts: datetime = reading.timestamp or repo.utcnow()
    ts_iso = repo.iso(ts)
    power = reading.power_kw if reading.power_kw is not None else round(
        calc_power_kw(reading.voltage, reading.current), 2)
    if not all(math.isfinite(x) for x in (reading.voltage, reading.current, reading.temperature, power)):
        raise ValueError("Readings must be finite numbers")

    device = repo.ensure_device(reading.device_id, reading.location)
    if reading.location and device["location"] == "Unassigned":
        repo.update_device(reading.device_id, {"location": reading.location})

    t = thresholds or get_thresholds()
    values = {"voltage": reading.voltage, "current": reading.current,
              "temperature": reading.temperature, "power_kw": power}
    det = detection or get_detector().detect(values)
    history = repo.recent_readings(reading.device_id, 30)
    risk = risk_engine.assess(values, det, history, device["risk_score"], t)

    # energy = power x time since the previous reading (kWh)
    last_seen = device["last_seen"]
    if dt_seconds is None:
        if last_seen:
            dt_seconds = (ts - repo.parse_ts(last_seen)).total_seconds()
            dt_seconds = min(max(dt_seconds, 0.0), MAX_DT_SECONDS)
        else:
            dt_seconds = DEFAULT_DT_SECONDS
    energy_kwh = round(power * dt_seconds / 3600.0, 5)

    record = {
        "device_id": reading.device_id, "ts": ts_iso,
        **values, "energy_kwh": energy_kwh,
        "operating_status": reading.operating_status, "simulated": reading.simulated,
        "is_anomaly": det["is_anomaly"], "anomaly_score": det["score"],
        "affected_sensors": det["affected_sensors"], "reason": det["reason"],
        "risk_score": risk["risk_score"], "risk_level": risk["risk_level"],
        "risk_factors": risk["factors"],
    }
    reading_id = repo.insert_reading(record)

    is_newest = last_seen is None or ts_iso >= last_seen
    if is_newest:
        repo.update_device(reading.device_id, {
            "last_seen": ts_iso, "voltage": reading.voltage, "current": reading.current,
            "temperature": reading.temperature, "power_kw": power,
            "operating_status": reading.operating_status,
            "risk_score": risk["risk_score"], "risk_level": risk["risk_level"],
            "health_status": risk["health_status"],
            "is_anomaly": int(det["is_anomaly"]), "anomaly_score": det["score"],
            "simulated": int(reading.simulated),
        })

    alert = None
    if is_newest:
        alert = alert_service.evaluate(
            reading.device_id, ts_iso, risk, det, reading.simulated, notify=not historical)

    if not historical:
        sync.mirror_reading(record)
        if is_newest:
            sync.mirror_device({k: v for k, v in (repo.get_device(reading.device_id) or {}).items()})

    return {
        "reading_id": reading_id,
        "device_id": reading.device_id,
        "timestamp": ts_iso,
        "simulated": reading.simulated,
        "is_anomaly": det["is_anomaly"],
        "anomaly_score": det["score"],
        "affected_sensors": det["affected_sensors"],
        "reason": det["reason"],
        "risk_score": risk["risk_score"],
        "risk_level": risk["risk_level"],
        "risk_factors": risk["factors"],
        "health_status": risk["health_status"],
        "alert": alert,
    }
