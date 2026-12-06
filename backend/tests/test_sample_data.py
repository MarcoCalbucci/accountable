from datetime import date, timedelta

import pytest
from sqlalchemy import func, select

from accountable import clock, db, seed
from accountable.services import contacts, dashboard, deals, organizations
from accountable.stages import OPEN_STAGES, STAGES

EDGE_DAYS = ["2026-12-06", "2026-12-01", "2026-12-31", "2027-01-01", "2028-02-29", "2027-03-31", "2027-03-01"]


def dump() -> dict[str, list[tuple]]:
    with db.transaction() as conn:
        return {table.name: [tuple(row) for row in conn.execute(select(table))] for table in db.metadata.sorted_tables}


@pytest.fixture(params=EDGE_DAYS)
def today(request, monkeypatch) -> date:
    monkeypatch.setenv("ACCOUNTABLE_TODAY", request.param)
    seed.reset()
    return date.fromisoformat(request.param)


@pytest.fixture
def sample(today):
    with db.transaction() as conn:
        yield conn


def test_sizes(sample):
    sizes = {
        table.name: sample.scalar(select(func.count()).select_from(table))
        for table in (db.organizations, db.contacts, db.deals, db.activities)
    }
    assert sizes == {"organizations": 15, "contacts": 40, "deals": 30, "activities": 80}
    assert len({item.industry for item in organizations.list_all(sample)}) >= 6


def test_every_status_and_stage(sample):
    people = contacts.list_all(sample)
    assert min(people.counts.lead, people.counts.qualified, people.counts.customer) > 0
    all_deals = deals.list_all(sample)
    assert {deal.stage for deal in all_deals} == {stage.key for stage in STAGES}
    assert any(deal.organization_id is None for deal in all_deals)
    assert any(person.organization_id is None for person in people.items)
    assert sum(deal.set_by_hand for deal in all_deals) == 2


def test_months_and_late_deals(sample, today):
    figures = dashboard.get(sample)
    assert all(month.won >= 1 for month in figures.months)
    assert sum(month.revenue for month in figures.months[3:]) > sum(month.revenue for month in figures.months[:3])
    assert figures.lost_count == 4
    assert 3 <= figures.open_pipeline.late_count <= 4
    assert any(deal.close_date > today for deal in deals.list_all(sample) if deal.stage in OPEN_STAGES)


def test_follow_ups(sample, today):
    follow_ups = dashboard.get(sample).follow_ups
    assert len(follow_ups.overdue) == 3
    dates = [entry.follow_up_date for entry in follow_ups.due_soon]
    assert dates.count(today) == 1
    assert len(dates) == 4
    later = select(func.count()).where(db.activities.c.follow_up_date > today + timedelta(days=14))
    done = select(func.count()).where(db.activities.c.follow_up_done)
    assert sample.scalar(later) > 0
    assert sample.scalar(done) > 0


def test_won_deals_have_customers(sample):
    status = {person.id: person.status for person in contacts.list_all(sample).items}
    assert {status[deal.main_contact_id] for deal in deals.list_all(sample) if deal.stage == "won"} == {"customer"}


def test_funnel_never_grows(sample):
    funnel = dashboard.get(sample).funnel
    assert [step.count for step in funnel] == sorted((step.count for step in funnel), reverse=True)
    assert [step.value for step in funnel] == sorted((step.value for step in funnel), reverse=True)


def test_nothing_happened_in_the_future(sample, today):
    start_of_today = clock.from_local(clock.datetime.combine(today, clock.datetime.min.time()))
    soon_after_midnight = start_of_today + timedelta(minutes=2)
    assert sample.scalar(select(func.max(db.activities.c.occurred_at))) < soon_after_midnight
    assert sample.scalar(select(func.max(db.stage_changes.c.changed_at))) < soon_after_midnight


def test_history_is_in_order(sample):
    query = select(db.stage_changes).order_by(db.stage_changes.c.deal_id, db.stage_changes.c.id)
    previous = None
    for change in sample.execute(query):
        if change.from_stage is not None:
            assert (previous.deal_id, previous.to_stage) == (change.deal_id, change.from_stage)
            assert previous.changed_at < change.changed_at
        previous = change


def test_the_same_day_gives_the_same_data(today):
    first = dump()
    seed.reset()
    assert dump() == first
