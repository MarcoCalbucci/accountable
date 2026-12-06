"""Contacts: the people we deal with. A lead is a contact with the lead status."""

from datetime import datetime

from sqlalchemy import ColumnElement, Connection, delete, func, insert, select, update

from accountable import clock
from accountable.db import activities, contacts, deals, organizations
from accountable.schemas import (
    Contact,
    ContactCounts,
    ContactCreate,
    ContactDetail,
    ContactList,
    ContactStatus,
    ContactUpdate,
    DeleteEffect,
    DeleteKept,
    DeleteRemoved,
)
from accountable.services import deals as deals_service
from accountable.services.links import check_links, require


def find(conn: Connection, *where: ColumnElement[bool]) -> list[Contact]:
    query = (
        select(contacts, organizations.c.name.label("organization_name"))
        .outerjoin(organizations, organizations.c.id == contacts.c.organization_id)
        .where(*where)
        .order_by(func.lower(contacts.c.name), contacts.c.id)
    )
    return [Contact(**row) for row in conn.execute(query).mappings()]


def list_all(conn: Connection, status: ContactStatus | None = None) -> ContactList:
    """The contacts with this status, or all of them. The counts always cover everyone."""
    query = select(contacts.c.status, func.count()).group_by(contacts.c.status)
    by_status = {name: count for name, count in conn.execute(query)}
    return ContactList(
        items=find(conn, *([contacts.c.status == status] if status else [])),
        counts=ContactCounts(
            all=sum(by_status.values()),
            lead=by_status.get("lead", 0),
            qualified=by_status.get("qualified", 0),
            customer=by_status.get("customer", 0),
        ),
    )


def get(conn: Connection, contact_id: int) -> ContactDetail:
    require(conn, contacts, contact_id, "contact")
    [contact] = find(conn, contacts.c.id == contact_id)
    return ContactDetail(**dict(contact), deals=deals_service.find(conn, deals.c.main_contact_id == contact_id))


def create(conn: Connection, data: ContactCreate, at: datetime | None = None) -> ContactDetail:
    values = data.model_dump()
    check_links(conn, values)
    at = at or clock.now()
    result = conn.execute(insert(contacts).values(**values, created_at=at, updated_at=at))
    return get(conn, result.inserted_primary_key[0])


def change(conn: Connection, contact_id: int, data: ContactUpdate) -> ContactDetail:
    require(conn, contacts, contact_id, "contact")
    values = data.model_dump(exclude_unset=True)
    check_links(conn, values)
    conn.execute(update(contacts).where(contacts.c.id == contact_id).values(**values, updated_at=clock.now()))
    return get(conn, contact_id)


def _remove(conn: Connection, contact_id: int, *, dry_run: bool) -> DeleteEffect:
    contact = require(conn, contacts, contact_id, "contact")
    deal_ids = conn.scalars(select(deals.c.id).where(deals.c.main_contact_id == contact_id)).all()
    query = select(activities.c.id, activities.c.deal_id).where(activities.c.contact_id == contact_id)
    linked = conn.execute(query).all()
    kept = [row.id for row in linked if row.deal_id is not None]
    removed = [row.id for row in linked if row.deal_id is None]
    if not dry_run:
        conn.execute(delete(activities).where(activities.c.id.in_(removed)))
        conn.execute(update(activities).where(activities.c.id.in_(kept)).values(contact_id=None))
        conn.execute(update(deals).where(deals.c.id.in_(deal_ids)).values(main_contact_id=None))
        conn.execute(delete(contacts).where(contacts.c.id == contact_id))
    return DeleteEffect(
        name=contact["name"],
        kept=DeleteKept(deals=len(deal_ids), activities=len(kept)),
        deleted=DeleteRemoved(activities=len(removed)),
    )


def delete_preview(conn: Connection, contact_id: int) -> DeleteEffect:
    return _remove(conn, contact_id, dry_run=True)


def remove(conn: Connection, contact_id: int) -> DeleteEffect:
    return _remove(conn, contact_id, dry_run=False)
