from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import or_
from sqlmodel import Session, col, select

from app import services
from app.db import get_session
from app.models import STATUS_DOWN, Check, Incident, Monitor, utcnow
from app.schemas import (
    CheckRead,
    IncidentRead,
    MonitorCreate,
    MonitorRead,
    MonitorUpdate,
    PublicIncident,
    PublicMonitor,
    StatusPage,
)

SessionDep = Annotated[Session, Depends(get_session)]

UPTIME_WINDOW = timedelta(hours=24)
INCIDENT_HISTORY_WINDOW = timedelta(days=7)


def _display_status(monitor: Monitor) -> str:
    return "paused" if monitor.paused else monitor.status


# --------------------------------------------------------------------------
# Admin API (no authentication yet)
# --------------------------------------------------------------------------

admin = APIRouter(prefix="/api/monitors", tags=["admin"])


def _get_monitor(monitor_id: int, session: SessionDep) -> Monitor:
    monitor = session.get(Monitor, monitor_id)
    if monitor is None:
        raise HTTPException(status_code=404, detail="Monitor not found")
    return monitor


MonitorDep = Annotated[Monitor, Depends(_get_monitor)]


def _to_read(monitor: Monitor, uptime: dict[int, float]) -> MonitorRead:
    return MonitorRead(
        id=monitor.id,
        name=monitor.name,
        url=monitor.url,
        interval_minutes=monitor.interval_minutes,
        paused=monitor.paused,
        status=_display_status(monitor),
        uptime_24h=uptime.get(monitor.id),
        last_checked_at=monitor.last_checked_at,
        created_at=monitor.created_at,
    )


def _read_one(session: Session, monitor: Monitor) -> MonitorRead:
    session.refresh(monitor)
    return _to_read(monitor, services.uptime_by_monitor(session, utcnow() - UPTIME_WINDOW))


@admin.get("", response_model=list[MonitorRead])
def list_monitors(session: SessionDep):
    monitors = session.exec(select(Monitor).order_by(Monitor.name, Monitor.id)).all()
    uptime = services.uptime_by_monitor(session, utcnow() - UPTIME_WINDOW)
    return [_to_read(m, uptime) for m in monitors]


@admin.post("", response_model=MonitorRead, status_code=201)
def create_monitor(payload: MonitorCreate, session: SessionDep):
    monitor = Monitor(**payload.model_dump())  # next_check_at defaults to now
    session.add(monitor)
    session.commit()
    return _read_one(session, monitor)


@admin.get("/{monitor_id}", response_model=MonitorRead)
def get_monitor(monitor: MonitorDep, session: SessionDep):
    return _read_one(session, monitor)


@admin.patch("/{monitor_id}", response_model=MonitorRead)
def update_monitor(payload: MonitorUpdate, monitor: MonitorDep, session: SessionDep):
    changes = payload.model_dump(exclude_none=True)
    now = utcnow()
    if "url" in changes and changes["url"] != monitor.url:
        services.reset_after_url_change(monitor, now)
    if (
        "interval_minutes" in changes
        and changes["interval_minutes"] != monitor.interval_minutes
        and monitor.last_checked_at is not None
    ):
        # Apply the new interval from the last check, not after the old wait.
        monitor.next_check_at = min(
            monitor.next_check_at,
            monitor.last_checked_at + timedelta(minutes=changes["interval_minutes"]),
        )
    for field, value in changes.items():
        setattr(monitor, field, value)
    session.commit()
    return _read_one(session, monitor)


@admin.post("/{monitor_id}/pause", response_model=MonitorRead)
def pause_monitor(monitor: MonitorDep, session: SessionDep):
    services.pause_monitor(session, monitor, utcnow())
    return _read_one(session, monitor)


@admin.post("/{monitor_id}/resume", response_model=MonitorRead)
def resume_monitor(monitor: MonitorDep, session: SessionDep):
    services.resume_monitor(session, monitor, utcnow())
    return _read_one(session, monitor)


@admin.delete("/{monitor_id}", status_code=204)
def delete_monitor(monitor: MonitorDep, session: SessionDep):
    services.delete_monitor(session, monitor)
    return Response(status_code=204)


@admin.get("/{monitor_id}/checks", response_model=list[CheckRead])
def list_checks(
    monitor: MonitorDep,
    session: SessionDep,
    limit: Annotated[int, Query(ge=1, le=500)] = 50,
):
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
):
    return session.exec(
        select(Incident)
        .where(Incident.monitor_id == monitor.id)
        .order_by(col(Incident.started_at).desc(), col(Incident.id).desc())
        .limit(limit)
    ).all()


# --------------------------------------------------------------------------
# Public API
# --------------------------------------------------------------------------

public = APIRouter(prefix="/api", tags=["public"])


@public.get("/health")
def health():
    return {"status": "ok"}


@public.get("/status", response_model=StatusPage)
def status_page(session: SessionDep):
    now = utcnow()
    monitors = session.exec(select(Monitor).order_by(Monitor.name, Monitor.id)).all()
    uptime = services.uptime_by_monitor(session, now - UPTIME_WINDOW)

    active = [m for m in monitors if not m.paused]
    down = [m for m in active if m.status == STATUS_DOWN]
    if not active:
        overall = "unknown"
    elif not down:
        overall = "operational"
    elif len(down) == len(active):
        overall = "major_outage"
    else:
        overall = "partial_outage"

    # Open incidents, plus every incident that touched the last 7 days.
    rows = session.exec(
        select(Incident, Monitor.name)
        .join(Monitor, Monitor.id == Incident.monitor_id)
        .where(
            or_(
                col(Incident.resolved_at).is_(None),
                Incident.resolved_at >= now - INCIDENT_HISTORY_WINDOW,
            )
        )
        .order_by(col(Incident.started_at).desc(), col(Incident.id).desc())
    ).all()
    incidents = [
        PublicIncident(
            id=incident.id,
            monitor_name=name,
            started_at=incident.started_at,
            resolved_at=incident.resolved_at,
        )
        for incident, name in rows
    ]

    return StatusPage(
        overall=overall,
        monitors=[
            PublicMonitor(
                id=m.id, name=m.name, status=_display_status(m), uptime_24h=uptime.get(m.id)
            )
            for m in monitors
        ],
        open_incidents=[i for i in incidents if i.resolved_at is None],
        recent_incidents=incidents,
        generated_at=now,
    )
