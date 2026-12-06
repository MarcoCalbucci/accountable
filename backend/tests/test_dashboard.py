from datetime import date, timedelta

import make
from accountable.services import dashboard, deals
from conftest import TODAY


def closed(conn, stage: str, value: int, close_date: date) -> None:
    make.deal(conn, value=value, stage=stage, close_date=close_date)


def test_empty(conn):
    figures = dashboard.get(conn)
    assert (figures.won_this_month, figures.change_from_last_month, figures.won_count) == (0, 0, 0)
    assert len(figures.months) == 6
    assert figures.open_pipeline.value == 0
    assert all(step.count == 0 and step.share is None for step in figures.funnel)
    assert figures.recent_activity == []


def test_months(conn):
    closed(conn, "won", 100, date(2026, 12, 1))
    closed(conn, "won", 50, date(2026, 12, 6))
    closed(conn, "won", 400, date(2026, 11, 30))
    closed(conn, "won", 30, date(2026, 7, 1))
    closed(conn, "won", 9_000, date(2026, 6, 30))  # before the six months
    closed(conn, "won", 9_000, date(2027, 1, 1))  # after this month
    closed(conn, "lost", 70, date(2026, 11, 2))
    closed(conn, "lost", 70, date(2026, 6, 30))

    figures = dashboard.get(conn)
    assert (figures.won_this_month, figures.change_from_last_month) == (150, -250)
    assert (figures.won_value, figures.won_count, figures.lost_count) == (580, 4, 1)
    assert [month.month for month in figures.months] == [date(2026, month, 1) for month in range(7, 13)]
    assert [month.revenue for month in figures.months] == [30, 0, 0, 0, 400, 150]
    assert [month.won for month in figures.months] == [1, 0, 0, 0, 1, 2]
    assert [month.lost for month in figures.months] == [0, 0, 0, 0, 1, 0]


def test_open_pipeline(conn):
    make.deal(conn, value=103, close_date=TODAY - timedelta(days=1))  # 10.3 expected
    make.deal(conn, value=103, close_date=TODAY)  # 10.3
    make.deal(conn, value=202, stage="proposal", probability=20, close_date=TODAY - timedelta(days=9))  # 40.4
    closed(conn, "won", 5_000, TODAY)
    pipeline = dashboard.get(conn).open_pipeline
    assert (pipeline.count, pipeline.value) == (3, 408)
    assert pipeline.expected_revenue == 61  # 61.0; rounding each deal first would give 60
    assert (pipeline.late_count, pipeline.late_value) == (2, 305)
    assert [(stage.stage, stage.count, stage.value, stage.share) for stage in pipeline.stages] == [
        ("new", 2, 206, 50),
        ("qualified", 0, 0, 0),
        ("proposal", 1, 202, 50),
        ("negotiation", 0, 0, 0),
    ]


def test_follow_ups(conn):
    jane = make.contact(conn)
    for offset in (-1, 15, 14, 0, -30, 3):
        make.activity(conn, str(offset), contact_id=jane.id, follow_up_date=TODAY + timedelta(days=offset))
    make.activity(conn, "done", contact_id=jane.id, follow_up_date=TODAY, follow_up_done=True)
    make.activity(conn, "none", contact_id=jane.id)
    follow_ups = dashboard.get(conn).follow_ups
    assert [entry.description for entry in follow_ups.overdue] == ["-30", "-1"]
    assert [entry.description for entry in follow_ups.due_soon] == ["0", "3", "14"]


def test_recent_activity(conn):
    deal = make.deal(conn, at=make.moment(11, 1))
    for day in range(2, 13):
        make.activity(conn, str(day), deal_id=deal.id, occurred_at=make.moment(11, day))
    make.activity(conn, "Planned", deal_id=deal.id, occurred_at=make.moment(12, 20))
    deals.change_stage(conn, deal.id, "qualified", at=make.moment(11, 11, hour=15))
    recent = [entry.description for entry in dashboard.get(conn).recent_activity]
    assert recent == ["12", "Moved from New to Qualified", "11", "10", "9", "8", "7", "6", "5", "4"]
