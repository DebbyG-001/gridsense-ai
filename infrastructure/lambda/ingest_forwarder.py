"""AWS Lambda: forwards an IoT Core message to the GridSense backend.

IoT Rule (SELECT * FROM 'gridsense/readings') -> this Lambda -> POST /api/sensors/ingest
Uses only the standard library, so no packaging is needed.
Environment variables: BACKEND_URL = http://<backend-host>[:port], API_KEY = value of the
backend's INGEST_API_KEY (optional)
"""
import json
import os
import urllib.request


def handler(event, context):
    url = os.environ["BACKEND_URL"].rstrip("/") + "/api/sensors/ingest"
    headers = {"Content-Type": "application/json"}
    if os.environ.get("API_KEY"):
        headers["X-API-Key"] = os.environ["API_KEY"]
    req = urllib.request.Request(url, data=json.dumps(event).encode(), headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=8) as resp:
        return {"status": resp.status}
