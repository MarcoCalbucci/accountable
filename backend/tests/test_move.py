import pytest

import make
from accountable.schemas import DealMove
from accountable.services import deals


@pytest.fixture
def board(conn):
    """New holds A, B, C and D, top to bottom. Proposal holds X and Y."""
    ids = {name: make.deal(conn, name).id for name in "DCBA"}
    ids |= {name: make.deal(conn, name, stage="proposal").id for name in "YX"}

    def move(name: str, stage: str, index: int) -> tuple[str, str]:
        deals.move(conn, ids[name], DealMove(stage=stage, index=index))
        return "".join(make.column(conn, "new")), "".join(make.column(conn, "proposal"))

    return move


@pytest.mark.parametrize(
    ("name", "stage", "index", "expected"),
    [
        ("A", "new", 2, ("BCAD", "XY")),
        ("D", "new", 1, ("ADBC", "XY")),
        ("C", "new", 0, ("CABD", "XY")),
        ("A", "new", 3, ("BCDA", "XY")),
        ("B", "new", 1, ("ABCD", "XY")),
        ("B", "proposal", 0, ("ACD", "BXY")),
        ("B", "proposal", 1, ("ACD", "XBY")),
        ("B", "proposal", 2, ("ACD", "XYB")),
        ("B", "proposal", 99, ("ACD", "XYB")),
    ],
)
def test_places(board, name, stage, index, expected):
    assert board(name, stage, index) == expected


def test_to_an_empty_column(conn, board):
    assert board("A", "negotiation", 0) == ("BCD", "XY")
    assert make.column(conn, "negotiation") == ["A"]


def test_only_another_column_counts_as_a_stage_change(conn):
    deal = make.deal(conn)
    assert not deals.move(conn, deal.id, DealMove(stage="new", index=0)).stage_changed
    assert deals.move(conn, deal.id, DealMove(stage="won", index=0)).stage_changed


def test_deleting_closes_the_gap(conn, board):
    deals.remove(conn, next(deal.id for deal in deals.list_all(conn) if deal.name == "B"))
    assert make.column(conn, "new") == ["A", "C", "D"]
