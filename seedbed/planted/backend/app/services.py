from datetime import datetime, timedelta
from typing import NamedTuple

from sqlalchemy import case, delete, func
from sqlmodel import Session, col, select

from app import config
from app.checker import CheckOutcome
from app.models import STATUS_DOWN, STATUS_PENDING, STATUS_UP, Check, Incident, Monitor, saved_id

MAX_SCHEDULING_LAG = timedelta(seconds=2 * config.DISPATCH_EVERY_SECONDS)


class DueCheck(NamedTuple):
    monitor_id: int
    interval_minutes: int


def steady_or_restarted_cadence(monitor: Monitor, now: datetime) -> datetime:
    interval = timedelta(minutes=monitor.interval_minutes)

    if now - monitor.next_check_at > MAX_SCHEDULING_LAG:
        return now + interval

    return monitor.next_check_at + interval


def claim_due_monitors(session: Session, now: datetime) -> list[DueCheck]:
    due = session.exec(
        select(Monitor)
        .where(col(Monitor.paused).is_(False), Monitor.next_check_at <= now)
        .with_for_update(skip_locked=True)
    ).all()

    for monitor in due:
        monitor.next_check_at = steady_or_restarted_cadence(monitor, now)

    claimed = [DueCheck(saved_id(monitor), monitor.interval_minutes) for monitor in due]
    session.commit()

    return claimed


def resolve_open_incident(session: Session, monitor_id: int, resolved_at: datetime) -> None:
    incident = session.exec(
        select(Incident).where(Incident.monitor_id == monitor_id, col(Incident.resolved_at).is_(None))
    ).first()
    if incident is not None:
        incident.resolved_at = resolved_at


def count_failure(session: Session, monitor: Monitor, monitor_id: int, checked_at: datetime) -> None:
    monitor.consecutive_failures += 1
    if monitor.consecutive_failures >= config.FAILURES_BEFORE_DOWN and monitor.status != STATUS_DOWN:
        monitor.status = STATUS_DOWN
        session.add(Incident(monitor_id=monitor_id, started_at=checked_at))


def record_check(
    session: Session, monitor_id: int, url: str, outcome: CheckOutcome, checked_at: datetime
) -> Check | None:
    monitor = session.exec(select(Monitor).where(Monitor.id == monitor_id).with_for_update()).first()
    if monitor is None or monitor.paused or monitor.url != url:
        session.rollback()

        return None

    check = Check(
        monitor_id=monitor_id,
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
        resolve_open_incident(session, monitor_id, checked_at)
    else:
        count_failure(session, monitor, monitor_id, checked_at)

    session.commit()
    session.refresh(check)

    return check


def pause_monitor(session: Session, monitor: Monitor, now: datetime) -> None:
    if monitor.paused:
        return

    monitor.paused = True
    monitor.status = STATUS_PENDING
    monitor.consecutive_failures = 0
    resolve_open_incident(session, saved_id(monitor), now)
    session.commit()


def resume_monitor(session: Session, monitor: Monitor, now: datetime) -> None:
    if not monitor.paused:
        return

    monitor.paused = False
    monitor.next_check_at = now
    session.commit()


def reset_after_url_change(monitor: Monitor, now: datetime) -> None:
    monitor.consecutive_failures = 0
    if not monitor.paused:
        monitor.next_check_at = now


def apply_interval_from_last_check(monitor: Monitor, interval_minutes: int) -> None:
    if interval_minutes == monitor.interval_minutes or monitor.last_checked_at is None:
        return

    monitor.next_check_at = min(monitor.next_check_at, monitor.last_checked_at + timedelta(minutes=interval_minutes))


def delete_monitor(session: Session, monitor: Monitor) -> None:
    session.exec(delete(Check).where(col(Check.monitor_id) == monitor.id))
    session.exec(delete(Incident).where(col(Incident.monitor_id) == monitor.id))
    session.delete(monitor)
    session.commit()


def uptime_by_monitor(session: Session, since: datetime) -> dict[int, float]:
    rows = session.exec(
        select(
            Check.monitor_id,
            func.count(),
            func.sum(case((col(Check.passed).is_(True), 1), else_=0)),
        )
        .where(Check.checked_at >= since)
        .group_by(col(Check.monitor_id))
    ).all()

    return {monitor_id: 100.0 * passed / total for monitor_id, total, passed in rows}


def prune_old_checks(session: Session, before: datetime) -> int:
    result = session.exec(delete(Check).where(col(Check.checked_at) < before))
    session.commit()

    return result.rowcount


def _latest_passed(monitors: list[Monitor], checks: list[Check]) -> list[Check]:
    # newest passing check per monitor
    found = []
    for monitor in monitors:
        for check in checks:
            if check.monitor_id == monitor.id and check.passed:
                found.append(check)
    return found
