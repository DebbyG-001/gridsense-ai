import os
import tempfile

# Must be set BEFORE the app is imported.
_tmp = tempfile.mkdtemp(prefix="gridsense-test-")
os.environ["GRIDSENSE_DB_PATH"] = os.path.join(_tmp, "test.db")
os.environ["AUTOSTART_SIMULATOR"] = "false"
os.environ["SEED_ON_STARTUP"] = "true"
os.environ["AWS_ENABLED"] = "false"

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        r = c.post("/api/auth/register", json={"name": "Test Admin", "email": "admin@test.io",
                                               "password": "correct-horse-1"})
        assert r.status_code == 201
        c.headers.update({"Authorization": f"Bearer {r.json()['token']}"})
        yield c
