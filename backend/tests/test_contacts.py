import pytest
from pydantic import ValidationError
from sqlalchemy import select

import make
from accountable import db
from accountable.errors import InvalidFields
from accountable.schemas import ContactCreate, ContactUpdate
from accountable.services import contacts, deals


def test_new_contacts_are_leads(conn):
    assert make.contact(conn).status == "lead"


def test_update_and_organization_name(conn):
    acme = make.organization(conn)
    jane = make.contact(conn, phone="555 0100")
    changed = contacts.change(conn, jane.id, ContactUpdate(organization_id=acme.id, status="qualified"))
    assert (changed.organization_name, changed.status, changed.phone) == ("Acme Freight", "qualified", "555 0100")


def test_unknown_organization_is_refused(conn):
    with pytest.raises(InvalidFields) as error:
        make.contact(conn, organization_id=999)
    assert "organization_id" in error.value.fields


def test_status_filter_and_counts(conn):
    for name, status in [("Ann", "lead"), ("Bob", "lead"), ("Cat", "customer")]:
        make.contact(conn, name, status=status)
    everyone = contacts.list_all(conn)
    assert [item.name for item in everyone.items] == ["Ann", "Bob", "Cat"]
    leads = contacts.list_all(conn, "lead")
    assert [item.name for item in leads.items] == ["Ann", "Bob"]
    assert leads.counts == everyone.counts
    assert leads.counts.model_dump() == {"all": 3, "lead": 2, "qualified": 0, "customer": 1}


@pytest.mark.parametrize("email", ["jane", "jane@", "@acme.com", "jane@acme", "jane park@acme.com", "a@b..com"])
def test_bad_emails_are_refused(email):
    with pytest.raises(ValidationError, match="Enter an email address"):
        ContactCreate(name="Jane", email=email)


@pytest.mark.parametrize(("email", "saved"), [("jane.park@acme.co.uk", "jane.park@acme.co.uk"), ("  ", None), (None, None)])
def test_good_emails_are_kept(email, saved):
    assert ContactCreate(name="Jane", email=email).email == saved


def test_delete_keeps_deals_and_their_activities(conn):
    jane = make.contact(conn)
    renewal = make.deal(conn, main_contact_id=jane.id)
    make.activity(conn, "Only Jane", contact_id=jane.id)
    make.activity(conn, "Both", contact_id=jane.id, deal_id=renewal.id)
    make.activity(conn, "Only the deal", deal_id=renewal.id)
    contacts.remove(conn, jane.id)
    assert deals.get(conn, renewal.id).main_contact_id is None
    left = conn.execute(select(db.activities.c.description, db.activities.c.contact_id).order_by(db.activities.c.id)).all()
    assert [tuple(row) for row in left] == [("Both", None), ("Only the deal", None)]
