"""Configurable DEMONSTRATION thresholds.

IMPORTANT: these values are illustrative defaults for a hackathon demo.
They are NOT certified electrical safety limits and must not be used to make
real operational or safety decisions. Real limits come from equipment
nameplates, utility standards and a qualified engineer.
"""
from app.database import repository as repo

DEFAULT_THRESHOLDS: dict[str, float] = {
    "nominal_voltage": 415.0,
    "voltage_warn_pct": 5.0,       # % deviation from nominal that starts to score
    "voltage_crit_pct": 10.0,      # % deviation scored at full weight
    "temp_warn_c": 75.0,
    "temp_crit_c": 95.0,
    "rated_current_a": 200.0,
    "current_warn_pct": 90.0,      # % of rated current
    "current_crit_pct": 115.0,
    "risk_medium_min": 25.0,       # risk score band boundaries (0-100)
    "risk_high_min": 50.0,
    "risk_critical_min": 75.0,
}

THRESHOLD_LABELS: dict[str, dict] = {
    "nominal_voltage": {"label": "Nominal voltage", "unit": "V"},
    "voltage_warn_pct": {"label": "Voltage deviation - warning", "unit": "%"},
    "voltage_crit_pct": {"label": "Voltage deviation - critical", "unit": "%"},
    "temp_warn_c": {"label": "Temperature - warning", "unit": "°C"},
    "temp_crit_c": {"label": "Temperature - critical", "unit": "°C"},
    "rated_current_a": {"label": "Rated current", "unit": "A"},
    "current_warn_pct": {"label": "Current load - warning", "unit": "% of rated"},
    "current_crit_pct": {"label": "Current load - critical", "unit": "% of rated"},
    "risk_medium_min": {"label": "MEDIUM risk starts at score", "unit": "pts"},
    "risk_high_min": {"label": "HIGH risk starts at score", "unit": "pts"},
    "risk_critical_min": {"label": "CRITICAL risk starts at score", "unit": "pts"},
}

DISCLAIMER = (
    "Demonstration thresholds only - not certified electrical safety limits. "
    "Anomaly detection highlights unusual readings; it does not guarantee or "
    "forecast equipment failure."
)


def get_thresholds() -> dict[str, float]:
    stored = repo.get_setting("thresholds") or {}
    merged = dict(DEFAULT_THRESHOLDS)
    for k, v in stored.items():
        if k in merged:
            try:
                merged[k] = float(v)
            except (TypeError, ValueError):
                pass
    return merged


def validate_thresholds(t: dict[str, float]) -> list[str]:
    errors = []
    if not (t["voltage_warn_pct"] < t["voltage_crit_pct"]):
        errors.append("Voltage warning % must be lower than critical %.")
    if not (t["temp_warn_c"] < t["temp_crit_c"]):
        errors.append("Temperature warning must be lower than critical.")
    if not (t["current_warn_pct"] < t["current_crit_pct"]):
        errors.append("Current warning % must be lower than critical %.")
    if not (t["risk_medium_min"] < t["risk_high_min"] < t["risk_critical_min"] <= 100):
        errors.append("Risk bands must satisfy medium < high < critical <= 100.")
    if t["nominal_voltage"] <= 0 or t["rated_current_a"] <= 0:
        errors.append("Nominal voltage and rated current must be positive.")
    return errors


def save_thresholds(update: dict[str, float]) -> dict[str, float]:
    merged = get_thresholds()
    for k, v in update.items():
        if k not in DEFAULT_THRESHOLDS:
            raise ValueError(f"Unknown threshold '{k}'")
        merged[k] = float(v)
    errors = validate_thresholds(merged)
    if errors:
        raise ValueError(" ".join(errors))
    repo.set_setting("thresholds", merged)
    return merged


def reset_thresholds() -> dict[str, float]:
    repo.set_setting("thresholds", {})
    return dict(DEFAULT_THRESHOLDS)
