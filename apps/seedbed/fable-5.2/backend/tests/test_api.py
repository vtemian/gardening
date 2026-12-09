from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.models import Check, Incident, Monitor, utcnow

from .helpers import FAIL, OK, make_monitor, record

VALID = {"name": "Website", "url": "https://example.com/", "interval_minutes": 5}


def create(client: TestClient, **overrides: object) -> dict[str, object]:
    response = client.post("/api/monitors", json=VALID | overrides)
    assert response.status_code == 201, response.text

    return response.json()


def test_create_and_list_monitor(client: TestClient) -> None:
    created = create(client)
    assert created["name"] == "Website"
    assert created["url"] == "https://example.com/"
    assert created["interval_minutes"] == 5
    assert created["status"] == "pending"
    assert created["paused"] is False
    assert created["uptime_24h"] is None
    assert client.get("/api/monitors").json() == [created]
    assert client.get(f"/api/monitors/{created['id']}").json() == created


@pytest.mark.parametrize(
    "overrides",
    [
        {"interval_minutes": 2},
        {"interval_minutes": 0},
        {"name": "   "},
        {"name": "x" * 101},
        {"url": "not a url"},
        {"url": "ftp://example.com"},
        {"url": "javascript:alert(1)"},
        {"url": "https://"},
    ],
)
def test_create_rejects_invalid_input(client: TestClient, overrides: dict[str, object]) -> None:
    assert client.post("/api/monitors", json=VALID | overrides).status_code == 422
    assert client.get("/api/monitors").json() == []


@pytest.mark.parametrize("interval", [1, 5, 15])
def test_allowed_intervals(client: TestClient, interval: int) -> None:
    assert create(client, interval_minutes=interval)["interval_minutes"] == interval


def test_update_monitor(client: TestClient) -> None:
    monitor = create(client)
    response = client.patch(
        f"/api/monitors/{monitor['id']}",
        json={"name": "Renamed", "url": "http://other.example.com/x", "interval_minutes": 15},
    )
    assert response.status_code == 200
    body = response.json()
    assert (body["name"], body["url"], body["interval_minutes"]) == (
        "Renamed",
        "http://other.example.com/x",
        15,
    )
    partially_updated = client.patch(f"/api/monitors/{monitor['id']}", json={"name": "Again"}).json()
    assert (partially_updated["name"], partially_updated["interval_minutes"]) == ("Again", 15)
    assert client.patch(f"/api/monitors/{monitor['id']}", json={"interval_minutes": 3}).status_code == 422


def test_shortening_the_interval_takes_effect_without_waiting_the_old_one(client: TestClient, session: Session) -> None:
    monitor = make_monitor(session, interval_minutes=15)
    now = utcnow()
    record(session, monitor, OK, now)
    monitor.next_check_at = now + timedelta(minutes=15)
    session.commit()
    client.patch(f"/api/monitors/{monitor.id}", json={"interval_minutes": 1})
    session.refresh(monitor)
    assert monitor.next_check_at == now + timedelta(minutes=1)


def test_pause_and_resume(client: TestClient) -> None:
    monitor = create(client)
    paused = client.post(f"/api/monitors/{monitor['id']}/pause").json()
    assert paused["paused"] is True and paused["status"] == "paused"
    pausing_again = client.post(f"/api/monitors/{monitor['id']}/pause")
    assert pausing_again.status_code == 200
    resumed = client.post(f"/api/monitors/{monitor['id']}/resume").json()
    assert resumed["paused"] is False and resumed["status"] == "pending"


def test_delete_monitor_removes_its_history(client: TestClient, session: Session) -> None:
    monitor = make_monitor(session)
    keep = make_monitor(session, name="keep")
    now = utcnow()

    for down_monitor in (monitor, keep):
        record(session, down_monitor, FAIL, now)
        record(session, down_monitor, FAIL, now)

    assert client.delete(f"/api/monitors/{monitor.id}").status_code == 204
    assert client.get(f"/api/monitors/{monitor.id}").status_code == 404
    session.expire_all()
    assert {check.monitor_id for check in session.exec(select(Check)).all()} == {keep.id}
    assert {incident.monitor_id for incident in session.exec(select(Incident)).all()} == {keep.id}
    assert [left.id for left in session.exec(select(Monitor)).all()] == [keep.id]


def test_unknown_monitor_is_404(client: TestClient) -> None:
    for method, path in [
        ("get", "/api/monitors/1"),
        ("patch", "/api/monitors/1"),
        ("delete", "/api/monitors/1"),
        ("post", "/api/monitors/1/pause"),
        ("post", "/api/monitors/1/resume"),
        ("get", "/api/monitors/1/checks"),
        ("get", "/api/monitors/1/incidents"),
    ]:
        kwargs = {"json": {}} if method == "patch" else {}
        assert getattr(client, method)(path, **kwargs).status_code == 404, path


def test_recent_checks_and_incident_history(client: TestClient, session: Session) -> None:
    monitor = make_monitor(session)
    other = make_monitor(session, name="other")
    now = utcnow()
    outcomes = [OK, FAIL, FAIL, OK]

    for index, outcome in enumerate(outcomes):
        record(session, monitor, outcome, now - timedelta(minutes=len(outcomes) - index))

    record(session, other, OK, now)

    newest_first = client.get(f"/api/monitors/{monitor.id}/checks").json()
    assert [check["passed"] for check in newest_first] == [True, False, False, True]
    assert newest_first[1]["status_code"] == 500 and newest_first[1]["response_time_ms"] == 42
    assert len(client.get(f"/api/monitors/{monitor.id}/checks?limit=2").json()) == 2

    [incident] = client.get(f"/api/monitors/{monitor.id}/incidents").json()
    assert incident["resolved_at"] is not None
    assert client.get(f"/api/monitors/{other.id}/incidents").json() == []
    assert client.get(f"/api/monitors/{monitor.id}").json()["uptime_24h"] == 50.0


def test_status_page_with_no_monitors(client: TestClient) -> None:
    body = client.get("/api/status").json()
    assert body["overall"] == "unknown"
    assert body["monitors"] == body["open_incidents"] == body["recent_incidents"] == []


def test_status_page_overall_status(client: TestClient, session: Session) -> None:
    now = utcnow()
    first = make_monitor(session, name="A")
    second = make_monitor(session, name="B")
    record(session, first, OK, now)
    record(session, second, OK, now)
    assert client.get("/api/status").json()["overall"] == "operational"

    record(session, first, FAIL, now)
    after_one_failure = client.get("/api/status").json()
    assert after_one_failure["overall"] == "operational"
    record(session, first, FAIL, now)
    body = client.get("/api/status").json()
    assert body["overall"] == "partial_outage"
    assert {monitor["name"]: monitor["status"] for monitor in body["monitors"]} == {"A": "down", "B": "up"}
    assert [incident["monitor_name"] for incident in body["open_incidents"]] == ["A"]

    record(session, second, FAIL, now)
    record(session, second, FAIL, now)
    assert client.get("/api/status").json()["overall"] == "major_outage"

    client.post(f"/api/monitors/{first.id}/pause")
    client.post(f"/api/monitors/{second.id}/pause")
    all_paused = client.get("/api/status").json()
    assert all_paused["overall"] == "unknown"
    assert all_paused["open_incidents"] == []


def test_status_page_uptime_covers_last_24_hours(client: TestClient, session: Session) -> None:
    monitor = make_monitor(session)
    now = utcnow()
    record(session, monitor, FAIL, now - timedelta(hours=25))
    record(session, monitor, OK, now - timedelta(hours=23))
    record(session, monitor, OK, now - timedelta(hours=1))
    record(session, monitor, OK, now - timedelta(minutes=2))
    record(session, monitor, FAIL, now - timedelta(minutes=1))
    [public] = client.get("/api/status").json()["monitors"]
    assert public["uptime_24h"] == 75.0


def test_status_page_incident_history_covers_last_7_days(client: TestClient, session: Session) -> None:
    monitor = make_monitor(session, name="API")
    now = utcnow()

    def outage(start: timedelta, end: timedelta | None) -> None:
        record(session, monitor, FAIL, now - start)
        record(session, monitor, FAIL, now - start)

        if end is not None:
            record(session, monitor, OK, now - end)

    too_old = (timedelta(days=10), timedelta(days=9))
    ended_within_the_window = (timedelta(days=8), timedelta(days=6))
    recent = (timedelta(days=2), timedelta(days=1))
    still_open = (timedelta(hours=1), None)
    outage(*too_old)
    outage(*ended_within_the_window)
    outage(*recent)
    outage(*still_open)

    body = client.get("/api/status").json()
    assert len(body["open_incidents"]) == 1
    newest_first = body["recent_incidents"]
    assert len(newest_first) == 3
    assert [incident["resolved_at"] is None for incident in newest_first] == [True, False, False]
    assert all(incident["monitor_name"] == "API" for incident in newest_first)


def test_status_page_never_exposes_urls(client: TestClient, session: Session) -> None:
    monitor = make_monitor(session, name="Billing", url="https://secret.example.com/health")
    now = utcnow()
    record(session, monitor, FAIL, now)
    record(session, monitor, FAIL, now)
    response = client.get("/api/status")
    assert "secret.example.com" not in response.text
    body = response.json()
    assert set(body["monitors"][0]) == {"id", "name", "status", "uptime_24h"}
    assert set(body["open_incidents"][0]) == {"id", "monitor_name", "started_at", "resolved_at"}
