"""Activities: notes, calls and emails, with their follow-ups."""

from datetime import datetime

from sqlalchemy import Connection, delete, insert, update

from accountable import clock
from accountable.db import activities
from accountable.errors import InvalidFields
from accountable.schemas import ActivityCreate, ActivityUpdate, TimelineEntry
from accountable.services import timeline
from accountable.services.links import check_links, require


def _check(conn: Connection, activity: dict) -> None:
    if activity["contact_id"] is None and activity["deal_id"] is None:
        raise InvalidFields({"contact_id": "Choose a contact or a deal."})
    check_links(conn, activity)


def get(conn: Connection, activity_id: int) -> TimelineEntry:
    require(conn, activities, activity_id, "activity")
    return timeline.activity_entries(conn, timeline.activity_query().where(activities.c.id == activity_id))[0]


def create(conn: Connection, data: ActivityCreate, at: datetime | None = None) -> TimelineEntry:
    values = data.model_dump()
    _check(conn, values)
    at = at or clock.now()
    values["occurred_at"] = data.occurred_at or at
    values["follow_up_done"] = data.follow_up_done and data.follow_up_date is not None
    result = conn.execute(insert(activities).values(**values, created_at=at, updated_at=at))
    return get(conn, result.inserted_primary_key[0])


def change(conn: Connection, activity_id: int, data: ActivityUpdate) -> TimelineEntry:
    """Edit an activity, or mark its follow-up done or not done."""
    values = data.model_dump(exclude_unset=True)
    after = require(conn, activities, activity_id, "activity") | values
    _check(conn, after)
    if after["follow_up_date"] is None:
        values["follow_up_done"] = False
    conn.execute(update(activities).where(activities.c.id == activity_id).values(**values, updated_at=clock.now()))
    return get(conn, activity_id)


def remove(conn: Connection, activity_id: int) -> None:
    require(conn, activities, activity_id, "activity")
    conn.execute(delete(activities).where(activities.c.id == activity_id))
