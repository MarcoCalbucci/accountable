"""Organizations: the companies we do business with."""

from datetime import datetime

from sqlalchemy import ColumnElement, Connection, Select, case, delete, func, insert, select, update

from accountable import clock
from accountable.db import contacts, deals, organizations
from accountable.schemas import (
    DeleteEffect,
    DeleteKept,
    DeleteRemoved,
    Organization,
    OrganizationCreate,
    OrganizationDetail,
    OrganizationUpdate,
)
from accountable.services import contacts as contacts_service
from accountable.services import deals as deals_service
from accountable.services.links import require
from accountable.stages import OPEN_STAGES


def _select(*where: ColumnElement[bool]) -> Select:
    is_open = deals.c.stage.in_(OPEN_STAGES)
    deal_totals = (
        select(
            deals.c.organization_id,
            func.sum(case((is_open, 1), else_=0)).label("open_deal_count"),
            func.sum(case((is_open, deals.c.value), else_=0)).label("open_value"),
            func.sum(case((deals.c.stage == "won", deals.c.value), else_=0)).label("won_value"),
        )
        .group_by(deals.c.organization_id)
        .subquery()
    )
    contact_totals = (
        select(contacts.c.organization_id, func.count().label("contact_count"))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    totals = [
        contact_totals.c.contact_count,
        deal_totals.c.open_deal_count,
        deal_totals.c.open_value,
        deal_totals.c.won_value,
    ]
    return (
        select(organizations, *(func.coalesce(total, 0).label(total.name) for total in totals))
        .outerjoin(contact_totals, contact_totals.c.organization_id == organizations.c.id)
        .outerjoin(deal_totals, deal_totals.c.organization_id == organizations.c.id)
        .where(*where)
        .order_by(func.lower(organizations.c.name), organizations.c.id)
    )


def list_all(conn: Connection) -> list[Organization]:
    return [Organization(**row) for row in conn.execute(_select()).mappings()]


def get(conn: Connection, organization_id: int) -> OrganizationDetail:
    require(conn, organizations, organization_id, "organization")
    row = conn.execute(_select(organizations.c.id == organization_id)).mappings().one()
    return OrganizationDetail(
        **row,
        contacts=contacts_service.find(conn, contacts.c.organization_id == organization_id),
        deals=deals_service.find(conn, deals.c.organization_id == organization_id),
    )


def create(conn: Connection, data: OrganizationCreate, at: datetime | None = None) -> OrganizationDetail:
    at = at or clock.now()
    result = conn.execute(insert(organizations).values(**data.model_dump(), created_at=at, updated_at=at))
    return get(conn, result.inserted_primary_key[0])


def change(conn: Connection, organization_id: int, data: OrganizationUpdate) -> OrganizationDetail:
    require(conn, organizations, organization_id, "organization")
    values = data.model_dump(exclude_unset=True)
    conn.execute(
        update(organizations).where(organizations.c.id == organization_id).values(**values, updated_at=clock.now())
    )
    return get(conn, organization_id)


def _remove(conn: Connection, organization_id: int, *, dry_run: bool) -> DeleteEffect:
    organization = require(conn, organizations, organization_id, "organization")
    contact_ids = conn.scalars(select(contacts.c.id).where(contacts.c.organization_id == organization_id)).all()
    deal_ids = conn.scalars(select(deals.c.id).where(deals.c.organization_id == organization_id)).all()
    if not dry_run:
        conn.execute(update(contacts).where(contacts.c.id.in_(contact_ids)).values(organization_id=None))
        conn.execute(update(deals).where(deals.c.id.in_(deal_ids)).values(organization_id=None))
        conn.execute(delete(organizations).where(organizations.c.id == organization_id))
    return DeleteEffect(
        name=organization["name"],
        kept=DeleteKept(contacts=len(contact_ids), deals=len(deal_ids)),
        deleted=DeleteRemoved(),
    )


def delete_preview(conn: Connection, organization_id: int) -> DeleteEffect:
    return _remove(conn, organization_id, dry_run=True)


def remove(conn: Connection, organization_id: int) -> DeleteEffect:
    return _remove(conn, organization_id, dry_run=False)
