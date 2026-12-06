"""Timelines: activities and stage changes merged into one list.

Worked out each time it's shown, so a deal's history follows its current main contact.
"""

from datetime import date

from sqlalchemy import ColumnElement, Connection, Select, or_, select

from accountable import clock
from accountable.db import activities, contacts, deals, organizations, stage_changes
from accountable.schemas import RecordLink, TimelineEntry
from accountable.services.links import require
from accountable.stages import describe_change


def _link(record_id: int | None, name: str | None) -> RecordLink | None:
    return RecordLink(id=record_id, name=name) if record_id is not None else None


def _days_late(follow_up_date: date | None, done: bool, today: date) -> int:
    return 0 if done or follow_up_date is None else max((today - follow_up_date).days, 0)


def activity_query() -> Select:
    return (
        select(activities, contacts.c.name.label("contact_name"), deals.c.name.label("deal_name"))
        .outerjoin(contacts, contacts.c.id == activities.c.contact_id)
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
    )


def activity_entries(conn: Connection, query: Select) -> list[TimelineEntry]:
    """Run a query made from activity_query()."""
    today = clock.today()
    return [
        TimelineEntry(
            id=row.id,
            type=row.type,
            description=row.description,
            at=row.occurred_at,
            contact=_link(row.contact_id, row.contact_name),
            deal=_link(row.deal_id, row.deal_name),
            follow_up_date=row.follow_up_date,
            follow_up_done=row.follow_up_done,
            follow_up_days_late=_days_late(row.follow_up_date, row.follow_up_done, today),
        )
        for row in conn.execute(query)
    ]


def _stage_entries(conn: Connection, query: Select) -> list[TimelineEntry]:
    return [
        TimelineEntry(
            id=row.id,
            type="stage_change",
            description=describe_change(row.from_stage, row.to_stage),
            at=row.changed_at,
            contact=None,
            deal=_link(row.deal_id, row.deal_name),
        )
        for row in conn.execute(query)
    ]


def _merge(
    conn: Connection,
    activity_filter: ColumnElement[bool],
    stage_filter: ColumnElement[bool],
    limit: int | None = None,
) -> list[TimelineEntry]:
    logged = activity_entries(
        conn,
        activity_query()
        .where(activity_filter)
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
        .limit(limit),
    )
    moves = _stage_entries(
        conn,
        select(stage_changes, deals.c.name.label("deal_name"))
        .join(deals, deals.c.id == stage_changes.c.deal_id)
        .where(stage_filter)
        .order_by(stage_changes.c.changed_at.desc(), stage_changes.c.id.desc())
        .limit(limit),
    )
    return sorted([*moves, *logged], key=lambda entry: entry.at, reverse=True)[:limit]


def for_deal(conn: Connection, deal_id: int) -> list[TimelineEntry]:
    require(conn, deals, deal_id, "deal")
    return _merge(conn, activities.c.deal_id == deal_id, stage_changes.c.deal_id == deal_id)


def for_contact(conn: Connection, contact_id: int) -> list[TimelineEntry]:
    require(conn, contacts, contact_id, "contact")
    their_deals = select(deals.c.id).where(deals.c.main_contact_id == contact_id)
    return _merge(
        conn,
        or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(their_deals)),
        stage_changes.c.deal_id.in_(their_deals),
    )


def for_organization(conn: Connection, organization_id: int) -> list[TimelineEntry]:
    require(conn, organizations, organization_id, "organization")
    its_contacts = select(contacts.c.id).where(contacts.c.organization_id == organization_id)
    its_deals = select(deals.c.id).where(deals.c.organization_id == organization_id)
    return _merge(
        conn,
        or_(activities.c.contact_id.in_(its_contacts), activities.c.deal_id.in_(its_deals)),
        stage_changes.c.deal_id.in_(its_deals),
    )


def recent(conn: Connection, limit: int) -> list[TimelineEntry]:
    """The latest entries across all records, up to now."""
    now = clock.now()
    return _merge(conn, activities.c.occurred_at <= now, stage_changes.c.changed_at <= now, limit)
