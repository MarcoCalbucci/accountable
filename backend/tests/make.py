"""Short ways to make records in tests."""

from datetime import UTC, datetime

from sqlalchemy import Connection, select

from accountable import db
from accountable.schemas import (
    ActivityCreate,
    ContactCreate,
    ContactDetail,
    DealChanged,
    DealCreate,
    OrganizationCreate,
    OrganizationDetail,
    TimelineEntry,
)
from accountable.services import activities, contacts, deals, organizations


def organization(conn: Connection, name: str = "Acme Freight", **values) -> OrganizationDetail:
    return organizations.create(conn, OrganizationCreate(name=name, **values))


def contact(conn: Connection, name: str = "Jane Park", **values) -> ContactDetail:
    return contacts.create(conn, ContactCreate(name=name, **values))


def deal(conn: Connection, name: str = "Renewal", value: int = 1000, at: datetime | None = None, **values) -> DealChanged:
    return deals.create(conn, DealCreate(name=name, value=value, **values), at)


def activity(conn: Connection, description: str = "Called", **values) -> TimelineEntry:
    return activities.create(conn, ActivityCreate(description=description, **values))


def moment(month: int, day: int, hour: int = 12, year: int = 2026) -> datetime:
    return datetime(year, month, day, hour, tzinfo=UTC)


def column(conn: Connection, stage: str) -> list[str]:
    """A pipeline column's deal names, top to bottom, after checking its positions are 0 to n-1."""
    query = select(db.deals.c.name, db.deals.c.position).where(db.deals.c.stage == stage).order_by(db.deals.c.position)
    rows = conn.execute(query).all()
    assert [row.position for row in rows] == list(range(len(rows)))
    return [row.name for row in rows]
