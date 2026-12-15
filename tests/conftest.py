"""Test bootstrap for the template API.

Environment is set before the app is
imported because channel_app reads settings at import time. No test talks to
Omnitron, the log database, Redis or S3.
"""
import os
import tempfile

os.environ.setdefault("OMNITRON_URL", "https://omnitron.test/")
os.environ.setdefault("OMNITRON_CHANNEL_ID", "1")
os.environ.setdefault("OMNITRON_CATALOG_ID", "1")
for _key in ("DB_USER", "DB_PASSWORD", "DB_HOST", "DB_PORT", "DB_NAME"):
    os.environ.setdefault(_key, "test")
# Celery's LockTask builds a Redis client at app finalization; it only
# connects on first use, which no test does.
os.environ.setdefault("CACHE_HOST", "localhost")
os.environ.setdefault("CACHE_PORT", "6379")
os.environ.setdefault("CACHE_DATABASE_INDEX", "0")
os.environ["USE_LOCAL_STORAGE"] = "true"
os.environ["LOCAL_STORAGE_PATH"] = tempfile.mkdtemp(prefix="tpl-test-storage-")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from channel_app_template.api import auth  # noqa: E402
from channel_app_template.api.database import get_db  # noqa: E402
from channel_app_template.api.main import app  # noqa: E402

VALID_TOKEN = "valid-token"
AUTH = {"Authorization": f"Token {VALID_TOKEN}"}


class StaticTokenProvider:
    """Accepts VALID_TOKEN without touching Omnitron."""

    def verify(self, token: str) -> bool:
        return token == VALID_TOKEN


@pytest.fixture
def storage_path(monkeypatch, tmp_path):
    monkeypatch.setenv("LOCAL_STORAGE_PATH", str(tmp_path))
    return tmp_path


@pytest.fixture
def fake_db():
    return object()


@pytest.fixture
def client(monkeypatch, fake_db, storage_path):
    monkeypatch.setattr(auth, "token_provider", StaticTokenProvider())
    app.dependency_overrides[get_db] = lambda: fake_db
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.clear()
