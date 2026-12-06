import make
from accountable.schemas import DealUpdate
from accountable.services import deals, timeline


def descriptions(entries):
    return [entry.description for entry in entries]


def test_a_deals_timeline_is_newest_first(conn):
    deal = make.deal(conn, at=make.moment(11, 1))
    make.activity(conn, "Later call", deal_id=deal.id, occurred_at=make.moment(11, 20))
    make.activity(conn, "Early call", deal_id=deal.id, occurred_at=make.moment(11, 5))
    deals.change_stage(conn, deal.id, "qualified", at=make.moment(11, 10))
    make.activity(conn, "Elsewhere", deal_id=make.deal(conn, "Other").id)
    assert descriptions(timeline.for_deal(conn, deal.id)) == [
        "Later call",
        "Moved from New to Qualified",
        "Early call",
        "Created at New",
    ]


def test_a_contacts_timeline_includes_their_deals(conn):
    jane = make.contact(conn)
    deal = make.deal(conn, main_contact_id=jane.id, at=make.moment(11, 1))
    make.activity(conn, "Hers", contact_id=jane.id, occurred_at=make.moment(11, 2))
    make.activity(conn, "The deal's", deal_id=deal.id, occurred_at=make.moment(11, 3))
    make.activity(conn, "Both", contact_id=jane.id, deal_id=deal.id, occurred_at=make.moment(11, 4))
    entries = timeline.for_contact(conn, jane.id)
    assert descriptions(entries) == ["Both", "The deal's", "Hers", "Created at New"]
    assert [entry.deal.name if entry.deal else None for entry in entries] == ["Renewal", "Renewal", None, "Renewal"]


def test_history_follows_a_new_main_contact(conn):
    jane, sam = make.contact(conn), make.contact(conn, "Sam Ortega")
    deal = make.deal(conn, main_contact_id=jane.id, at=make.moment(11, 1))
    make.activity(conn, "Call", deal_id=deal.id, occurred_at=make.moment(11, 3))
    deals.change(conn, deal.id, DealUpdate(main_contact_id=sam.id))
    assert timeline.for_contact(conn, jane.id) == []
    assert descriptions(timeline.for_contact(conn, sam.id)) == ["Call", "Created at New"]
    assert descriptions(timeline.for_deal(conn, deal.id)) == ["Call", "Created at New"]


def test_an_organizations_timeline_covers_its_contacts_and_deals(conn):
    acme = make.organization(conn)
    jane = make.contact(conn, organization_id=acme.id)
    deal = make.deal(conn, organization_id=acme.id, at=make.moment(11, 1))
    outsider = make.contact(conn, "Outsider")
    make.activity(conn, "Jane's", contact_id=jane.id, occurred_at=make.moment(11, 2))
    make.activity(conn, "The deal's", deal_id=deal.id, occurred_at=make.moment(11, 3))
    make.activity(conn, "Both", contact_id=jane.id, deal_id=deal.id, occurred_at=make.moment(11, 4))
    make.activity(conn, "Not theirs", contact_id=outsider.id)
    entries = timeline.for_organization(conn, acme.id)
    assert descriptions(entries) == ["Both", "The deal's", "Jane's", "Created at New"]
    assert entries[2].contact.name == "Jane Park"
