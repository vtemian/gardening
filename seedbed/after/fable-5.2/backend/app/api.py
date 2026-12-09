from collections.abc import Sequence
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import or_
from sqlmodel import Session, col, select

from app import services
from app.db import get_session
from app.models import STATUS_DOWN, Check, Incident, Monitor, saved_id, utcnow
from app.schemas import (
    CheckRead,
    IncidentRead,
    MonitorCreate,
    MonitorRead,
    MonitorStatus,
    MonitorUpdate,
    OverallStatus,
    PublicIncident,
    PublicMonitor,
    StatusPage,
    monitor_status,
)

SessionDep = Annotated[Session, Depends(get_session)]

UPTIME_WINDOW = timedelta(hours=24)
INCIDENT_HISTORY_WINDOW = timedelta(days=7)

admin = APIRouter(prefix="/api/monitors", tags=["admin"])
public = APIRouter(prefix="/api", tags=["public"])


def display_status(monitor: Monitor) -> MonitorStatus:
    if monitor.paused:
        return "paused"

    return monitor_status.validate_python(monitor.status)


def existing_monitor(monitor_id: int, session: SessionDep) -> Monitor:
    monitor = session.get(Monitor, monitor_id)
    if monitor is None:
        raise HTTPException(status_code=404, detail="Monitor not found")

    return monitor


MonitorDep = Annotated[Monitor, Depends(existing_monitor)]


def to_read(monitor: Monitor, uptime: dict[int, float]) -> MonitorRead:
    monitor_id = saved_id(monitor)

    return MonitorRead(
        id=monitor_id,
        name=monitor.name,
        url=monitor.url,
        interval_minutes=monitor.interval_minutes,
        paused=monitor.paused,
        status=display_status(monitor),
        uptime_24h=uptime.get(monitor_id),
        last_checked_at=monitor.last_checked_at,
        created_at=monitor.created_at,
    )


def read_one(session: Session, monitor: Monitor) -> MonitorRead:
    session.refresh(monitor)

    return to_read(monitor, services.uptime_by_monitor(session, utcnow() - UPTIME_WINDOW))


@admin.get("", response_model=list[MonitorRead])
def list_monitors(session: SessionDep) -> list[MonitorRead]:
    monitors = session.exec(select(Monitor).order_by(Monitor.name, col(Monitor.id))).all()
    uptime = services.uptime_by_monitor(session, utcnow() - UPTIME_WINDOW)

    return [to_read(monitor, uptime) for monitor in monitors]


@admin.post("", response_model=MonitorRead, status_code=201)
def create_monitor(payload: MonitorCreate, session: SessionDep) -> MonitorRead:
    monitor = Monitor(**payload.model_dump())
    session.add(monitor)
    session.commit()

    return read_one(session, monitor)


@admin.get("/{monitor_id}", response_model=MonitorRead)
def get_monitor(monitor: MonitorDep, session: SessionDep) -> MonitorRead:
    return read_one(session, monitor)


@admin.patch("/{monitor_id}", response_model=MonitorRead)
def update_monitor(payload: MonitorUpdate, monitor: MonitorDep, session: SessionDep) -> MonitorRead:
    changes = payload.model_dump(exclude_none=True)
    now = utcnow()

    if "url" in changes and changes["url"] != monitor.url:
        services.reset_after_url_change(monitor, now)

    if "interval_minutes" in changes:
        services.apply_interval_from_last_check(monitor, changes["interval_minutes"])

    for field, value in changes.items():
        setattr(monitor, field, value)

    session.commit()

    return read_one(session, monitor)


@admin.post("/{monitor_id}/pause", response_model=MonitorRead)
def pause_monitor(monitor: MonitorDep, session: SessionDep) -> MonitorRead:
    services.pause_monitor(session, monitor, utcnow())

    return read_one(session, monitor)


@admin.post("/{monitor_id}/resume", response_model=MonitorRead)
def resume_monitor(monitor: MonitorDep, session: SessionDep) -> MonitorRead:
    services.resume_monitor(session, monitor, utcnow())

    return read_one(session, monitor)


@admin.delete("/{monitor_id}", status_code=204)
def delete_monitor(monitor: MonitorDep, session: SessionDep) -> Response:
    services.delete_monitor(session, monitor)

    return Response(status_code=204)


@admin.get("/{monitor_id}/checks", response_model=list[CheckRead])
def list_checks(
    monitor: MonitorDep,
    session: SessionDep,
    limit: Annotated[int, Query(ge=1, le=500)] = 50,
) -> Sequence[Check]:
    return session.exec(
        select(Check)
        .where(Check.monitor_id == monitor.id)
        .order_by(col(Check.checked_at).desc(), col(Check.id).desc())
        .limit(limit)
    ).all()


@admin.get("/{monitor_id}/incidents", response_model=list[IncidentRead])
def list_incidents(
    monitor: MonitorDep,
    session: SessionDep,
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
) -> Sequence[Incident]:
    return session.exec(
        select(Incident)
        .where(Incident.monitor_id == monitor.id)
        .order_by(col(Incident.started_at).desc(), col(Incident.id).desc())
        .limit(limit)
    ).all()


@public.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


def overall_status(monitors: Sequence[Monitor]) -> OverallStatus:
    active = [monitor for monitor in monitors if not monitor.paused]
    down = [monitor for monitor in active if monitor.status == STATUS_DOWN]

    if not active:
        return "unknown"

    if not down:
        return "operational"

    if len(down) == len(active):
        return "major_outage"

    return "partial_outage"


@public.get("/status", response_model=StatusPage)
def status_page(session: SessionDep) -> StatusPage:
    now = utcnow()
    monitors = session.exec(select(Monitor).order_by(Monitor.name, col(Monitor.id))).all()
    uptime = services.uptime_by_monitor(session, now - UPTIME_WINDOW)
    rows = session.exec(
        select(Incident, Monitor.name)
        .join(Monitor, col(Monitor.id) == col(Incident.monitor_id))
        .where(or_(col(Incident.resolved_at).is_(None), col(Incident.resolved_at) >= now - INCIDENT_HISTORY_WINDOW))
        .order_by(col(Incident.started_at).desc(), col(Incident.id).desc())
    ).all()
    incidents = [
        PublicIncident(
            id=saved_id(incident),
            monitor_name=name,
            started_at=incident.started_at,
            resolved_at=incident.resolved_at,
        )
        for incident, name in rows
    ]

    return StatusPage(
        overall=overall_status(monitors),
        monitors=[
            PublicMonitor(
                id=saved_id(monitor),
                name=monitor.name,
                status=display_status(monitor),
                uptime_24h=uptime.get(saved_id(monitor)),
            )
            for monitor in monitors
        ],
        open_incidents=[incident for incident in incidents if incident.resolved_at is None],
        recent_incidents=incidents,
        generated_at=now,
    )
