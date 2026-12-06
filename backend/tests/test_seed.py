import sys

import pytest
from fastapi.testclient import TestClient

import make
from accountable import db, seed
from accountable.main import app
from accountable.services import organizations


def names() -> list[str]:
    with db.transaction() as conn:
        return [item.name for item in organizations.list_all(conn)]


def run(monkeypatch: pytest.MonkeyPatch, *arguments: str) -> None:
    monkeypatch.setattr(sys, "argv", ["seed", *arguments])
    seed.main()


def start_app() -> None:
    with TestClient(app):
        pass


def test_a_new_database_fills_itself():
    start_app()
    assert len(names()) == 15


def test_restarting_keeps_changes():
    start_app()
    with db.transaction() as conn:
        for item in organizations.list_all(conn):
            organizations.remove(conn, item.id)
        make.organization(conn, "Mine")
    start_app()
    assert names() == ["Mine"]


def test_reset_brings_back_the_sample_data(monkeypatch):
    start_app()
    with db.transaction() as conn:
        make.organization(conn, "Mine")
    run(monkeypatch)
    assert len(names()) == 15
    assert "Mine" not in names()


def test_empty_stays_empty(monkeypatch):
    start_app()
    run(monkeypatch, "--empty")
    assert names() == []
    start_app()
    assert names() == []
    run(monkeypatch)
    assert len(names()) == 15
