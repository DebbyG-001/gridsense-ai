import httpx
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app
from app.services import gemini


def test_requires_login(client):
    c = TestClient(app)
    assert c.post("/api/assistant/chat", json={"message": "hi"}).status_code == 401


def test_not_configured_gives_helpful_503(client, monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", "")
    assert client.get("/api/assistant/status").json()["configured"] is False
    r = client.post("/api/assistant/chat", json={"message": "status?"})
    assert r.status_code == 503 and "GEMINI_API_KEY" in r.json()["detail"]


def test_chat_is_grounded_and_key_stays_server_side(client, monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", "FAKE-KEY")
    seen = {}

    def fake_post(url, json=None, headers=None, timeout=None):
        seen.update(url=url, body=json, headers=headers)
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "All quiet."}]}}]},
                              request=httpx.Request("POST", url))

    monkeypatch.setattr(gemini.httpx, "post", fake_post)
    r = client.post("/api/assistant/chat", json={"message": "How is TX-001?",
                                                  "history": [{"role": "user", "content": "hello"}]})
    assert r.status_code == 200 and r.json()["reply"] == "All quiet."
    assert "FAKE-KEY" not in r.text and "FAKE-KEY" not in seen["url"]
    assert seen["headers"]["x-goog-api-key"] == "FAKE-KEY"
    prompt = seen["body"]["contents"][-1]["parts"][0]["text"]
    assert "TX-001" in prompt and "SIMULATED" in prompt and "How is TX-001?" in prompt
    assert "failure date" in seen["body"]["systemInstruction"]["parts"][0]["text"].lower()


def test_explain_and_report_and_errors(client, monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", "FAKE-KEY")
    monkeypatch.setattr(gemini, "generate", lambda contents, system=gemini.SYSTEM_PROMPT: "ok text")
    client.post("/api/sensors/ingest", json={"device_id": "TX-002", "voltage": 330, "current": 260, "temperature": 120})
    alerts = client.get("/api/alerts?device_id=TX-002").json()["items"]
    assert alerts
    assert client.post(f"/api/assistant/explain-alert/{alerts[0]['id']}").json()["explanation"] == "ok text"
    assert client.post("/api/assistant/report/tx-002").json()["report"] == "ok text"
    assert client.post("/api/assistant/explain-alert/999999").status_code == 404
    assert client.post("/api/assistant/report/NOPE").status_code == 404
    assert client.post("/api/assistant/chat", json={"message": ""}).status_code == 422


def test_gemini_error_mapping(client, monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", "FAKE-KEY")

    def bad(url, json=None, headers=None, timeout=None):
        return httpx.Response(400, json={"error": {"message": "API key not valid"}}, request=httpx.Request("POST", url))

    monkeypatch.setattr(gemini.httpx, "post", bad)
    r = client.post("/api/assistant/chat", json={"message": "hi"})
    assert r.status_code == 502 and "API key" in r.json()["detail"] and "FAKE-KEY" not in r.text
