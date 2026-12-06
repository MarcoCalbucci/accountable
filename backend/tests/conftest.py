from collections.abc import Iterator
from datetime import date
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Connection

from accountable import db, seed
from accountable.main import app

TODAY = date(2026, 12, 6)


@pytest.fixture(autouse=True)
def environment(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    """A database file of its own for each test, and a fixed today."""
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "test.db"))
    monkeypatch.setenv("ACCOUNTABLE_TODAY", TODAY.isoformat())
    monkeypatch.setenv("TZ", "Europe/Rome")
    engine = db.get_engine()
    yield
    engine.dispose()


@pytest.fixture
def conn() -> Iterator[Connection]:
    """An open transaction on an empty database."""
    seed.empty()
    with db.transaction() as connection:
        yield connection


@pytest.fixture
def client() -> Iterator[TestClient]:
    """The whole app, on an empty database."""
    seed.empty()
    with TestClient(app) as test_client:
        yield test_client
