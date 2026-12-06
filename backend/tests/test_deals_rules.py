import pytest
from pydantic import ValidationError

import make
from accountable.schemas import DealCreate, DealUpdate
from accountable.services import timeline


@pytest.mark.parametrize("values", [{"value": -1}, {"value": 1.5}, {"value": 1, "probability": -1}, {"value": 1, "probability": 101}, {}])
def test_limits(values):
    with pytest.raises(ValidationError):
        DealCreate(name="Renewal", **values)


@pytest.mark.parametrize("field", ["name", "value", "stage", "probability"])
def test_an_update_cannot_empty_a_required_field(field):
    with pytest.raises(ValidationError):
        DealUpdate(**{field: None})


def test_edges_are_allowed(conn):
    assert make.deal(conn, value=0, probability=0).probability == 0
    assert make.deal(conn, probability=100).probability == 100


def test_a_new_deal_starts_at_new_and_at_the_top(conn):
    make.deal(conn, "First")
    second = make.deal(conn, "Second")
    assert (second.stage, second.probability, second.position, second.set_by_hand) == ("new", 10, 0, False)
    assert make.column(conn, "new") == ["Second", "First"]


def test_a_new_deal_in_a_column_starts_at_its_stage(conn):
    make.deal(conn, "Earlier", stage="proposal")
    added = make.deal(conn, "Added", stage="proposal")
    assert (added.stage, added.probability) == ("proposal", 50)
    assert make.column(conn, "proposal") == ["Added", "Earlier"]
    assert [entry.description for entry in timeline.for_deal(conn, added.id)] == ["Created at Proposal"]


def test_expected_revenue_rounds_halves_up(conn):
    assert make.deal(conn, value=1250, probability=25).expected_revenue == 313
    assert make.deal(conn, value=50, probability=1).expected_revenue == 1
