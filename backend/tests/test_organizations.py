import pytest

import make
from accountable.errors import NotFound
from accountable.schemas import OrganizationUpdate
from accountable.services import contacts, deals, organizations


def test_create_and_update(conn):
    acme = make.organization(conn, website="acme.example", industry="Logistics", notes="Renews in December")
    changed = organizations.change(conn, acme.id, OrganizationUpdate(industry="Freight", notes=""))
    assert (changed.name, changed.website, changed.industry, changed.notes) == ("Acme Freight", "acme.example", "Freight", None)
    assert organizations.get(conn, acme.id) == changed


def test_list_has_counts_open_value_and_the_searched_fields(conn):
    acme = make.organization(conn, "acme freight", website="acme.example", industry="Logistics")
    make.organization(conn, "Zenith")
    make.organization(conn, "Brightwater")
    make.contact(conn, organization_id=acme.id)
    make.contact(conn, "Sam", organization_id=acme.id)
    make.deal(conn, value=100, organization_id=acme.id)
    make.deal(conn, value=20, stage="negotiation", organization_id=acme.id)
    make.deal(conn, value=3, stage="won", organization_id=acme.id)
    make.deal(conn, value=4, stage="lost", organization_id=acme.id)

    listed = organizations.list_all(conn)
    assert [item.name for item in listed] == ["acme freight", "Brightwater", "Zenith"]
    first = listed[0]
    assert (first.industry, first.website) == ("Logistics", "acme.example")
    assert (first.contact_count, first.open_deal_count, first.open_value, first.won_value) == (2, 2, 120, 3)
    assert (listed[1].contact_count, listed[1].open_deal_count, listed[1].open_value) == (0, 0, 0)


def test_get_has_its_contacts_and_deals(conn):
    acme = make.organization(conn)
    make.contact(conn, organization_id=acme.id)
    make.contact(conn, "Someone else")
    make.deal(conn, organization_id=acme.id)
    make.deal(conn, "Other deal")
    found = organizations.get(conn, acme.id)
    assert [item.name for item in found.contacts] == ["Jane Park"]
    assert [item.name for item in found.deals] == ["Renewal"]


def test_delete_keeps_contacts_and_deals(conn):
    acme = make.organization(conn)
    jane = make.contact(conn, organization_id=acme.id)
    renewal = make.deal(conn, organization_id=acme.id)
    organizations.remove(conn, acme.id)
    with pytest.raises(NotFound):
        organizations.get(conn, acme.id)
    assert contacts.get(conn, jane.id).organization_id is None
    assert deals.get(conn, renewal.id).organization_id is None
