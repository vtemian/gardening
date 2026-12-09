from contextlib import asynccontextmanager
from datetime import timedelta
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy import case, func, or_
from sqlmodel import Session, select

from .db import get_session, init_db
from .models import Check, Incident, Monitor, now_utc
from .schemas import MonitorDetail, MonitorInput, MonitorView, PublicIncident, PublicMonitor, PublicStatus


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="Uptime API", lifespan=lifespan)
Database = Annotated[Session, Depends(get_session)]


def monitor_status(monitor: Monitor):
    return monitor.status if monitor.active else "paused"


def monitor_view(monitor: Monitor):
    return MonitorView(
        id=monitor.id, name=monitor.name, url=monitor.url,
        interval_minutes=monitor.interval_minutes, active=monitor.active,
        status=monitor_status(monitor),
    )


def find_monitor(session: Session, monitor_id: int, *, lock: bool = False):
    query = select(Monitor).where(Monitor.id == monitor_id)
    monitor = session.exec(query.with_for_update() if lock else query).one_or_none()
    if monitor is None:
        raise HTTPException(404, "Monitor not found")
    return monitor


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/monitors", response_model=list[MonitorView])
def list_monitors(session: Database):
    return [monitor_view(monitor) for monitor in session.exec(
        select(Monitor).order_by(Monitor.name, Monitor.id)
    )]


@app.post("/api/monitors", response_model=MonitorView, status_code=201)
def create_monitor(payload: MonitorInput, session: Database):
    monitor = Monitor(name=payload.name, url=str(payload.url), interval_minutes=payload.interval_minutes)
    session.add(monitor)
    session.commit()
    session.refresh(monitor)
    return monitor_view(monitor)


@app.get("/api/monitors/{monitor_id}", response_model=MonitorDetail)
def monitor_detail(monitor_id: int, session: Database):
    monitor = find_monitor(session, monitor_id)
    checks = session.exec(
        select(Check).where(Check.monitor_id == monitor_id)
        .order_by(Check.checked_at.desc(), Check.id.desc()).limit(50)
    ).all()
    incidents = session.exec(
        select(Incident).where(Incident.monitor_id == monitor_id)
        .order_by(Incident.opened_at.desc(), Incident.id.desc())
    ).all()
    return {**monitor_view(monitor).model_dump(), "checks": checks, "incidents": incidents}


@app.put("/api/monitors/{monitor_id}", response_model=MonitorView)
def update_monitor(monitor_id: int, payload: MonitorInput, session: Database):
    monitor = find_monitor(session, monitor_id, lock=True)
    url = str(payload.url)
    if monitor.url != url:
        monitor.consecutive_failures = 0
        if monitor.status != "down":
            monitor.status = "pending"
    if monitor.url != url or monitor.interval_minutes != payload.interval_minutes:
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
def change_activity(monitor_id: int, payload: ActivityInput, session: Database):
    monitor = find_monitor(session, monitor_id, lock=True)
    if monitor.active != payload.active:
        monitor.active = payload.active
        monitor.next_check_at = now_utc()
    session.commit()
    session.refresh(monitor)
    return monitor_view(monitor)


@app.delete("/api/monitors/{monitor_id}", status_code=204)
def delete_monitor(monitor_id: int, session: Database):
    session.delete(find_monitor(session, monitor_id, lock=True))
    session.commit()
    return Response(status_code=204)


@app.get("/api/status", response_model=PublicStatus)
def public_status(session: Database):
    now = now_utc()
    stats = (
        select(
            Check.monitor_id,
            func.count().label("total"),
            func.sum(case((Check.passed.is_(True), 1), else_=0)).label("passed"),
        ).where(Check.checked_at.between(now - timedelta(hours=24), now))
        .group_by(Check.monitor_id).subquery()
    )
    rows = session.exec(
        select(Monitor.name, Monitor.active, Monitor.status, stats.c.total, stats.c.passed)
        .outerjoin(stats, stats.c.monitor_id == Monitor.id).order_by(Monitor.name, Monitor.id)
    ).all()
    monitors = [
        PublicMonitor(
            name=name, status=status if active else "paused",
            uptime_24h=round(passed * 100 / total, 2) if total else None,
        )
        for name, active, status, total, passed in rows
    ]
    cutoff = now - timedelta(days=7)
    incident_rows = session.exec(
        select(Incident, Monitor.name).join(Monitor)
        .where(or_(Incident.resolved_at.is_(None), Incident.resolved_at >= cutoff))
        .order_by(Incident.opened_at.desc(), Incident.id.desc())
    ).all()
    open_incidents = []
    recent_incidents = []
    for incident, name in incident_rows:
        item = PublicIncident(
            id=incident.id, monitor_name=name, opened_at=incident.opened_at,
            resolved_at=incident.resolved_at,
        )
        if incident.resolved_at is None:
            open_incidents.append(item)
        if incident.opened_at >= cutoff or incident.resolved_at is not None:
            recent_incidents.append(item)

    statuses = {monitor.status for monitor in monitors}
    overall = "pending"
    if "down" in statuses:
        overall = "disrupted"
    elif "up" in statuses and "pending" not in statuses:
        overall = "operational"
    return PublicStatus(
        overall=overall, monitors=monitors,
        open_incidents=open_incidents, recent_incidents=recent_incidents,
    )
