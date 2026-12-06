from datetime import date

import make
from accountable.services import dashboard, deals
from accountable.stages import stages_reached


def funnel(conn) -> dict[str, tuple[int, int, int | None]]:
    return {step.stage: (step.count, step.value, step.share) for step in dashboard.get(conn).funnel}


def counts(conn) -> list[int]:
    return [count for count, _, _ in funnel(conn).values()]


def test_counts_up_to_the_furthest_stage(conn):
    deal = make.deal(conn, value=100)
    deals.change_stage(conn, deal.id, "negotiation")
    deals.change_stage(conn, deal.id, "qualified")
    make.deal(conn, value=300)
    assert funnel(conn) == {
        "new": (2, 400, 100),
        "qualified": (1, 100, 25),
        "proposal": (1, 100, 25),
        "negotiation": (1, 100, 25),
        "won": (0, 0, 0),
    }


def test_a_deal_created_later_does_not_count_before(conn):
    deal = make.deal(conn, stage="proposal")
    assert counts(conn) == [0, 0, 1, 0, 0]
    deals.change_stage(conn, deal.id, "won")
    assert counts(conn) == [0, 0, 1, 1, 1]


def test_lost_deals_count_up_to_where_they_were_lost(conn):
    deal = make.deal(conn)
    deals.change_stage(conn, deal.id, "proposal")
    deals.change_stage(conn, deal.id, "lost")
    make.deal(conn, stage="lost")
    assert counts(conn) == [1, 1, 1, 0, 0]


def test_old_closed_deals_are_left_out(conn):
    make.deal(conn, stage="won", close_date=date(2026, 6, 30))
    assert counts(conn) == [0, 0, 0, 0, 0]
    make.deal(conn, stage="won", close_date=date(2026, 7, 1))
    assert counts(conn) == [0, 0, 0, 0, 1]


def test_a_reopened_deal_still_counts_as_won(conn):
    deal = make.deal(conn)
    deals.change_stage(conn, deal.id, "won")
    deals.change_stage(conn, deal.id, "qualified")
    assert counts(conn) == [1, 1, 1, 1, 1]


def test_stages_reached():
    assert stages_reached(["new", "won"]) == ("new", "qualified", "proposal", "negotiation", "won")
    assert stages_reached(["lost", "proposal"]) == ("proposal",)
    assert stages_reached(["lost"]) == ()
