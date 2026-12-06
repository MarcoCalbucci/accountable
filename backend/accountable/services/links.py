"""Checks shared by the services: does a record exist, and do the records it links to?"""

from sqlalchemy import Connection, Table, select

from accountable.db import contacts, deals, organizations
from accountable.errors import InvalidFields, NotFound

_TARGETS: dict[str, tuple[Table, str]] = {
    "organization_id": (organizations, "organization"),
    "main_contact_id": (contacts, "contact"),
    "contact_id": (contacts, "contact"),
    "deal_id": (deals, "deal"),
}


def require(conn: Connection, table: Table, record_id: int, kind: str) -> dict:
    row = conn.execute(select(table).where(table.c.id == record_id)).mappings().first()
    if row is None:
        raise NotFound(kind)
    return dict(row)


def check_links(conn: Connection, values: dict) -> None:
    missing = {}
    for field, (table, kind) in _TARGETS.items():
        linked_id = values.get(field)
        if linked_id is not None and conn.scalar(select(table.c.id).where(table.c.id == linked_id)) is None:
            missing[field] = f"This {kind} doesn't exist any more. Choose another."
    if missing:
        raise InvalidFields(missing)
