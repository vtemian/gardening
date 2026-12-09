from datetime import timedelta

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine, select

from app import main, tasks
from app.db import get_session
from app.models import Check, Incident, Monitor, now_utc


@pytest.fixture
def system(monkeypatch):
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")

    def sessions():
        with Session(engine) as session:
            yield session

    monkeypatch.setattr(main, "init_db", lambda: SQLModel.metadata.create_all(engine))
    monkeypatch.setattr(tasks, "engine", engine)
    main.app.dependency_overrides[get_session] = sessions
    try:
        with TestClient(main.app) as client:
            yield client, engine
    finally:
        main.app.dependency_overrides.clear()
        engine.dispose()


def add_monitor(client, **changes):
    payload = {"name": "Store", "url": "https://private.example", "interval_minutes": 1}
    response = client.post("/api/monitors", json={**payload, **changes})
    assert response.status_code == 201
    return response.json()


def test_monitor_management(system):
    client, _ = system
    monitor = add_monitor(client, name="  Store  ")
    path = f"/api/monitors/{monitor['id']}"
    assert monitor["name"] == "Store"
    assert client.get("/api/monitors").json() == [monitor]
    assert client.get(path).json()["checks"] == []
    assert client.put(path, json={"name": "API", "url": "https://api.example", "interval_minutes": 15}).json()["interval_minutes"] == 15
    assert client.patch(path + "/activity", json={"active": False}).json()["status"] == "paused"
    assert client.patch(path + "/activity", json={"active": True}).json()["status"] == "pending"
    assert client.delete(path).status_code == 204
    assert client.get(path).status_code == 404


@pytest.mark.parametrize("changes", [
    {"interval_minutes": 2},
    {"url": "file:///etc/hosts"},
    {"url": "ftp://example.com"},
    {"name": " "},
])
def test_monitor_validation(system, changes):
    client, _ = system
    payload = {"name": "Store", "url": "https://example.com", "interval_minutes": 1}
    assert client.post("/api/monitors", json={**payload, **changes}).status_code == 422


def test_checks_incidents_and_public_privacy(system, monkeypatch):
    client, engine = system
    monitor_id = add_monitor(client)["id"]
    path = f"/api/monitors/{monitor_id}"
    results = iter([204, 500, None, 503, 302])
    current_time = now_utc() + timedelta(seconds=1)
    monkeypatch.setattr(tasks, "now_utc", lambda: current_time)
    monkeypatch.setattr(main, "now_utc", lambda: current_time)

    async def probe(url):
        assert url == "https://private.example/"
        return next(results), 42

    monkeypatch.setattr(tasks, "probe", probe)
    for index, status in enumerate(["up", "up", "down", "down", "up"]):
        with Session(engine) as session:
            due = session.get(Monitor, monitor_id).next_check_at
        tasks.run_check(monitor_id, due.isoformat())
        tasks.run_check(monitor_id, due.isoformat())
        detail = client.get(path).json()
        assert detail["status"] == status
        assert len(detail["checks"]) == index + 1
        assert detail["checks"][0]["response_time_ms"] == 42
        if status == "down":
            public = client.get("/api/status").json()
            assert public["overall"] == "disrupted"
            assert len(public["open_incidents"]) == 1
        current_time += timedelta(minutes=1)

    assert detail["checks"][0]["status_code"] == 302
    assert detail["checks"][2]["status_code"] is None
    assert len(detail["incidents"]) == 1
    assert detail["incidents"][0]["resolved_at"] == detail["checks"][0]["checked_at"]

    public_response = client.get("/api/status")
    assert "private.example" not in public_response.text
    public = public_response.json()
    assert public["overall"] == "operational"
    assert public["monitors"] == [{"name": "Store", "status": "up", "uptime_24h": 40.0}]
    assert not public["open_incidents"]
    assert public["recent_incidents"][0]["monitor_name"] == "Store"

    assert client.delete(path).status_code == 204
    with Session(engine) as session:
        assert not session.exec(select(Check)).all()
        assert not session.exec(select(Incident)).all()


def test_due_checks_only_and_stale_jobs(system, monkeypatch):
    client, engine = system
    due = add_monitor(client, name="Due")["id"]
    paused = add_monitor(client, name="Paused")["id"]
    future = add_monitor(client, name="Future")["id"]
    client.patch(f"/api/monitors/{paused}/activity", json={"active": False})
    with Session(engine) as session:
        monitor = session.get(Monitor, future)
        monitor.next_check_at = now_utc() + timedelta(minutes=15)
        session.commit()

    sent = []
    monkeypatch.setattr(tasks.run_check, "apply_async", lambda *, args, expires: sent.append(args))
    tasks.dispatch()
    assert [monitor_id for monitor_id, _ in sent] == [due]
    client.put(f"/api/monitors/{due}", json={"name": "Due", "url": "https://new.example", "interval_minutes": 5})

    async def unexpected_probe(url):
        pytest.fail(f"Unexpected probe to {url}")

    monkeypatch.setattr(tasks, "probe", unexpected_probe)
    tasks.run_check(*sent[0])
    assert not client.get(f"/api/monitors/{due}").json()["checks"]


def test_public_time_windows(system):
    client, engine = system
    monitor_id = add_monitor(client)["id"]
    now = now_utc()
    with Session(engine) as session:
        for age, passed in [(1, True), (2, False), (25, False)]:
            session.add(Check(
                monitor_id=monitor_id, checked_at=now - timedelta(hours=age),
                passed=passed, status_code=200 if passed else 500, response_time_ms=10,
            ))
        for opened_days, resolved_days in [(11, None), (10, 9), (8, 6), (1, 0)]:
            session.add(Incident(
                monitor_id=monitor_id, opened_at=now - timedelta(days=opened_days),
                resolved_at=None if resolved_days is None else now - timedelta(days=resolved_days),
            ))
        session.commit()

    status = client.get("/api/status").json()
    assert status["monitors"][0]["uptime_24h"] == 50
    assert len(status["open_incidents"]) == 1
    assert len(status["recent_incidents"]) == 2


@pytest.mark.parametrize("status", [301, 503, None])
def test_http_probe(status, monkeypatch):
    import asyncio

    def handler(request):
        assert request.method == "GET"
        assert request.url.path == "/health"
        if status is None:
            raise httpx.ReadTimeout("timed out", request=request)
        return httpx.Response(status, headers={"location": "/redirected"})

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    monkeypatch.setattr(tasks.httpx, "AsyncClient", lambda **kwargs: client)
    code, elapsed = asyncio.run(tasks.probe("https://example.com/health"))
    assert code == status
    assert elapsed >= 0
