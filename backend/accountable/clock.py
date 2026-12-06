"""The one place that knows what day and time it is.

Times are stored in UTC. "Local" means the app's time zone: TZ if it's set,
otherwise the computer's own.
"""

from datetime import UTC, date, datetime
from zoneinfo import ZoneInfo

from accountable.config import get_settings


def _utc_now() -> datetime:
    return datetime.now(UTC)


def to_local(moment: datetime) -> datetime:
    name = get_settings().time_zone
    return moment.astimezone(ZoneInfo(name) if name else None)


def from_local(moment: datetime) -> datetime:
    """UTC time for a moment; one without an offset is in the app's time zone."""
    if moment.tzinfo is None:
        name = get_settings().time_zone
        moment = moment.replace(tzinfo=ZoneInfo(name)) if name else moment.astimezone()
    return moment.astimezone(UTC)


def now() -> datetime:
    """The current time, in UTC. With a fixed today, the real time of day on that date."""
    fixed = get_settings().fixed_today
    if fixed is None:
        return _utc_now()
    return from_local(datetime.combine(fixed, to_local(_utc_now()).time()))


def today() -> date:
    return get_settings().fixed_today or to_local(_utc_now()).date()


def add_months(first_of_month: date, months: int) -> date:
    year, month = divmod(first_of_month.year * 12 + first_of_month.month - 1 + months, 12)
    return date(year, month + 1, 1)


def last_six_months(day: date) -> list[date]:
    """The first day of this month and of the five before it, oldest first."""
    return [add_months(day.replace(day=1), offset) for offset in range(-5, 1)]


def in_last_six_months(day: date | None, today_: date) -> bool:
    if day is None:
        return False
    return last_six_months(today_)[0] <= day < add_months(today_.replace(day=1), 1)
