from datetime import date, timedelta

import pytest

import make
from accountable.errors import InvalidFields
from accountable.schemas import DealMove, DealUpdate
from accountable.services import contacts, deals, timeline
from conftest import TODAY

EARLIER = date(2026, 10, 1)


def update(conn, deal, **values):
    return deals.change(conn, deal.id, DealUpdate(**values))


def test_takes_the_new_stages_probability(conn):
    deal = make.deal(conn, probability=40)
    assert deal.set_by_hand
    moved = update(conn, deal, stage="negotiation")
    assert (moved.probability, moved.set_by_hand, moved.stage_changed) == (75, False, True)


def test_records_the_change(conn):
    deal = make.deal(conn, stage="proposal", at=make.moment(12, 1))
    update(conn, deal, stage="negotiation")
    assert [entry.description for entry in timeline.for_deal(conn, deal.id)] == [
        "Moved from Proposal to Negotiation",
        "Created at Proposal",
    ]


def test_saving_the_same_stage_records_nothing(conn):
    deal = make.deal(conn)
    saved = update(conn, deal, stage="new", name="Renamed")
    assert not saved.stage_changed
    assert len(timeline.for_deal(conn, deal.id)) == 1


def test_won_and_lost_close_today(conn):
    for stage in ("won", "lost"):
        deal = make.deal(conn, close_date=EARLIER)
        assert update(conn, deal, stage=stage).close_date == TODAY
    # Even when the form sends its old date along with the stage.
    deal = make.deal(conn, close_date=EARLIER)
    assert update(conn, deal, stage="won", close_date=EARLIER).close_date == TODAY


def test_open_stages_leave_the_close_date(conn):
    deal = make.deal(conn, close_date=EARLIER)
    assert update(conn, deal, stage="proposal").close_date == EARLIER


def test_won_makes_the_contact_a_customer(conn):
    jane = make.contact(conn)
    deal = make.deal(conn, main_contact_id=jane.id)
    assert update(conn, deal, stage="won").new_customer == "Jane Park"
    assert contacts.get(conn, jane.id).status == "customer"
    again = make.deal(conn, main_contact_id=jane.id)
    assert update(conn, again, stage="won").new_customer is None


def test_won_uses_the_contact_saved_with_it(conn):
    jane, sam = make.contact(conn), make.contact(conn, "Sam Ortega")
    deal = make.deal(conn, main_contact_id=jane.id)
    assert update(conn, deal, stage="won", main_contact_id=sam.id).new_customer == "Sam Ortega"
    assert contacts.get(conn, jane.id).status == "lead"


def test_lost_leaves_the_contact(conn):
    jane = make.contact(conn)
    update(conn, make.deal(conn, main_contact_id=jane.id), stage="lost")
    assert contacts.get(conn, jane.id).status == "lead"


def test_reopening_keeps_the_close_date_and_the_customer(conn):
    jane = make.contact(conn)
    deal = make.deal(conn, main_contact_id=jane.id)
    update(conn, deal, stage="won")
    update(conn, deal, close_date=EARLIER)
    reopened = update(conn, deal, stage="proposal")
    assert (reopened.close_date, reopened.probability) == (EARLIER, 50)
    assert contacts.get(conn, jane.id).status == "customer"


def test_probability_set_by_hand_is_kept_until_the_stage_changes(conn):
    deal = make.deal(conn, stage="proposal")
    make.deal(conn, "Another", stage="proposal")
    assert update(conn, deal, probability=60).set_by_hand
    assert update(conn, deal, name="Renamed").probability == 60
    assert deals.move(conn, deal.id, DealMove(stage="proposal", index=0)).probability == 60
    assert deals.move(conn, deal.id, DealMove(stage="qualified", index=0)).probability == 25


def test_probability_saved_with_the_stage_is_kept(conn):
    saved = update(conn, make.deal(conn), stage="negotiation", probability=90)
    assert (saved.probability, saved.set_by_hand) == (90, True)


def test_closed_deals_have_a_fixed_probability_and_a_close_date(conn):
    deal = make.deal(conn, stage="won", probability=40)
    assert deal.probability == 100
    assert update(conn, deal, probability=40).probability == 100
    assert update(conn, deal, close_date=None).close_date == TODAY


def test_creating_at_won(conn):
    jane = make.contact(conn)
    deal = make.deal(conn, stage="won", main_contact_id=jane.id)
    assert (deal.close_date, deal.new_customer) == (TODAY, "Jane Park")
    assert contacts.get(conn, jane.id).status == "customer"
    assert timeline.for_deal(conn, deal.id)[0].description == "Created at Won"
    assert make.deal(conn, stage="lost", close_date=EARLIER).close_date == EARLIER


def test_goes_to_the_top_of_its_new_column(conn):
    make.deal(conn, "There", stage="proposal")
    make.deal(conn, "Stays")
    update(conn, make.deal(conn, "Moves"), stage="proposal")
    assert make.column(conn, "proposal") == ["Moves", "There"]
    assert make.column(conn, "new") == ["Stays"]


def test_a_closed_deal_cannot_close_after_today(conn):
    tomorrow = TODAY + timedelta(days=1)
    with pytest.raises(InvalidFields) as error:
        make.deal(conn, stage="won", close_date=tomorrow)
    assert list(error.value.fields) == ["close_date"]
    won = make.deal(conn, stage="won", close_date=TODAY)
    with pytest.raises(InvalidFields):
        update(conn, won, close_date=tomorrow)
    # An open deal's expected date can be later. Winning the deal replaces it with today.
    expected = make.deal(conn, close_date=tomorrow)
    assert update(conn, expected, stage="won").close_date == TODAY
