from datetime import timedelta

import pytest

import make
from conftest import TODAY


@pytest.mark.parametrize(
    ("stage", "offset", "days_late"),
    [("new", -1, 1), ("negotiation", -5, 5), ("new", 0, 0), ("new", 1, 0), ("won", -5, 0), ("lost", -5, 0)],
)
def test_late_only_when_open_and_past_its_date(conn, stage, offset, days_late):
    assert make.deal(conn, stage=stage, close_date=TODAY + timedelta(days=offset)).days_late == days_late


def test_never_late_without_a_date(conn):
    assert make.deal(conn, close_date=None).days_late == 0
