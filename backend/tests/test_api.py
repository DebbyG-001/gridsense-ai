import time


def ingest(client, **over):
    body = {"device_id": "TX-001", "voltage": 415, "current": 125, "temperature": 52,
            "operating_status": "running", "simulated": True}
    body.update(over)
    return client.post("/api/sensors/ingest", json=body)


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200 and r.json()["data_source"] == "SIMULATED"


def test_overview_uses_real_data(client):
    d = client.get("/api/dashboard/overview").json()
    assert d["total_devices"] == 8
    assert d["healthy_devices"] + d["attention_devices"] + d["critical_devices"] == 8
    assert d["energy_kwh_24h"] > 0 and len(d["trend_24h"]) > 5
    assert d["data_source"] == "SIMULATED"


def test_devices_and_detail(client):
    assert client.get("/api/devices").json()["count"] == 8
    d = client.get("/api/devices/tx-003").json()
    assert d["device"]["device_id"] == "TX-003" and len(d["history"]) > 10
    assert client.get("/api/devices/NOPE").status_code == 404


def test_sensor_endpoints(client):
    assert client.get("/api/sensors/latest").json()["count"] == 8
    assert len(client.get("/api/sensors/history/TX-001?limit=20").json()["items"]) == 20
    assert client.get("/api/sensors/history/NOPE").status_code == 404


def test_ingest_validation(client):
    assert ingest(client, voltage=-5).status_code == 422
    assert ingest(client, temperature="hot").status_code == 422
    assert client.post("/api/sensors/ingest", json={}).status_code == 422


def test_ingest_normal_and_unknown_device(client):
    r = ingest(client)
    assert r.status_code == 201 and r.json()["is_anomaly"] is False
    r = ingest(client, device_id="TX-099", location="Test Site")
    assert r.status_code == 201
    assert client.get("/api/devices/TX-099").json()["device"]["location"] == "Test Site"


def test_fault_detected_risk_rises_and_alert_flow(client):
    last = None
    for _ in range(8):
        last = ingest(client, device_id="TX-005", voltage=340, current=260, temperature=118,
                      operating_status="fault").json()
    assert last["is_anomaly"] is True
    assert last["risk_level"] == "CRITICAL" and last["risk_score"] >= 75
    assert last["affected_sensors"] and "Temperature" in last["reason"]

    alerts = client.get("/api/alerts?status=open&device_id=TX-005").json()["items"]
    crit = [a for a in alerts if a["severity"] == "critical"]
    assert len(crit) == 1                       # de-duplicated
    aid = crit[0]["id"]
    r = client.patch(f"/api/alerts/{aid}", json={"status": "acknowledged"})
    assert r.status_code == 200 and r.json()["status"] == "acknowledged"
    r = client.patch(f"/api/alerts/{aid}", json={"status": "resolved", "note": "checked"})
    assert r.json()["status"] == "resolved" and r.json()["resolved_at"]
    assert client.patch(f"/api/alerts/{aid}", json={"status": "resolved"}).status_code == 409
    assert client.patch("/api/alerts/999999", json={"status": "resolved"}).status_code == 404
    assert client.patch(f"/api/alerts/{aid}", json={"status": "bogus"}).status_code == 422

    anomalies = client.get("/api/anomalies?device_id=TX-005").json()
    assert anomalies["count"] > 0 and anomalies["model"]["algorithm"].startswith("Isolation Forest")

    m = [x for x in client.get("/api/maintenance").json()["items"] if x["device_id"] == "TX-005"][0]
    assert m["priority_code"] in ("P1", "P2") and "authorised technician" in m["recommendation"]
    assert "failure date" not in m["recommendation"].lower() or "no failure date" in m["recommendation"].lower()
    r = client.patch("/api/maintenance/TX-005", json={"status": "scheduled"})
    assert r.json()["maintenance_status"] == "Inspection scheduled"


def test_analytics_and_settings(client):
    a = client.get("/api/analytics?hours=24").json()
    assert a["totals"]["energy_kwh"] > 0 and len(a["by_device"]) >= 8
    s = client.get("/api/settings").json()
    assert "not certified" in s["disclaimer"].lower()
    bad = client.put("/api/settings", json={"thresholds": {"temp_warn_c": 120}})
    assert bad.status_code == 422
    ok = client.put("/api/settings", json={"thresholds": {"temp_warn_c": 72}})
    assert ok.json()["thresholds"]["temp_warn_c"] == 72
    assert client.post("/api/settings/reset").json()["thresholds"]["temp_warn_c"] == 75


def test_simulator_endpoints(client):
    st = client.post("/api/simulator/start", json={"interval_seconds": 0.5}).json()
    assert st["running"] is True
    r = client.post("/api/simulator/inject-anomaly", json={"device_id": "TX-006", "mode": "fault",
                                                         "anomaly_type": "overheating"})
    assert r.status_code == 200 and r.json()["device"]["mode"] == "fault"
    assert client.post("/api/simulator/inject-anomaly",
                       json={"device_id": "NOPE", "mode": "fault"}).status_code == 404
    time.sleep(4)
    dev = client.get("/api/devices/TX-006").json()["device"]
    assert dev["risk_level"] in ("HIGH", "CRITICAL")
    client.post("/api/simulator/inject-anomaly", json={"device_id": "TX-006", "mode": "normal"})
    st = client.post("/api/simulator/stop").json()
    assert st["running"] is False
