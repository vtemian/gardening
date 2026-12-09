import asyncio
import os
from datetime import datetime, timedelta
from time import perf_counter

import httpx
from celery import Celery
from sqlmodel import Session, select

from .db import engine
from .models import Check, Incident, Monitor, now_utc

celery = Celery("uptime", broker=os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/0"))
celery.conf.update(
    task_ignore_result=True,
    worker_prefetch_multiplier=1,
    beat_schedule={"dispatch-due-checks": {"task": "uptime.dispatch", "schedule": 5.0}},
)


async def probe(url: str) -> tuple[int | None, int]:
    started = perf_counter()
    try:
        async with asyncio.timeout(10):
            async with httpx.AsyncClient(timeout=10, trust_env=False) as client:
                async with client.stream("GET", url, follow_redirects=False) as response:
                    status_code = response.status_code
    except (httpx.HTTPError, TimeoutError, httpx.InvalidURL):
        status_code = None
    return status_code, round((perf_counter() - started) * 1000)


def record_check(session: Session, monitor: Monitor, check: Check) -> None:
    session.add(check)
    if check.passed:
        monitor.consecutive_failures = 0
        monitor.status = "up"
        incident = session.exec(
            select(Incident).where(
                Incident.monitor_id == monitor.id, Incident.resolved_at.is_(None)
            )
        ).one_or_none()
        if incident:
            incident.resolved_at = check.checked_at
    else:
        monitor.consecutive_failures += 1
        if monitor.consecutive_failures >= 2 and monitor.status != "down":
            monitor.status = "down"
            session.add(Incident(monitor_id=monitor.id, opened_at=check.checked_at))


@celery.task(name="uptime.dispatch")
def dispatch():
    with Session(engine) as session:
        due = session.exec(
            select(Monitor.id, Monitor.next_check_at)
            .where(Monitor.active.is_(True), Monitor.next_check_at <= now_utc())
            .order_by(Monitor.next_check_at)
        ).all()
    for monitor_id, due_at in due:
        run_check.apply_async(args=(monitor_id, due_at.isoformat()), expires=60)


@celery.task(name="uptime.check", acks_late=True, reject_on_worker_lost=True)
def run_check(monitor_id: int, scheduled_at: str):
    with Session(engine) as session:
        # Serialize checks and admin changes for the same monitor.
        monitor = session.exec(
            select(Monitor).where(Monitor.id == monitor_id).with_for_update()
        ).one_or_none()
        started_at = now_utc()
        if (
            monitor is None
            or not monitor.active
            or monitor.next_check_at != datetime.fromisoformat(scheduled_at)
            or monitor.next_check_at > started_at
        ):
            return

        code, elapsed = asyncio.run(probe(monitor.url))
        record_check(session, monitor, Check(
            monitor_id=monitor_id,
            checked_at=now_utc(),
            status_code=code,
            response_time_ms=elapsed,
            passed=code is not None and 200 <= code < 400,
        ))
        monitor.next_check_at = started_at + timedelta(minutes=monitor.interval_minutes)
        session.commit()
