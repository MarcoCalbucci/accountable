from fastapi import APIRouter

from accountable.db import transaction
from accountable.routes.params import RecordId
from accountable.schemas import ActivityCreate, ActivityUpdate, TimelineEntry
from accountable.services import activities

router = APIRouter(prefix="/activities", tags=["activities"])


@router.post("", status_code=201)
def log_activity(data: ActivityCreate) -> TimelineEntry:
    with transaction() as conn:
        return activities.create(conn, data)


@router.patch("/{record_id}")
def update_activity(record_id: RecordId, data: ActivityUpdate) -> TimelineEntry:
    with transaction() as conn:
        return activities.change(conn, record_id, data)


@router.delete("/{record_id}", status_code=204)
def delete_activity(record_id: RecordId) -> None:
    with transaction() as conn:
        activities.remove(conn, record_id)
