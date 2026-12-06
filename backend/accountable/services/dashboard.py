"""Every figure on the dashboard, in one call."""

from collections import defaultdict
from datetime import date, timedelta

from sqlalchemy import Connection, select

from accountable import clock
from accountable.db import activities, stage_changes
from accountable.schemas import Dashboard, Deal, FollowUps, FunnelStep, MonthTotal, OpenPipeline, OpenStageTotal
from accountable.services import deals as deals_service
from accountable.services import timeline
from accountable.stages import BY_KEY, FUNNEL_STAGES, OPEN_STAGES, stages_reached

RECENT_ENTRIES = 10
FOLLOW_UP_DAYS = 14


def _total(deals: list[Deal]) -> int:
    return sum(deal.value for deal in deals)


def _percent(part: int, whole: int) -> int:
    return (part * 200 + whole) // (whole * 2) if whole else 0


def _open_pipeline(open_deals: list[Deal]) -> OpenPipeline:
    late = [deal for deal in open_deals if deal.days_late]
    value = _total(open_deals)
    stages = []
    for stage in OPEN_STAGES:
        in_stage = [deal for deal in open_deals if deal.stage == stage]
        stage_value = _total(in_stage)
        stages.append(
            OpenStageTotal(stage=stage, count=len(in_stage), value=stage_value, share=_percent(stage_value, value))
        )
    return OpenPipeline(
        count=len(open_deals),
        value=value,
        expected_revenue=deals_service.expected_revenue(open_deals),
        late_count=len(late),
        late_value=_total(late),
        stages=stages,
    )


def _months(closed: list[Deal], today: date) -> list[MonthTotal]:
    months = []
    for first in clock.last_six_months(today):
        in_month = [deal for deal in closed if deal.close_date and deal.close_date.replace(day=1) == first]
        won = [deal for deal in in_month if deal.stage == "won"]
        months.append(MonthTotal(month=first, revenue=_total(won), won=len(won), lost=len(in_month) - len(won)))
    return months


def _funnel(conn: Connection, counted: list[Deal]) -> list[FunnelStep]:
    visited = defaultdict(list)
    for deal_id, stage in conn.execute(select(stage_changes.c.deal_id, stage_changes.c.to_stage)):
        visited[deal_id].append(stage)
    reached: dict[str, list[Deal]] = {stage: [] for stage in FUNNEL_STAGES}
    for deal in counted:
        for stage in stages_reached(visited[deal.id]):
            reached[stage].append(deal)
    first_value = _total(reached[FUNNEL_STAGES[0]])
    return [
        FunnelStep(
            stage=stage,
            count=len(deals),
            value=_total(deals),
            share=_percent(_total(deals), first_value) if first_value else None,
        )
        for stage, deals in reached.items()
    ]


def _follow_ups(conn: Connection, today: date) -> FollowUps:
    entries = timeline.activity_entries(
        conn,
        timeline.activity_query()
        .where(
            activities.c.follow_up_date <= today + timedelta(days=FOLLOW_UP_DAYS),
            activities.c.follow_up_done.is_(False),
        )
        .order_by(activities.c.follow_up_date, activities.c.id),
    )
    return FollowUps(
        overdue=[entry for entry in entries if entry.follow_up_days_late],
        due_soon=[entry for entry in entries if not entry.follow_up_days_late],
    )


def get(conn: Connection) -> Dashboard:
    today = clock.today()
    all_deals = deals_service.list_all(conn)
    open_deals = [deal for deal in all_deals if BY_KEY[deal.stage].open]
    closed = [deal for deal in all_deals if deal.recently_closed]
    months = _months(closed, today)
    return Dashboard(
        today=today,
        won_this_month=months[-1].revenue,
        change_from_last_month=months[-1].revenue - months[-2].revenue,
        won_value=sum(month.revenue for month in months),
        won_count=sum(month.won for month in months),
        lost_count=sum(month.lost for month in months),
        open_pipeline=_open_pipeline(open_deals),
        months=months,
        funnel=_funnel(conn, open_deals + closed),
        recent_activity=timeline.recent(conn, RECENT_ENTRIES),
        follow_ups=_follow_ups(conn, today),
    )
