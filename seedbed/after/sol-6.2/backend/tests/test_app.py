import asyncio
from collections.abc import Iterator
from contextlib import ExitStack
from datetime import timedelta
from sqlite3 import Connection
from typing import Any, NamedTuple

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlalchemy.engine import Engine
from sqlalchemy.pool import ConnectionPoolEntry, StaticPool
from sqlmodel import Session, create_engine, select

from app import db, main, tasks
from app.models import Check, Incident, Monitor, now_utc


class System(NamedTuple):
    client: TestClient
    engine: Engine


@pytest.fixture
def system(monkeypatch: pytest.MonkeyPatch) -> Iterator[System]:
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection: Connection, _record: ConnectionPoolEntry) -> None:
        connection.execute("PRAGMA foreign_keys=ON")

    monkeypatch.setattr(db, "engine", engine)
    monkeypatch.setattr(tasks, "engine", engine)

    with ExitStack() as stack:
        stack.callback(engine.dispose)
        client = stack.enter_context(TestClient(main.app))
        yield System(client, engine)


def add_monitor(client: TestClient, **changes: str | int) -> dict[str, Any]:
    payload = {"name": "Store", "url": "https://private.example", "interval_minutes": 1}
    response = client.post("/api/monitors", json={**payload, **changes})
    assert response.status_code == 201
    return response.json()


def test_monitor_management(system: System) -> None:
    client, _ = system
    monitor = add_monitor(client, name="  Store  ")
    path = f"/api/monitors/{monitor['id']}"
    assert monitor["name"] == "Store"
    assert client.get("/api/monitors").json() == [monitor]
    assert client.get(path).json()["checks"] == []
    updated = client.put(path, json={"name": "API", "url": "https://api.example", "interval_minutes": 15})
    assert updated.json()["interval_minutes"] == 15
    assert client.patch(path + "/activity", json={"active": False}).json()["status"] == "paused"
    assert client.patch(path + "/activity", json={"active": True}).json()["status"] == "pending"
    assert client.delete(path).status_code == 204
    assert client.get(path).status_code == 404


@pytest.mark.parametrize(
    "changes",
    [
        {"interval_minutes": 2},
        {"url": "file:///etc/hosts"},
        {"url": "ftp://example.com"},
        {"name": " "},
    ],
)
def test_monitor_validation(system: System, changes: dict[str, int | str]) -> None:
    client, _ = system
    payload = {"name": "Store", "url": "https://example.com", "interval_minutes": 1}
    assert client.post("/api/monitors", json={**payload, **changes}).status_code == 422


def run_check_twice(engine: Engine, monitor_id: int) -> None:
    with Session(engine) as session:
        monitor = session.get(Monitor, monitor_id)
        assert monitor is not None
        due = monitor.next_check_at.isoformat()

    tasks.run_check(monitor_id, due)
    tasks.run_check(monitor_id, due)


def assert_check_state(client: TestClient, path: str, status: str, check_count: int) -> dict[str, Any]:
    detail = client.get(path).json()
    assert detail["status"] == status
    assert len(detail["checks"]) == check_count
    assert detail["checks"][0]["response_time_ms"] == 42

    if status == "down":
        public = client.get("/api/status").json()
        assert public["overall"] == "disrupted"
        assert len(public["open_incidents"]) == 1

    return detail


def assert_public_recovery(client: TestClient) -> None:
    public_response = client.get("/api/status")
    assert "private.example" not in public_response.text
    public = public_response.json()
    assert public["overall"] == "operational"
    assert public["monitors"] == [{"name": "Store", "status": "up", "uptime_24h": 40.0}]
    assert not public["open_incidents"]
    assert public["recent_incidents"][0]["monitor_name"] == "Store"


def test_checks_incidents_and_public_privacy(system: System, monkeypatch: pytest.MonkeyPatch) -> None:
    monitor_id = add_monitor(system.client)["id"]
    path = f"/api/monitors/{monitor_id}"
    results = iter([204, 500, None, 503, 302])
    current_time = now_utc() + timedelta(seconds=1)
    monkeypatch.setattr(tasks, "now_utc", lambda: current_time)
    monkeypatch.setattr(main, "now_utc", lambda: current_time)

    async def probe(url: str) -> tuple[int | None, int]:
        assert url == "https://private.example/"
        return next(results), 42

    monkeypatch.setattr(tasks, "probe", probe)

    for index, status in enumerate(["up", "up", "down", "down", "up"]):
        run_check_twice(system.engine, monitor_id)
        detail = assert_check_state(system.client, path, status, index + 1)
        current_time += timedelta(minutes=1)

    assert detail["checks"][0]["status_code"] == 302
    assert detail["checks"][2]["status_code"] is None
    assert len(detail["incidents"]) == 1
    assert detail["incidents"][0]["resolved_at"] == detail["checks"][0]["checked_at"]

    assert_public_recovery(system.client)
    assert system.client.delete(path).status_code == 204

    with Session(system.engine) as session:
        assert not session.exec(select(Check)).all()
        assert not session.exec(select(Incident)).all()


def test_due_checks_only_and_stale_jobs(system: System, monkeypatch: pytest.MonkeyPatch) -> None:
    client, engine = system
    due = add_monitor(client, name="Due")["id"]
    paused = add_monitor(client, name="Paused")["id"]
    future = add_monitor(client, name="Future")["id"]
    client.patch(f"/api/monitors/{paused}/activity", json={"active": False})

    with Session(engine) as session:
        monitor = session.get(Monitor, future)
        assert monitor is not None
        monitor.next_check_at = now_utc() + timedelta(minutes=15)
        session.commit()

    sent: list[tuple[int, str]] = []

    def capture_job(*, args: tuple[int, str], expires: int) -> None:
        assert expires == 60
        sent.append(args)

    monkeypatch.setattr(tasks.run_check, "apply_async", capture_job)
    tasks.dispatch()
    assert [monitor_id for monitor_id, _ in sent] == [due]
    client.put(f"/api/monitors/{due}", json={"name": "Due", "url": "https://new.example", "interval_minutes": 5})

    async def unexpected_probe(url: str) -> None:
        pytest.fail(f"Unexpected probe to {url}")

    monkeypatch.setattr(tasks, "probe", unexpected_probe)
    tasks.run_check(*sent[0])
    assert not client.get(f"/api/monitors/{due}").json()["checks"]


def seed_monitor_history(session: Session, monitor_id: int) -> None:
    now = now_utc()

    for age, passed in [(1, True), (2, False), (25, False)]:
        session.add(
            Check(
                monitor_id=monitor_id,
                checked_at=now - timedelta(hours=age),
                passed=passed,
                status_code=200 if passed else 500,
                response_time_ms=10,
            )
        )

    for opened_days, resolved_days in [(11, None), (10, 9), (8, 6), (1, 0)]:
        session.add(
            Incident(
                monitor_id=monitor_id,
                opened_at=now - timedelta(days=opened_days),
                resolved_at=None if resolved_days is None else now - timedelta(days=resolved_days),
            )
        )


def test_public_time_windows(system: System) -> None:
    client, engine = system
    monitor_id = add_monitor(client)["id"]

    with Session(engine) as session:
        seed_monitor_history(session, monitor_id)
        session.commit()

    status = client.get("/api/status").json()
    assert status["monitors"][0]["uptime_24h"] == 50
    assert len(status["open_incidents"]) == 1
    assert len(status["recent_incidents"]) == 2


@pytest.mark.parametrize("status", [301, 503, None])
def test_http_probe(status: int | None, monkeypatch: pytest.MonkeyPatch) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.method == "GET"
        assert request.url.path == "/health"

        if status is None:
            message = "timed out"
            raise httpx.ReadTimeout(message, request=request)

        return httpx.Response(status, headers={"location": "/redirected"})

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    monkeypatch.setattr(tasks.httpx, "AsyncClient", lambda **kwargs: client)
    code, elapsed = asyncio.run(tasks.probe("https://example.com/health"))
    assert code == status
    assert elapsed >= 0
