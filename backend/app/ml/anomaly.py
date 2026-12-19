"""Isolation Forest anomaly detection with per-sensor explanations.

How it works (plain language, good for the demo):
  * The model is trained ONLY on healthy-looking readings (voltage, current,
    temperature, power). Isolation Forest isolates points with random splits;
    readings that are isolated in very few splits are unusual.
  * Anomaly score is in 0-1 (higher = more unusual). Readings above a
    threshold calibrated on the training data (99.7th percentile) are flagged.
  * Explainability: each sensor is compared to the healthy mean/std learned
    during training (z-score). Sensors far outside are listed as "affected"
    and turned into a human-readable reason.

Limits: this finds UNUSUAL readings. It does not prove a fault and it does
not predict when equipment will fail. Isolation Forest is strongest on unusual
COMBINATIONS (e.g. hot for the current load, low voltage with high current) and
weaker on a single sensor drifting alone, which the risk engine's threshold
rules cover. Future work: per-sensor residual models, autoencoders.
"""
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import IsolationForest

from app.config import settings
from app.simulator.profiles import FEATURES, generate_normal_samples

log = logging.getLogger("gridsense.ml")

# The model is trained on 4 features: voltage, current, temperature and one engineered,
# physically meaningful feature:
#   temp_residual = temperature minus what is normal for the current load
# (power_kw is derived from V x I, so it adds no information and is left out of the
# model, but it is still checked in the explanation.)
MODEL_FEATURES = ["voltage", "current", "temperature", "temp_residual"]
EXPLAIN_FEATURES = FEATURES + ["temp_residual"]
UNITS = {"voltage": "V", "current": "A", "temperature": "°C", "power_kw": "kW", "temp_residual": "°C"}
LABELS = {"voltage": "Voltage", "current": "Current", "temperature": "Temperature", "power_kw": "Power",
          "temp_residual": "Temperature vs load"}
Z_AFFECTED = 3.0
SEVERITY_SPAN = 0.10          # score distance above threshold that counts as severity 1.0
THRESHOLD_PERCENTILE = 99.7
MODEL_FILE = "anomaly_model.joblib"


class Detection(dict):
    """dict subclass so it serialises as-is; attribute access for convenience."""

    __getattr__ = dict.get


class AnomalyDetector:
    def __init__(self) -> None:
        self.model: Optional[IsolationForest] = None
        self.mean: dict[str, float] = {}
        self.std: dict[str, float] = {}
        self.threshold: float = 0.6
        self.meta: dict = {}
        self.temp_fit: tuple[float, float] = (30.0, 0.15)   # temp ~ a + b*current (healthy)

    # ------------------------------------------------------- feature building
    def _engineer(self, df: pd.DataFrame) -> pd.DataFrame:
        a, b = self.temp_fit
        out = df[FEATURES].copy()
        out["temp_residual"] = out["temperature"] - (a + b * out["current"])
        return out[EXPLAIN_FEATURES]

    # ------------------------------------------------------------ training
    def fit(self, df: Optional[pd.DataFrame] = None, seed: int = 42) -> "AnomalyDetector":
        df = df if df is not None else generate_normal_samples(8000, seed)
        slope, intercept = np.polyfit(df["current"], df["temperature"], 1)
        self.temp_fit = (float(intercept), float(slope))
        X = self._engineer(df)
        self.model = IsolationForest(
            n_estimators=300, contamination="auto", random_state=seed, n_jobs=1
        ).fit(X[MODEL_FEATURES])
        self.mean = {f: float(X[f].mean()) for f in EXPLAIN_FEATURES}
        self.std = {f: float(X[f].std()) or 1.0 for f in EXPLAIN_FEATURES}
        train_scores = -self.model.score_samples(X[MODEL_FEATURES])
        self.threshold = float(np.percentile(train_scores, THRESHOLD_PERCENTILE))
        self.meta = {
            "algorithm": "Isolation Forest (scikit-learn)",
            "n_estimators": 300,
            "features": MODEL_FEATURES,
            "training_samples": int(len(X)),
            "training_data": "synthetic healthy operation (simulated)",
            "threshold_percentile": THRESHOLD_PERCENTILE,
            "score_threshold": round(self.threshold, 4),
            "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "sklearn_version": sklearn.__version__,
        }
        return self

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(
            {"model": self.model, "mean": self.mean, "std": self.std,
             "threshold": self.threshold, "meta": self.meta, "temp_fit": self.temp_fit}, path,
        )

    @classmethod
    def load_or_train(cls, directory: Path = settings.model_dir) -> "AnomalyDetector":
        det = cls()
        path = directory / MODEL_FILE
        if path.exists():
            try:
                blob = joblib.load(path)
                if blob["meta"].get("sklearn_version") == sklearn.__version__:
                    det.model, det.mean, det.std = blob["model"], blob["mean"], blob["std"]
                    det.threshold, det.meta = blob["threshold"], blob["meta"]
                    det.temp_fit = tuple(blob["temp_fit"])
                    log.info("Loaded anomaly model from %s", path)
                    return det
                log.warning("Model was trained with another scikit-learn version; retraining")
            except Exception:
                log.exception("Could not load saved model; retraining")
        det.fit()
        try:
            det.save(path)
        except Exception:
            log.exception("Could not save model artifact (continuing)")
        return det

    # ----------------------------------------------------------- inference
    def detect_batch(self, df: pd.DataFrame) -> list[Detection]:
        X = self._engineer(df)
        scores = -self.model.score_samples(X[MODEL_FEATURES])
        return [self._build(row, float(s)) for (_, row), s in zip(X.iterrows(), scores)]

    def detect(self, reading: dict) -> Detection:
        X = self._engineer(pd.DataFrame([[reading[f] for f in FEATURES]], columns=FEATURES))
        score = float(-self.model.score_samples(X[MODEL_FEATURES])[0])
        return self._build(X.iloc[0], score)

    def _build(self, row: pd.Series, score: float) -> Detection:
        is_anom = score >= self.threshold
        severity = float(np.clip((score - self.threshold) / SEVERITY_SPAN, 0.0, 1.0)) if is_anom else 0.0
        affected = []
        for f in EXPLAIN_FEATURES:
            z = (float(row[f]) - self.mean[f]) / self.std[f]
            if abs(z) >= Z_AFFECTED:
                affected.append({
                    "sensor": f, "label": LABELS[f], "value": round(float(row[f]), 2),
                    "unit": UNITS[f], "z_score": round(z, 2),
                    "direction": "high" if z > 0 else "low",
                    "normal_mean": round(self.mean[f], 2),
                })
        affected.sort(key=lambda a: -abs(a["z_score"]))
        return Detection(
            is_anomaly=bool(is_anom),
            score=round(score, 4),
            severity=round(severity, 3),
            affected_sensors=affected,
            reason=self._reason(is_anom, affected),
        )

    @staticmethod
    def _reason(is_anom: bool, affected: list[dict]) -> str:
        if not is_anom and not affected:
            return "Within normal operating pattern."
        parts = [
            f"{a['label']} {a['value']} {a['unit']} is {abs(a['z_score']):.1f}σ "
            f"{'above' if a['direction'] == 'high' else 'below'} its normal average ({a['normal_mean']} {a['unit']})"
            for a in affected[:3]
        ]
        if is_anom and parts:
            return "Unusual pattern: " + "; ".join(parts) + "."
        if is_anom:
            return ("Unusual combination of readings: each sensor is individually plausible, "
                    "but together they differ from the learned normal pattern.")
        return "Sensor outside its normal range (below model flag level): " + "; ".join(parts) + "."

    def info(self) -> dict:
        return {**self.meta, "normal_means": {k: round(v, 2) for k, v in self.mean.items()},
                "disclaimer": "Flags unusual readings only; does not predict failures."}


_detector: Optional[AnomalyDetector] = None


def get_detector() -> AnomalyDetector:
    global _detector
    if _detector is None:
        _detector = AnomalyDetector.load_or_train()
    return _detector
