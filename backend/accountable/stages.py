"""The six pipeline stages, in order."""

from collections.abc import Iterable
from dataclasses import dataclass
from typing import Literal

StageKey = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]


@dataclass(frozen=True)
class Stage:
    key: str
    name: str
    probability: int
    open: bool


STAGES = (
    Stage("new", "New", 10, True),
    Stage("qualified", "Qualified", 25, True),
    Stage("proposal", "Proposal", 50, True),
    Stage("negotiation", "Negotiation", 75, True),
    Stage("won", "Won", 100, False),
    Stage("lost", "Lost", 0, False),
)
BY_KEY = {stage.key: stage for stage in STAGES}
OPEN_STAGES = tuple(stage.key for stage in STAGES if stage.open)
CLOSED_STAGES = tuple(stage.key for stage in STAGES if not stage.open)
FUNNEL_STAGES = (*OPEN_STAGES, "won")


def stages_reached(visited: Iterable[str]) -> tuple[str, ...]:
    """The funnel stages a deal counts towards, given every stage in its history.

    It counts from the first stage it was in to the furthest one it reached, including any
    it skipped on the way. Lost isn't a step forward, so a lost deal counts up to where it got.
    """
    steps = [FUNNEL_STAGES.index(stage) for stage in visited if stage in FUNNEL_STAGES]
    return FUNNEL_STAGES[min(steps) : max(steps) + 1] if steps else ()


def describe_change(from_stage: str | None, to_stage: str) -> str:
    to_name = BY_KEY[to_stage].name
    return f"Moved from {BY_KEY[from_stage].name} to {to_name}" if from_stage else f"Created at {to_name}"
