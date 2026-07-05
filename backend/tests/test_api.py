import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.db import init_db

@pytest.fixture(autouse=True)
def setup_db(tmp_path):
    db_file = str(tmp_path / "test.db")
    # Override DB path for test runs
    import app.routes
    app.routes.DB_PATH = db_file
    init_db(db_file)

def test_ingest_log():
    client = TestClient(app)
    payload = {
        "id": "12345678-1234-5678-1234-567812345678",
        "timestamp": "2026-07-05T12:00:00Z",
        "app_name": "test-suite",
        "model": "claude-3-5-sonnet-20241022",
        "prompt": "Say hello",
        "response": "Hello!",
        "input_tokens": 5,
        "output_tokens": 5,
        "cost_usd": 0.0001,
        "latency_ms": 150,
        "metadata": "{}"
    }
    response = client.post("/api/v1/logs", json=payload)
    assert response.status_code == 202
    assert response.json() == {"status": "queued"}
