from datetime import UTC, date, datetime

import pytest

from accountable import clock


@pytest.fixture
def evening(monkeypatch: pytest.MonkeyPatch) -> None:
    """11:30 PM UTC on Dec 6."""
    monkeypatch.delenv("ACCOUNTABLE_TODAY")
    monkeypatch.setattr(clock, "_utc_now", lambda: datetime(2026, 12, 6, 23, 30, tzinfo=UTC))


def test_fixed_today_wins(evening, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TODAY", "2026-02-28")
    assert clock.today() == date(2026, 2, 28)
    assert clock.to_local(clock.now()).date() == date(2026, 2, 28)


@pytest.mark.parametrize(
    ("zone", "expected"),
    [("UTC", date(2026, 12, 6)), ("Europe/Rome", date(2026, 12, 7)), ("America/New_York", date(2026, 12, 6))],
)
def test_today_is_the_date_in_the_time_zone(evening, monkeypatch, zone, expected):
    monkeypatch.setenv("TZ", zone)
    assert clock.today() == expected


def test_utc_already_on_the_next_day(evening, monkeypatch):
    monkeypatch.setattr(clock, "_utc_now", lambda: datetime(2026, 12, 7, 1, 0, tzinfo=UTC))
    monkeypatch.setenv("TZ", "America/New_York")
    assert clock.today() == date(2026, 12, 6)


def test_without_a_time_zone_uses_the_computers(evening, monkeypatch):
    monkeypatch.delenv("TZ")
    assert clock.today() == clock._utc_now().astimezone().date()


def test_unknown_time_zone_is_refused(monkeypatch):
    monkeypatch.setenv("TZ", "Europe/Nowhere")
    with pytest.raises(ValueError, match="Europe/Nowhere"):
        clock.today()


def test_local_times_round_trip():
    stored = clock.from_local(datetime(2026, 7, 1, 14, 30))
    assert stored == datetime(2026, 7, 1, 12, 30, tzinfo=UTC)
    assert clock.to_local(stored).isoformat() == "2026-07-01T14:30:00+02:00"


def test_last_six_months_across_a_year():
    months = clock.last_six_months(date(2027, 2, 28))
    assert months == [date(2026, 9, 1), date(2026, 10, 1), date(2026, 11, 1), date(2026, 12, 1), date(2027, 1, 1), date(2027, 2, 1)]
