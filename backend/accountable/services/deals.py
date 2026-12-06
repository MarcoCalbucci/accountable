"""Deals, and the rules for moving them through the pipeline."""

from collections.abc import Iterable
from datetime import date, datetime

from sqlalchemy import ColumnElement, Connection, delete, insert, select, update

from accountable import clock
from accountable.db import activities, contacts, deals, organizations, stage_changes
from accountable.errors import InvalidFields
from accountable.schemas import (
    Deal,
    DealChanged,
    DealCreate,
    DealMove,
    DealUpdate,
    DeleteEffect,
    DeleteKept,
    DeleteRemoved,
)
from accountable.services.links import check_links, require
from accountable.stages import BY_KEY


def _round_percent(value_times_percent: int) -> int:
    """Whole dollars, with halves going up. The board's instant totals do the same sum."""
    return (value_times_percent + 50) // 100


def expected_revenue(items: Iterable[Deal]) -> int:
    """Value times probability, added up, then rounded once at the end."""
    return _round_percent(sum(deal.value * deal.probability for deal in items))


def days_late(stage: str, close_date: date | None, today: date) -> int:
    """0 when the deal isn't late: it's closed, undated, or due today or later."""
    if not BY_KEY[stage].open or close_date is None:
        return 0
    return max((today - close_date).days, 0)


def _to_deal(row: dict, today: date) -> Deal:
    stage = BY_KEY[row["stage"]]
    return Deal(
        **row,
        set_by_hand=stage.open and row["probability"] != stage.probability,
        expected_revenue=_round_percent(row["value"] * row["probability"]),
        days_late=days_late(stage.key, row["close_date"], today),
        recently_closed=not stage.open and clock.in_last_six_months(row["close_date"], today),
    )


def find(conn: Connection, *where: ColumnElement[bool]) -> list[Deal]:
    """Deals by close date, soonest first, undated last."""
    query = (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("main_contact_name"),
        )
        .outerjoin(organizations, organizations.c.id == deals.c.organization_id)
        .outerjoin(contacts, contacts.c.id == deals.c.main_contact_id)
        .where(*where)
        .order_by(deals.c.close_date.nulls_last(), deals.c.id)
    )
    today = clock.today()
    return [_to_deal(dict(row), today) for row in conn.execute(query).mappings()]


def list_all(conn: Connection) -> list[Deal]:
    return find(conn)


def get(conn: Connection, deal_id: int) -> Deal:
    require(conn, deals, deal_id, "deal")
    return find(conn, deals.c.id == deal_id)[0]


def _column(conn: Connection, stage: str, without: int | None = None) -> list[int]:
    """The ids of a pipeline column's deals, top to bottom."""
    ids = conn.scalars(select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id))
    return [deal_id for deal_id in ids if deal_id != without]


def _renumber(conn: Connection, ids: list[int]) -> None:
    for position, deal_id in enumerate(ids):
        conn.execute(update(deals).where(deals.c.id == deal_id).values(position=position))


def _place(conn: Connection, deal_id: int, stage: str, index: int) -> None:
    """Put a deal at an index in its column. An index past the end means the bottom."""
    ids = _column(conn, stage, without=deal_id)
    ids.insert(index, deal_id)
    _renumber(conn, ids)


def _make_customer(conn: Connection, contact_id: int | None, at: datetime) -> str | None:
    """Make a won deal's main contact a customer. Returns their name if they weren't one yet."""
    if contact_id is None:
        return None
    contact = require(conn, contacts, contact_id, "contact")
    if contact["status"] == "customer":
        return None
    conn.execute(update(contacts).where(contacts.c.id == contact_id).values(status="customer", updated_at=at))
    return contact["name"]


def _check_close_date(deal: Deal) -> Deal:
    """Once a deal is closed, its close date is when that happened. A later one would hide it from the dashboard."""
    if not BY_KEY[deal.stage].open and deal.close_date and deal.close_date > clock.today():
        raise InvalidFields({"close_date": "A won or lost deal can't close after today."})
    return deal


def create(conn: Connection, data: DealCreate, at: datetime | None = None) -> DealChanged:
    values = data.model_dump()
    check_links(conn, values)
    at = at or clock.now()
    stage = BY_KEY[data.stage]
    if data.probability is None or not stage.open:
        values["probability"] = stage.probability
    if not stage.open and data.close_date is None:
        values["close_date"] = clock.to_local(at).date()
    result = conn.execute(insert(deals).values(**values, position=0, created_at=at, updated_at=at))
    deal_id = result.inserted_primary_key[0]
    _place(conn, deal_id, stage.key, 0)
    conn.execute(insert(stage_changes).values(deal_id=deal_id, from_stage=None, to_stage=stage.key, changed_at=at))
    new_customer = _make_customer(conn, data.main_contact_id, at) if stage.key == "won" else None
    deal = _check_close_date(get(conn, deal_id))
    return DealChanged(**dict(deal), stage_changed=False, new_customer=new_customer)


def change_stage(
    conn: Connection, deal_id: int, to_stage: str, *, index: int = 0, at: datetime | None = None
) -> str | None:
    """The only way a deal's stage changes, wherever the change is made.

    The deal goes to the top of its new column unless it's given a place there.
    Returns the name of the main contact if winning the deal made them a customer.
    """
    deal = require(conn, deals, deal_id, "deal")
    from_stage = deal["stage"]
    if from_stage == to_stage:
        return None
    at = at or clock.now()
    stage = BY_KEY[to_stage]
    values: dict = {"stage": to_stage, "probability": stage.probability, "updated_at": at}
    if not stage.open:
        values["close_date"] = clock.to_local(at).date()
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    _renumber(conn, _column(conn, from_stage))
    _place(conn, deal_id, to_stage, index)
    conn.execute(insert(stage_changes).values(deal_id=deal_id, from_stage=from_stage, to_stage=to_stage, changed_at=at))
    return _make_customer(conn, deal["main_contact_id"], at) if to_stage == "won" else None


def change(conn: Connection, deal_id: int, data: DealUpdate, at: datetime | None = None) -> DealChanged:
    before = require(conn, deals, deal_id, "deal")
    values = data.model_dump(exclude_unset=True)
    check_links(conn, values)
    at = at or clock.now()
    to_stage = BY_KEY[values.pop("stage", before["stage"])]
    probability = values.pop("probability", None)

    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values, updated_at=at))
    new_customer = change_stage(conn, deal_id, to_stage.key, at=at)

    # After the stage, because what the user saves replaces the stage's usual probability.
    if probability is not None and to_stage.open:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(probability=probability))
    # A closed deal always has a close date, or it would drop out of the board and the dashboard.
    if not to_stage.open:
        conn.execute(
            update(deals).where(deals.c.id == deal_id, deals.c.close_date.is_(None)).values(close_date=clock.today())
        )
    deal = _check_close_date(get(conn, deal_id))
    return DealChanged(**dict(deal), stage_changed=to_stage.key != before["stage"], new_customer=new_customer)


def move(conn: Connection, deal_id: int, data: DealMove) -> DealChanged:
    """Put a deal at a place on the board: in another column, or higher or lower in its own."""
    deal = require(conn, deals, deal_id, "deal")
    stage_changed = deal["stage"] != data.stage
    new_customer = None
    if stage_changed:
        new_customer = change_stage(conn, deal_id, data.stage, index=data.index)
    else:
        _place(conn, deal_id, data.stage, data.index)
    return DealChanged(**dict(get(conn, deal_id)), stage_changed=stage_changed, new_customer=new_customer)


def _remove(conn: Connection, deal_id: int, *, dry_run: bool) -> DeleteEffect:
    deal = require(conn, deals, deal_id, "deal")
    linked = conn.execute(select(activities.c.id, activities.c.contact_id).where(activities.c.deal_id == deal_id)).all()
    kept = [row.id for row in linked if row.contact_id is not None]
    removed = [row.id for row in linked if row.contact_id is None]
    changes = conn.scalars(select(stage_changes.c.id).where(stage_changes.c.deal_id == deal_id)).all()
    if not dry_run:
        conn.execute(delete(activities).where(activities.c.id.in_(removed)))
        conn.execute(update(activities).where(activities.c.id.in_(kept)).values(deal_id=None))
        conn.execute(delete(stage_changes).where(stage_changes.c.id.in_(changes)))
        conn.execute(delete(deals).where(deals.c.id == deal_id))
        _renumber(conn, _column(conn, deal["stage"]))
    return DeleteEffect(
        name=deal["name"],
        kept=DeleteKept(activities=len(kept)),
        deleted=DeleteRemoved(activities=len(removed), stage_changes=len(changes)),
    )


def delete_preview(conn: Connection, deal_id: int) -> DeleteEffect:
    return _remove(conn, deal_id, dry_run=True)


def remove(conn: Connection, deal_id: int) -> DeleteEffect:
    return _remove(conn, deal_id, dry_run=False)
