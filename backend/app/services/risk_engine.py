"""Equipment risk scoring (0-100) with configurable DEMONSTRATION thresholds.

Score = sum of weighted components, capped at 100:
  anomaly model   up to 25   (ML severity, only when the model flags the reading)
  temperature     up to 30   (between warning and critical temperature)
  voltage dev.    up to 20   (|V - nominal| between warning and critical %)
  current load    up to 15   (current vs rated, between warning and critical %)
  fluctuation     up to  5   (instability of voltage/current over recent readings)
  history         up to 10   (share of anomalous readings in the last 20)
A CRITICAL demonstration-threshold breach (temperature, voltage deviation or load)
floors the score at the middle of the HIGH band; a sustained breach (3 of the last
4 readings) floors it at CRITICAL. Threshold inputs are averaged over 3 readings.

The score rises immediately but decays gradually, so a device does not look
"fixed" the instant one reading looks normal.

Risk bands: LOW / MEDIUM / HIGH / CRITICAL from the boundaries in Settings.
These are NOT certified electrical safety limits.
"""
from typing import Optional

import numpy as np

WEIGHTS = {"anomaly": 25, "temperature": 30, "voltage": 20, "current": 15, "fluctuation": 5, "history": 10}
DECAY = 0.8  # fraction of the previous score kept when the new score is lower


def _ramp(x: float, lo: float, hi: float) -> float:
    if hi <= lo:
        return 0.0
    return float(np.clip((x - lo) / (hi - lo), 0.0, 1.0))


def classify(score: float, t: dict) -> str:
    if score >= t["risk_critical_min"]:
        return "CRITICAL"
    if score >= t["risk_high_min"]:
        return "HIGH"
    if score >= t["risk_medium_min"]:
        return "MEDIUM"
    return "LOW"


def health_status(level: str) -> str:
    return {"LOW": "Healthy", "MEDIUM": "Warning", "HIGH": "Warning", "CRITICAL": "Critical"}[level]


def assess(reading: dict, detection: dict, history: list[dict],
           prev_risk: Optional[float], t: dict) -> dict:
    """reading: current values; history: previous readings (oldest->newest, excludes current)."""
    factors = []

    def add(key: str, label: str, frac: float, detail: str):
        pts = WEIGHTS[key] * frac
        factors.append({"factor": label, "key": key, "points": round(pts, 1),
                        "max_points": WEIGHTS[key], "detail": detail})
        return pts

    total = 0.0
    sev = detection["severity"] if detection["is_anomaly"] else 0.0
    # Even a flagged reading with tiny severity should count a little
    anomaly_frac = (0.25 + 0.75 * sev) if detection["is_anomaly"] else 0.0
    total += add("anomaly", "ML anomaly score", anomaly_frac,
                 f"score {detection['score']:.2f}" + (" (flagged)" if detection["is_anomaly"] else " (normal)"))

    # Smooth the three threshold-based inputs over the last 3 readings so one noisy
    # sample does not make the score jump around.
    last3 = (history[-2:] if history else []) + [reading]
    nom, rated = t["nominal_voltage"], t["rated_current_a"]
    temp = float(np.mean([w["temperature"] for w in last3]))
    dev_pct = float(np.mean([abs(w["voltage"] - nom) / nom * 100 for w in last3]))
    load_pct = float(np.mean([w["current"] / rated * 100 for w in last3]))

    total += add("temperature", "Temperature", _ramp(temp, t["temp_warn_c"], t["temp_crit_c"]),
                 f"{temp:.1f} °C (warn {t['temp_warn_c']:.0f} / crit {t['temp_crit_c']:.0f})")
    total += add("voltage", "Voltage deviation", _ramp(dev_pct, t["voltage_warn_pct"], t["voltage_crit_pct"]),
                 f"{dev_pct:.1f}% from {nom:.0f} V (warn {t['voltage_warn_pct']:.0f}% / crit {t['voltage_crit_pct']:.0f}%)")
    total += add("current", "Current load", _ramp(load_pct, t["current_warn_pct"], t["current_crit_pct"]),
                 f"{load_pct:.0f}% of rated (warn {t['current_warn_pct']:.0f}% / crit {t['current_crit_pct']:.0f}%)")

    # fluctuation over last ~10 readings (incl. current)
    window = (history[-9:] if history else []) + [reading]
    fl_frac, fl_detail = 0.0, "not enough history"
    if len(window) >= 5:
        v = np.array([w["voltage"] for w in window])
        i = np.array([w["current"] for w in window])
        v_cv = float(v.std() / max(v.mean(), 1e-6) * 100)
        i_cv = float(i.std() / max(i.mean(), 1e-6) * 100)
        fl_frac = 0.5 * _ramp(v_cv, 0.8, 3.0) + 0.5 * _ramp(i_cv, 10.0, 25.0)
        fl_detail = f"voltage CV {v_cv:.1f}%, current CV {i_cv:.1f}%"
    total += add("fluctuation", "Voltage/current fluctuation", fl_frac, fl_detail)

    recent = (history[-19:] if history else []) + [{"is_anomaly": detection["is_anomaly"]}]
    n_anom = sum(1 for r in recent if r["is_anomaly"])
    total += add("history", "Recent abnormal readings", _ramp(n_anom, 0, 10),
                 f"{n_anom} of last {len(recent)} readings flagged")

    def _breach(temp_v, dev_v, load_v) -> bool:
        return (temp_v >= t["temp_crit_c"] or dev_v >= t["voltage_crit_pct"]
                or load_v >= t["current_crit_pct"])

    if _breach(temp, dev_pct, load_pct):
        # first breach -> midpoint of HIGH band; sustained breach (3 of last 4) -> CRITICAL
        recent_breaches = 1 + sum(
            1 for w in history[-3:]
            if _breach(w["temperature"], abs(w["voltage"] - nom) / nom * 100, w["current"] / rated * 100)
        )
        floor = (t["risk_critical_min"] if recent_breaches >= 3
                 else t["risk_high_min"] + 0.5 * (t["risk_critical_min"] - t["risk_high_min"]))
        if total < floor:
            factors.append({"factor": "Critical threshold breached", "key": "breach",
                            "points": round(floor - total, 1), "max_points": 0,
                            "detail": "a demonstration critical limit was exceeded"
                                      + (" repeatedly" if recent_breaches >= 3 else "")})
            total = floor
    instant = min(100.0, total)
    prev = prev_risk or 0.0
    score = max(instant, DECAY * prev + (1 - DECAY) * instant)
    score = round(min(100.0, score), 1)
    level = classify(score, t)
    factors.sort(key=lambda f: -f["points"])
    return {"risk_score": score, "risk_level": level, "instant_score": round(instant, 1),
            "factors": factors, "health_status": health_status(level)}
