from fastapi import APIRouter

from accountable.db import transaction
from accountable.routes.params import RecordId
from accountable.schemas import Deal, DealChanged, DealCreate, DealMove, DealUpdate, DeleteEffect, TimelineEntry
from accountable.services import deals, timeline

router = APIRouter(prefix="/deals", tags=["deals"])


@router.get("")
def list_deals() -> list[Deal]:
    with transaction() as conn:
        return deals.list_all(conn)


@router.post("", status_code=201)
def create_deal(data: DealCreate) -> DealChanged:
    with transaction() as conn:
        return deals.create(conn, data)


@router.get("/{record_id}")
def get_deal(record_id: RecordId) -> Deal:
    with transaction() as conn:
        return deals.get(conn, record_id)


@router.patch("/{record_id}")
def update_deal(record_id: RecordId, data: DealUpdate) -> DealChanged:
    with transaction() as conn:
        return deals.change(conn, record_id, data)


@router.get("/{record_id}/delete-preview")
def preview_delete_deal(record_id: RecordId) -> DeleteEffect:
    with transaction() as conn:
        return deals.delete_preview(conn, record_id)


@router.delete("/{record_id}")
def delete_deal(record_id: RecordId) -> DeleteEffect:
    with transaction() as conn:
        return deals.remove(conn, record_id)


@router.get("/{record_id}/timeline")
def get_deal_timeline(record_id: RecordId) -> list[TimelineEntry]:
    with transaction() as conn:
        return timeline.for_deal(conn, record_id)


@router.post("/{record_id}/move")
def move_deal(record_id: RecordId, data: DealMove) -> DealChanged:
    with transaction() as conn:
        return deals.move(conn, record_id, data)
