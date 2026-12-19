from app.services import risk_engine
from app.services.thresholds import DEFAULT_THRESHOLDS as T

NORMAL = {"is_anomaly": False, "score": 0.4, "severity": 0.0}
BAD = {"is_anomaly": True, "score": 0.75, "severity": 1.0}


def reading(v=415, i=130, t=55):
    return {"voltage": v, "current": i, "temperature": t}


def hist(n, **kw):
    return [{**reading(**kw), "is_anomaly": False} for _ in range(n)]


def test_healthy_is_low():
    r = risk_engine.assess(reading(), NORMAL, hist(10), 0, T)
    assert r["risk_level"] == "LOW" and r["risk_score"] < 25


def test_score_bounds_and_critical():
    h = hist(10, t=110, v=330, i=250)
    r = risk_engine.assess(reading(t=110, v=330, i=250), BAD, h, 0, T)
    assert 0 <= r["risk_score"] <= 100
    assert r["risk_level"] == "CRITICAL"


def test_score_decays_gradually():
    r = risk_engine.assess(reading(), NORMAL, hist(10), 90, T)
    assert 60 < r["risk_score"] < 90


def test_bands_configurable():
    t = {**T, "risk_medium_min": 5, "risk_high_min": 10, "risk_critical_min": 15}
    assert risk_engine.classify(12, t) == "HIGH"
    assert risk_engine.classify(12, T) == "LOW"
