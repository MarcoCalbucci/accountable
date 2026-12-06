from fastapi import APIRouter

from accountable.db import transaction
from accountable.routes.params import RecordId
from accountable.schemas import (
    DeleteEffect,
    Organization,
    OrganizationCreate,
    OrganizationDetail,
    OrganizationUpdate,
    TimelineEntry,
)
from accountable.services import organizations, timeline

router = APIRouter(prefix="/organizations", tags=["organizations"])


@router.get("")
def list_organizations() -> list[Organization]:
    with transaction() as conn:
        return organizations.list_all(conn)


@router.post("", status_code=201)
def create_organization(data: OrganizationCreate) -> OrganizationDetail:
    with transaction() as conn:
        return organizations.create(conn, data)


@router.get("/{record_id}")
def get_organization(record_id: RecordId) -> OrganizationDetail:
    with transaction() as conn:
        return organizations.get(conn, record_id)


@router.patch("/{record_id}")
def update_organization(record_id: RecordId, data: OrganizationUpdate) -> OrganizationDetail:
    with transaction() as conn:
        return organizations.change(conn, record_id, data)


@router.get("/{record_id}/delete-preview")
def preview_delete_organization(record_id: RecordId) -> DeleteEffect:
    with transaction() as conn:
        return organizations.delete_preview(conn, record_id)


@router.delete("/{record_id}")
def delete_organization(record_id: RecordId) -> DeleteEffect:
    with transaction() as conn:
        return organizations.remove(conn, record_id)


@router.get("/{record_id}/timeline")
def get_organization_timeline(record_id: RecordId) -> list[TimelineEntry]:
    with transaction() as conn:
        return timeline.for_organization(conn, record_id)
