"""One simulated transformer / IoT sensor node.

Three modes (as required by the brief):
  normal  - healthy operation
  warning - moderate deviations (approaching demonstration thresholds)
  fault   - severe, fault-like deviations

Anomalies ramp in over a few readings and ramp out when cleared, and the
temperature follows a first-order lag, so charts look physically plausible.
ALL readings are flagged simulated=True.
"""
import math
from datetime import datetime
from typing import Optional

import numpy as np

from app.simulator.profiles import (
    NOMINAL_V, RATED_I, calc_power_kw, temp_for_load,
)

ANOMALY_TYPES = ["overheating", "voltage_sag", "voltage_surge", "overload", "combined"]
WARNING_TYPES = ["overheating", "voltage_sag", "voltage_surge", "overload"]
TARGET_SEVERITY = {"normal": 0.0, "warning": 0.45, "fault": 1.0}


class DeviceSimulator:
    def __init__(self, device_id: str, location: str, base_load: float, phase: float, seed: int):
        self.device_id = device_id
        self.location = location
        self.base_load = base_load
        self.phase = phase
        self.rng = np.random.default_rng(seed)
        self.ambient = 30.0 + self.rng.normal(0, 1.0)
        self.mode = "normal"
        self.anomaly_type: Optional[str] = None
        self.severity = 0.0
        self.target_severity = 0.0
        self.auto_clear_at: Optional[float] = None
        self.temp: Optional[float] = None
        self._sign = 1

    # ------------------------------------------------------------- control
    def set_mode(self, mode: str, anomaly_type: Optional[str] = None,
                 duration_seconds: Optional[int] = None, now: Optional[datetime] = None) -> None:
        self.mode = mode
        self.target_severity = TARGET_SEVERITY[mode]
        if mode == "normal":
            self.auto_clear_at = None
            return
        pool = ANOMALY_TYPES if mode == "fault" else WARNING_TYPES
        self.anomaly_type = anomaly_type or str(self.rng.choice(pool))
        self._sign = 1 if self.rng.random() < 0.5 else -1
        if duration_seconds and now:
            self.auto_clear_at = now.timestamp() + duration_seconds
        else:
            self.auto_clear_at = None

    def state(self) -> dict:
        return {
            "device_id": self.device_id,
            "mode": self.mode,
            "anomaly_type": self.anomaly_type if self.mode != "normal" else None,
            "severity": round(self.severity, 2),
        }

    # ---------------------------------------------------------------- step
    def step(self, ts: datetime, settle: bool = False) -> dict:
        """Produce one reading dict (ready for SensorReadingIn). settle=True skips thermal lag."""
        t = ts.timestamp()
        if self.auto_clear_at is not None and t >= self.auto_clear_at:
            self.set_mode("normal")

        # ramp anomaly severity toward its target
        if self.severity < self.target_severity:
            self.severity = min(self.target_severity, self.severity + 0.34)
        elif self.severity > self.target_severity:
            self.severity = max(self.target_severity, self.severity - 0.25)
        s = self.severity
        kind = self.anomaly_type if s > 0 else None

        # load profile: base + daily cycle + short "demo wobble" + noise
        hour = ((t % 86400) / 3600.0)
        lf = (
            self.base_load
            + 0.12 * math.sin(2 * math.pi * (hour - 10) / 24)
            + 0.05 * math.sin(2 * math.pi * t / 90 + self.phase)
            + self.rng.normal(0, 0.012)
        )
        lf = float(min(0.9, max(0.4, lf)))

        d_temp = d_amp = v_dev = 0.0
        v_noise = 2.5
        i_noise = 4.0
        if kind == "overheating":
            d_temp, d_amp, v_noise = 58 * s, 0, 2.5 + 6 * s
        elif kind == "voltage_sag":
            v_dev, d_temp, v_noise = -0.17 * s, 20 * s, 2.5 + 8 * s
            d_amp = 0.15 * RATED_I * lf * s
        elif kind == "voltage_surge":
            v_dev, d_temp, v_noise = 0.14 * s, 16 * s, 2.5 + 7 * s
        elif kind == "overload":
            d_amp, d_temp, v_dev = 110 * s, 45 * s, -0.03 * s
        elif kind == "combined":
            d_temp, v_dev, d_amp, v_noise = 50 * s, self._sign * 0.14 * s, 70 * s, 2.5 + 8 * s
        i_noise += 10 * s

        voltage = (
            NOMINAL_V * (1 + v_dev)
            + 1.5 * math.sin(2 * math.pi * t / 300 + self.phase)
            + self.rng.normal(0, v_noise)
        )
        current = max(0.0, RATED_I * lf + d_amp + self.rng.normal(0, i_noise))
        pf = float(self.rng.normal(0.92, 0.015) - 0.05 * s)

        target_temp = min(125.0, float(temp_for_load(lf, self.ambient)) + d_temp)
        if self.temp is None or settle:
            self.temp = target_temp
        else:
            self.temp += 0.35 * (target_temp - self.temp)
        temperature = self.temp + self.rng.normal(0, 0.6 if not settle else 1.5)

        status = "running" if s < 0.15 else ("degraded" if s < 0.7 else "fault")
        return {
            "device_id": self.device_id,
            "voltage": round(float(voltage), 2),
            "current": round(float(current), 2),
            "temperature": round(float(temperature), 2),
            "power_kw": round(calc_power_kw(voltage, current, pf), 2),
            "timestamp": ts,
            "location": self.location,
            "operating_status": status,
            "simulated": True,
            "source": "simulator",
        }
