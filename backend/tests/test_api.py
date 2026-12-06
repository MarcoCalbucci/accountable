from concurrent.futures import ThreadPoolExecutor

import pytest


def create(client, area: str, **values) -> dict:
    response = client.post(f"/api/{area}", json=values)
    assert response.status_code == 201, response.text
    return response.json()


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_meta(client):
    meta = client.get("/api/meta").json()
    assert meta["today"] == "2026-12-06"
    assert meta["now"].startswith("2026-12-06T")
    assert meta["now"].endswith("+01:00")
    assert [(stage["name"], stage["probability"], stage["open"]) for stage in meta["stages"]] == [
        ("New", 10, True),
        ("Qualified", 25, True),
        ("Proposal", 50, True),
        ("Negotiation", 75, True),
        ("Won", 100, False),
        ("Lost", 0, False),
    ]


@pytest.mark.parametrize(
    ("area", "values"),
    [("organizations", {"name": "Acme"}), ("contacts", {"name": "Jane"}), ("deals", {"name": "Renewal", "value": 5})],
)
def test_the_calls_every_area_shares(client, area, values):
    record = create(client, area, **values)
    url = f"/api/{area}/{record['id']}"
    assert client.get(url).json()["name"] == values["name"]
    listed = client.get(f"/api/{area}").json()
    assert [item["id"] for item in (listed["items"] if area == "contacts" else listed)] == [record["id"]]
    assert client.patch(url, json={"name": "Changed"}).json()["name"] == "Changed"
    assert isinstance(client.get(f"{url}/timeline").json(), list)
    preview = client.get(f"{url}/delete-preview").json()
    assert set(preview) == {"name", "kept", "deleted"}
    assert client.delete(url).json() == preview
    assert client.get(url).status_code == 404


@pytest.mark.parametrize("area", ["organizations", "contacts", "deals"])
def test_unknown_ids(client, area):
    url = f"/api/{area}/999"
    responses = [
        client.get(url),
        client.patch(url, json={"name": "X"}),
        client.delete(url),
        client.get(f"{url}/delete-preview"),
        client.get(f"{url}/timeline"),
    ]
    assert {response.status_code for response in responses} == {404}
    assert "doesn't exist" in responses[0].json()["detail"]


def test_unknown_deal_and_activity(client):
    assert client.post("/api/deals/999/move", json={"stage": "won", "index": 0}).status_code == 404
    assert client.patch("/api/activities/999", json={"description": "X"}).status_code == 404
    assert client.delete("/api/activities/999").status_code == 404


def test_contacts_by_status(client):
    create(client, "contacts", name="Ann")
    create(client, "contacts", name="Bob", status="customer")
    found = client.get("/api/contacts", params={"status": "customer"}).json()
    assert [item["name"] for item in found["items"]] == ["Bob"]
    assert found["counts"]["all"] == 2


def test_move(client):
    deal = create(client, "deals", name="Renewal", value=200)
    moved = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "index": 0}).json()
    assert (moved["stage"], moved["probability"], moved["close_date"], moved["recently_closed"]) == ("won", 100, "2026-12-06", True)
    assert client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "index": -1}).status_code == 422


def test_activities(client):
    deal = create(client, "deals", name="Renewal", value=200)
    logged = create(client, "activities", description="Called", type="call", deal_id=deal["id"], occurred_at="2026-12-05T14:30")
    assert logged["at"] == "2026-12-05T14:30:00+01:00"
    assert logged["deal"] == {"id": deal["id"], "name": "Renewal"}
    url = f"/api/activities/{logged['id']}"
    changed = client.patch(url, json={"follow_up_date": "2026-12-09", "follow_up_done": True}).json()
    assert changed["follow_up_done"] is True
    assert client.delete(url).status_code == 204


def test_dashboard(client):
    assert {"months", "funnel", "follow_ups", "recent_activity", "open_pipeline"} <= set(client.get("/api/dashboard").json())


@pytest.mark.parametrize(
    ("area", "values", "fields"),
    [
        ("organizations", {"name": "  "}, {"name": "This is required."}),
        ("contacts", {"email": "nope"}, {"name": "This is required.", "email": "Enter an email address such as name@company.com."}),
        ("contacts", {"name": "Jane", "status": "boss"}, {"status": "Choose one of the options."}),
        ("deals", {"name": "X", "value": -1, "probability": 101}, {"value": "Enter 0 or more.", "probability": "Enter 100 or less."}),
        ("deals", {"name": "X", "value": 1.5, "close_date": "soon"}, {"value": "Enter a whole number.", "close_date": "Enter a valid date."}),
        ("deals", {"name": "X", "value": 1, "close_date": "0026-12-06"}, {"close_date": "Enter a year between 2000 and 2100."}),
        ("activities", {"description": "Called"}, {"contact_id": "Choose a contact or a deal."}),
        ("deals", {"name": "X", "value": 1, "organization_id": 9}, {"organization_id": "This organization doesn't exist any more. Choose another."}),
    ],
)
def test_bad_input_names_each_field(client, area, values, fields):
    response = client.post(f"/api/{area}", json=values)
    assert response.status_code == 422
    assert response.json()["fields"] == fields


def test_moves_at_the_same_time_keep_the_column_in_order(client):
    ids = [client.post("/api/deals", json={"name": f"Deal {n}", "value": 1}).json()["id"] for n in range(8)]

    def move(deal_id: int) -> int:
        return client.post(f"/api/deals/{deal_id}/move", json={"stage": "proposal", "index": 0}).status_code

    with ThreadPoolExecutor(max_workers=8) as pool:
        assert list(pool.map(move, ids)) == [200] * 8
    moved = [deal for deal in client.get("/api/deals").json() if deal["stage"] == "proposal"]
    assert sorted(deal["position"] for deal in moved) == list(range(8))
