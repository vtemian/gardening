"""Monitoring rules: scheduling, recording checks, incidents, uptime."""

from datetime import datetime, timedelta

from sqlalchemy import case, delete, func
from sqlmodel import Session, col, select

from app import config
from app.checker import CheckOutcome
from app.models import STATUS_DOWN, STATUS_PENDING, STATUS_UP, Check, Incident, Monitor


MAX_SCHEDULING_LAG = timedelta(seconds=2 * config.DISPATCH_EVERY_SECONDS)


def claim_due_monitors(session: Session, now: datetime) -> list[tuple[int, int]]:
    """Return (id, interval_minutes) of monitors due for a check and schedule
    their next one, so that each due check is handed out exactly once."""
    due = session.exec(
        select(Monitor)
        .where(col(Monitor.paused).is_(False), Monitor.next_check_at <= now)
        .with_for_update(skip_locked=True)
    ).all()
    claimed = []
    for monitor in due:
        interval = timedelta(minutes=monitor.interval_minutes)
        # Keep a steady cadence despite the scheduler's granularity. If this
        # check is later than that (worker was down, monitor just resumed),
        # restart the cadence from now so checks are a full interval apart.
        next_at = monitor.next_check_at + interval
        if now - monitor.next_check_at > MAX_SCHEDULING_LAG:
            next_at = now + interval
        monitor.next_check_at = next_at
        claimed.append((monitor.id, monitor.interval_minutes))
    session.commit()
    return claimed


def _open_incident(session: Session, monitor_id: int) -> Incident | None:
    return session.exec(
        select(Incident).where(
            Incident.monitor_id == monitor_id, col(Incident.resolved_at).is_(None)
        )
    ).first()


def record_check(
    session: Session, monitor_id: int, url: str, outcome: CheckOutcome, checked_at: datetime
) -> Check | None:
    """Store a check result and update the monitor state and incidents.

    The result is dropped (returns None) when the monitor was deleted, paused
    or pointed at another URL while the request was in flight.
    """
    monitor = session.exec(
        select(Monitor).where(Monitor.id == monitor_id).with_for_update()
    ).first()
    if monitor is None or monitor.paused or monitor.url != url:
        session.rollback()
        return None

    check = Check(
        monitor_id=monitor.id,
        checked_at=checked_at,
        passed=outcome.passed,
        status_code=outcome.status_code,
        response_time_ms=outcome.response_time_ms,
        error=outcome.error,
    )
    session.add(check)
    monitor.last_checked_at = checked_at

    if outcome.passed:
        monitor.consecutive_failures = 0
        monitor.status = STATUS_UP
        incident = _open_incident(session, monitor.id)
        if incident is not None:
            incident.resolved_at = checked_at
    else:
        monitor.consecutive_failures += 1
        if (
            monitor.consecutive_failures >= config.FAILURES_BEFORE_DOWN
            and monitor.status != STATUS_DOWN
        ):
            monitor.status = STATUS_DOWN
            session.add(Incident(monitor_id=monitor.id, started_at=checked_at))

    session.commit()
    session.refresh(check)
    return check


def pause_monitor(session: Session, monitor: Monitor, now: datetime) -> None:
    """Stop checking. An open incident is closed: nothing is watching the
    monitor any more, so it cannot stay "down" indefinitely."""
    if monitor.paused:
        return
    monitor.paused = True
    monitor.status = STATUS_PENDING
    monitor.consecutive_failures = 0
    incident = _open_incident(session, monitor.id)
    if incident is not None:
        incident.resolved_at = now
    session.commit()


def resume_monitor(session: Session, monitor: Monitor, now: datetime) -> None:
    if not monitor.paused:
        return
    monitor.paused = False
    monitor.next_check_at = now  # check right away
    session.commit()


def reset_after_url_change(monitor: Monitor, now: datetime) -> None:
    """A new URL is a new target: the failure streak of the old one does not
    count against it. An open incident stays open until the new URL passes."""
    monitor.consecutive_failures = 0
    if not monitor.paused:
        monitor.next_check_at = now


def delete_monitor(session: Session, monitor: Monitor) -> None:
    session.exec(delete(Check).where(col(Check.monitor_id) == monitor.id))
    session.exec(delete(Incident).where(col(Incident.monitor_id) == monitor.id))
    session.delete(monitor)
    session.commit()


def uptime_by_monitor(session: Session, since: datetime) -> dict[int, float]:
    """Percentage of passing checks since `since`, per monitor that has any."""
    rows = session.exec(
        select(
            Check.monitor_id,
            func.count(),
            func.sum(case((col(Check.passed).is_(True), 1), else_=0)),
        )
        .where(Check.checked_at >= since)
        .group_by(Check.monitor_id)
    ).all()
    return {monitor_id: 100.0 * passed / total for monitor_id, total, passed in rows}


def prune_old_checks(session: Session, before: datetime) -> int:
    result = session.exec(delete(Check).where(col(Check.checked_at) < before))
    session.commit()
    return result.rowcount
