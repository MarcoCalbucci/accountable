from fastapi import APIRouter

from accountable.db import transaction
from accountable.routes.params import RecordId
from accountable.schemas import (
    ContactCreate,
    ContactDetail,
    ContactList,
    ContactStatus,
    ContactUpdate,
    DeleteEffect,
    TimelineEntry,
)
from accountable.services import contacts, timeline

router = APIRouter(prefix="/contacts", tags=["contacts"])


@router.get("")
def list_contacts(status: ContactStatus | None = None) -> ContactList:
    with transaction() as conn:
        return contacts.list_all(conn, status)


@router.post("", status_code=201)
def create_contact(data: ContactCreate) -> ContactDetail:
    with transaction() as conn:
        return contacts.create(conn, data)


@router.get("/{record_id}")
def get_contact(record_id: RecordId) -> ContactDetail:
    with transaction() as conn:
        return contacts.get(conn, record_id)


@router.patch("/{record_id}")
def update_contact(record_id: RecordId, data: ContactUpdate) -> ContactDetail:
    with transaction() as conn:
        return contacts.change(conn, record_id, data)


@router.get("/{record_id}/delete-preview")
def preview_delete_contact(record_id: RecordId) -> DeleteEffect:
    with transaction() as conn:
        return contacts.delete_preview(conn, record_id)


@router.delete("/{record_id}")
def delete_contact(record_id: RecordId) -> DeleteEffect:
    with transaction() as conn:
        return contacts.remove(conn, record_id)


@router.get("/{record_id}/timeline")
def get_contact_timeline(record_id: RecordId) -> list[TimelineEntry]:
    with transaction() as conn:
        return timeline.for_contact(conn, record_id)
