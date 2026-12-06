from datetime import date, datetime

import pytest

import make
from accountable.errors import InvalidFields, NotFound
from accountable.schemas import ActivityUpdate
from accountable.services import activities, deals, timeline


def update(conn, activity, **values):
    return activities.change(conn, activity.id, ActivityUpdate(**values))


def test_needs_a_contact_or_a_deal(conn):
    with pytest.raises(InvalidFields, match="Check"):
        make.activity(conn)
    jane = make.contact(conn)
    logged = make.activity(conn, contact_id=jane.id)
    with pytest.raises(InvalidFields):
        update(conn, logged, contact_id=None)
    deal = make.deal(conn)
    assert update(conn, logged, contact_id=None, deal_id=deal.id).contact is None


def test_unknown_links_are_refused(conn):
    with pytest.raises(InvalidFields) as error:
        make.activity(conn, deal_id=999)
    assert "deal_id" in error.value.fields


def test_edit(conn):
    logged = make.activity(conn, contact_id=make.contact(conn).id)
    assert logged.type == "note"
    changed = update(conn, logged, type="call", description="Spoke", occurred_at=datetime(2026, 12, 1, 9, 30))
    assert (changed.type, changed.description) == ("call", "Spoke")
    assert changed.model_dump(mode="json")["at"] == "2026-12-01T09:30:00+01:00"


def test_follow_up_done_and_not_done(conn):
    logged = make.activity(conn, contact_id=make.contact(conn).id, follow_up_date=date(2026, 12, 4))
    assert (logged.follow_up_done, logged.follow_up_days_late) == (False, 2)
    done = update(conn, logged, follow_up_done=True)
    assert (done.follow_up_done, done.follow_up_days_late) == (True, 0)
    assert update(conn, logged, follow_up_done=False).follow_up_days_late == 2


def test_done_needs_a_follow_up_date(conn):
    jane = make.contact(conn)
    assert not make.activity(conn, contact_id=jane.id, follow_up_done=True).follow_up_done
    logged = make.activity(conn, contact_id=jane.id, follow_up_date=date(2026, 12, 4), follow_up_done=True)
    assert not update(conn, logged, follow_up_date=None).follow_up_done


def test_delete(conn):
    logged = make.activity(conn, contact_id=make.contact(conn).id)
    activities.remove(conn, logged.id)
    with pytest.raises(NotFound):
        activities.get(conn, logged.id)


def test_deleting_a_deal_keeps_activities_also_on_a_contact(conn):
    jane = make.contact(conn)
    deal = make.deal(conn)
    make.activity(conn, "Both", contact_id=jane.id, deal_id=deal.id)
    make.activity(conn, "Only the deal", deal_id=deal.id)
    deals.remove(conn, deal.id)
    assert [(entry.description, entry.deal) for entry in timeline.for_contact(conn, jane.id)] == [("Both", None)]
