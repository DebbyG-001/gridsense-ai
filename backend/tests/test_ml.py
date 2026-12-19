from app.ml.anomaly import AnomalyDetector
from app.simulator.profiles import calc_power_kw


def make(v=415, i=130, t=55):
    return {"voltage": v, "current": i, "temperature": t, "power_kw": calc_power_kw(v, i)}


def test_normal_reading_not_flagged():
    det = AnomalyDetector().fit()
    r = det.detect(make())
    assert r["is_anomaly"] is False
    assert r["affected_sensors"] == []


def test_overheating_is_flagged_and_explained():
    det = AnomalyDetector().fit()
    r = det.detect(make(t=115))
    assert r["is_anomaly"] is True
    assert r["score"] > det.threshold
    assert any(a["sensor"] == "temperature" and a["direction"] == "high" for a in r["affected_sensors"])
    assert "Temperature" in r["reason"]


def test_voltage_sag_with_high_current_is_flagged():
    det = AnomalyDetector().fit()
    r = det.detect(make(v=340, i=190, t=75))
    assert r["is_anomaly"] is True
    assert any(a["sensor"] == "voltage" for a in r["affected_sensors"])
