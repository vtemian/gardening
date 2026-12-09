from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal, cast

from fastapi import Depends, FastAPI, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy import case, func, or_
from sqlalchemy import select as select_columns
from sqlmodel import Session, col, select

from .db import get_session, init_db
from .models import Check, Incident, Monitor, now_utc
from .schemas import MonitorDetail, MonitorInput, MonitorView, PublicIncident, PublicMonitor, PublicStatus, Status


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    init_db()
    yield


app = FastAPI(title="Uptime API", lifespan=lifespan)
Database = Annotated[Session, Depends(get_session)]


@dataclass(frozen=True, slots=True)
class PublicIncidents:
    open_incidents: list[PublicIncident]
    recent_incidents: list[PublicIncident]


def monitor_view(monitor: Monitor) -> MonitorView:
    status = cast("Status", monitor.status) if monitor.active else "paused"
    return MonitorView(
        id=cast("int", monitor.id),
        name=monitor.name,
        url=monitor.url,
        interval_minutes=monitor.interval_minutes,
        active=monitor.active,
        status=status,
    )


def get_monitor(session: Session, monitor_id: int, *, lock: bool = False) -> Monitor:
    query = select(Monitor).where(Monitor.id == monitor_id)
    monitor = session.exec(query.with_for_update() if lock else query).one_or_none()
    if monitor is None:
        raise HTTPException(404, "Monitor not found")

    return monitor


@app.get("/api/health", response_model=None)
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/monitors", response_model=list[MonitorView])
def list_monitors(session: Database) -> list[MonitorView]:
    monitors = session.exec(select(Monitor).order_by(col(Monitor.name), col(Monitor.id)))
    return [monitor_view(monitor) for monitor in monitors]


@app.post("/api/monitors", response_model=MonitorView, status_code=201)
def create_monitor(payload: MonitorInput, session: Database) -> MonitorView:
    monitor = Monitor(name=payload.name, url=str(payload.url), interval_minutes=payload.interval_minutes)
    session.add(monitor)
    session.commit()
    session.refresh(monitor)
    return monitor_view(monitor)


@app.get("/api/monitors/{monitor_id}", response_model=MonitorDetail)
def monitor_detail(monitor_id: int, session: Database) -> dict[str, object]:
    monitor = get_monitor(session, monitor_id)
    checks = session.exec(
        select(Check)
        .where(Check.monitor_id == monitor_id)
        .order_by(col(Check.checked_at).desc(), col(Check.id).desc())
        .limit(50)
    ).all()
    incidents = session.exec(
        select(Incident)
        .where(Incident.monitor_id == monitor_id)
        .order_by(col(Incident.opened_at).desc(), col(Incident.id).desc())
    ).all()
    return {**monitor_view(monitor).model_dump(), "checks": checks, "incidents": incidents}


@app.put("/api/monitors/{monitor_id}", response_model=MonitorView)
def update_monitor(monitor_id: int, payload: MonitorInput, session: Database) -> MonitorView:
    monitor = get_monitor(session, monitor_id, lock=True)
    url = str(payload.url)
    url_changed = monitor.url != url
    if url_changed:
        monitor.consecutive_failures = 0

    if url_changed and monitor.status != "down":
        monitor.status = "pending"

    if url_changed or monitor.interval_minutes != payload.interval_minutes:
        monitor.next_check_at = now_utc()

    monitor.name = payload.name
    monitor.url = url
    monitor.interval_minutes = payload.interval_minutes
    session.commit()
    session.refresh(monitor)
    return monitor_view(monitor)


class ActivityInput(BaseModel):
    active: bool


@app.patch("/api/monitors/{monitor_id}/activity", response_model=MonitorView)
def change_activity(monitor_id: int, payload: ActivityInput, session: Database) -> MonitorView:
    monitor = get_monitor(session, monitor_id, lock=True)

    if monitor.active != payload.active:
        monitor.active = payload.active
        monitor.next_check_at = now_utc()

    session.commit()
    session.refresh(monitor)
    return monitor_view(monitor)


@app.delete("/api/monitors/{monitor_id}", status_code=204)
def delete_monitor(monitor_id: int, session: Database) -> Response:
    session.delete(get_monitor(session, monitor_id, lock=True))
    session.commit()
    return Response(status_code=204)


def public_monitors(session: Session, now: datetime) -> list[PublicMonitor]:
    stats = (
        select(
            col(Check.monitor_id),
            func.count().label("total"),
            func.sum(case((col(Check.passed).is_(True), 1), else_=0)).label("passed"),
        )
        .where(col(Check.checked_at).between(now - timedelta(hours=24), now))
        .group_by(col(Check.monitor_id))
        .subquery()
    )
    rows = session.execute(
        select_columns(col(Monitor.name), col(Monitor.active), col(Monitor.status), stats.c.total, stats.c.passed)
        .outerjoin(stats, stats.c.monitor_id == Monitor.id)
        .order_by(col(Monitor.name), col(Monitor.id))
    )
    return [
        PublicMonitor(
            name=name,
            status=cast("Status", status) if active else "paused",
            uptime_24h=round(passed * 100 / total, 2) if total else None,
        )
        for name, active, status, total, passed in rows
    ]


def public_incidents(session: Session, cutoff: datetime) -> PublicIncidents:
    incident_rows = session.exec(
        select(Incident, col(Monitor.name))
        .join(Monitor)
        .where(or_(col(Incident.resolved_at).is_(None), col(Incident.resolved_at) >= cutoff))
        .order_by(col(Incident.opened_at).desc(), col(Incident.id).desc())
    )
    incidents = [
        PublicIncident(
            id=cast("int", incident.id),
            monitor_name=name,
            opened_at=incident.opened_at,
            resolved_at=incident.resolved_at,
        )
        for incident, name in incident_rows
    ]
    cutoff_utc = cutoff.replace(tzinfo=UTC)
    open_incidents = [incident for incident in incidents if incident.resolved_at is None]
    recent_incidents = [
        incident for incident in incidents if incident.opened_at >= cutoff_utc or incident.resolved_at is not None
    ]
    return PublicIncidents(open_incidents=open_incidents, recent_incidents=recent_incidents)


@app.get("/api/status", response_model=PublicStatus)
def public_status(session: Database) -> PublicStatus:
    now = now_utc()
    monitors = public_monitors(session, now)
    incidents = public_incidents(session, now - timedelta(days=7))
    statuses = {monitor.status for monitor in monitors}
    overall: Literal["operational", "disrupted", "pending"] = "pending"

    if "down" in statuses:
        overall = "disrupted"
    elif "up" in statuses and "pending" not in statuses:
        overall = "operational"

    return PublicStatus(
        overall=overall,
        monitors=monitors,
        open_incidents=incidents.open_incidents,
        recent_incidents=incidents.recent_incidents,
    )
