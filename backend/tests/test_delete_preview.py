"""For each row of the delete table in spec 1.3, the preview's counts are what the delete does."""

import pytest
from sqlalchemy import func, select

import make
from accountable import db
from accountable.services import contacts, deals, organizations


def count(conn, table) -> int:
    return conn.scalar(select(func.count()).select_from(table))


@pytest.fixture
def records(conn):
    acme = make.organization(conn)
    jane = make.contact(conn, organization_id=acme.id)
    make.contact(conn, "Sam Ortega", organization_id=acme.id)
    deal = make.deal(conn, organization_id=acme.id, main_contact_id=jane.id)
    deals.change_stage(conn, deal.id, "proposal")
    make.deal(conn, "Second", main_contact_id=jane.id)
    make.deal(conn, "Third", organization_id=acme.id)
    for _ in range(3):
        make.activity(conn, contact_id=jane.id)
    for _ in range(2):
        make.activity(conn, deal_id=deal.id)
    make.activity(conn, contact_id=jane.id, deal_id=deal.id)
    return {"organization": acme.id, "contact": jane.id, "deal": deal.id}


@pytest.mark.parametrize(
    ("kind", "service", "kept", "deleted"),
    [
        ("organization", organizations, {"contacts": 2, "deals": 2, "activities": 0}, {"activities": 0, "stage_changes": 0}),
        ("contact", contacts, {"contacts": 0, "deals": 2, "activities": 1}, {"activities": 3, "stage_changes": 0}),
        ("deal", deals, {"contacts": 0, "deals": 0, "activities": 1}, {"activities": 2, "stage_changes": 2}),
    ],
)
def test_preview_equals_delete(conn, records, kind, service, kept, deleted):
    tables = [db.organizations, db.contacts, db.deals, db.activities, db.stage_changes]
    before = {table.name: count(conn, table) for table in tables}

    preview = service.delete_preview(conn, records[kind])
    assert preview.kept.model_dump() == kept
    assert preview.deleted.model_dump() == deleted
    assert {table.name: count(conn, table) for table in tables} == before

    assert service.remove(conn, records[kind]) == preview
    gone = {table.name: before[table.name] - count(conn, table) for table in tables}
    expected = dict.fromkeys(before, 0) | deleted | {f"{kind}s": 1}
    assert gone == expected
