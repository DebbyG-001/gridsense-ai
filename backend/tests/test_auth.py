from fastapi.testclient import TestClient

from app.main import app


def anon(client):  # `client` fixture makes sure the app/DB is initialised
    return TestClient(app)


def test_public_endpoints_open(client):
    c = anon(client)
    assert c.get("/api/health").status_code == 200
    r = c.post("/api/sensors/ingest", json={"device_id": "TX-001", "voltage": 415,
                                             "current": 120, "temperature": 50})
    assert r.status_code == 201


def test_dashboard_api_requires_login(client):
    c = anon(client)
    for path in ("/api/devices", "/api/dashboard/overview", "/api/alerts", "/api/settings",
                 "/api/sensors/latest", "/api/maintenance", "/api/analytics", "/api/anomalies"):
        assert c.get(path).status_code == 401, path
    assert c.post("/api/simulator/start", json={}).status_code == 401
    assert c.patch("/api/alerts/1", json={"status": "resolved"}).status_code == 401
    assert c.get("/api/devices", headers={"Authorization": "Bearer garbage"}).status_code == 401


def test_register_login_me(client):
    c = anon(client)
    body = {"name": "Ada Obi", "email": "Ada@Example.com", "password": "s3cret-pass!"}
    r = c.post("/api/auth/register", json=body)
    assert r.status_code == 201
    assert r.json()["user"]["email"] == "ada@example.com" and "password" not in str(r.json())
    assert c.post("/api/auth/register", json=body).status_code == 409           # duplicate

    r = c.post("/api/auth/login", json={"email": " ADA@example.com ", "password": "s3cret-pass!"})
    assert r.status_code == 200
    token = r.json()["token"]
    me = c.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200 and me.json()["user"]["name"] == "Ada Obi"
    assert c.get("/api/devices", headers={"Authorization": f"Bearer {token}"}).status_code == 200


def test_validation_and_bad_login(client):
    c = anon(client)
    assert c.post("/api/auth/register", json={"name": "X", "email": "nope", "password": "longenough1"}).status_code == 422
    assert c.post("/api/auth/register", json={"name": "X", "email": "x@y.io", "password": "short"}).status_code == 422
    assert c.post("/api/auth/register", json={"name": "  ", "email": "x@y.io", "password": "longenough1"}).status_code == 422
    assert c.post("/api/auth/login", json={"email": "ghost@y.io", "password": "whatever1"}).status_code == 401


def test_login_rate_limit(client):
    c = anon(client)
    c.post("/api/auth/register", json={"name": "Lim", "email": "lim@y.io", "password": "longenough1"})
    codes = [c.post("/api/auth/login", json={"email": "lim@y.io", "password": "wrong-pass"}).status_code
             for _ in range(6)]
    assert codes[:5] == [401] * 5 and codes[5] == 429
