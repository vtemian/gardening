import asyncio
import os
from collections.abc import Callable
from datetime import datetime, timedelta
from http import HTTPStatus
from time import perf_counter
from typing import Protocol, cast

import httpx
from celery import Celery
from sqlmodel import Session, col, select

from .db import engine
from .models import Check, Incident, Monitor, now_utc

celery = Celery("uptime", broker=os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/0"))
celery.conf.update(
    task_ignore_result=True,
    worker_prefetch_multiplier=1,
    beat_schedule={"dispatch-due-checks": {"task": "uptime.dispatch", "schedule": 5.0}},
)
INCIDENT_FAILURE_THRESHOLD = 2
PROBE_TIMEOUT_SECONDS = 10


class CheckTask(Protocol):
    def __call__(self, monitor_id: int, scheduled_at: str) -> None: ...

    def apply_async(self, *, args: tuple[int, str], expires: int) -> object: ...


dispatch_task: Callable[[Callable[[], None]], Callable[[], None]] = celery.task(name="uptime.dispatch")
check_task: Callable[[Callable[[int, str], None]], CheckTask] = celery.task(
    name="uptime.check", acks_late=True, reject_on_worker_lost=True
)


async def probe_status_code(url: str) -> int:
    async with (
        asyncio.timeout(PROBE_TIMEOUT_SECONDS),
        httpx.AsyncClient(timeout=PROBE_TIMEOUT_SECONDS, trust_env=False) as client,
        client.stream("GET", url, follow_redirects=False) as response,
    ):
        return response.status_code


async def probe(url: str) -> tuple[int | None, int]:
    started = perf_counter()

    try:
        status_code = await probe_status_code(url)
    except (httpx.HTTPError, TimeoutError, httpx.InvalidURL):
        status_code = None

    return status_code, round((perf_counter() - started) * 1000)


def record_passing_check(session: Session, monitor: Monitor, checked_at: datetime) -> None:
    monitor.consecutive_failures = 0
    monitor.status = "up"
    incident = session.exec(
        select(Incident).where(Incident.monitor_id == monitor.id, col(Incident.resolved_at).is_(None))
    ).one_or_none()
    if incident:
        incident.resolved_at = checked_at


def record_check(session: Session, monitor: Monitor, check: Check) -> None:
    session.add(check)

    if check.passed:
        record_passing_check(session, monitor, check.checked_at)
        return

    monitor.consecutive_failures += 1

    if monitor.consecutive_failures >= INCIDENT_FAILURE_THRESHOLD and monitor.status != "down":
        monitor.status = "down"
        session.add(Incident(monitor_id=cast("int", monitor.id), opened_at=check.checked_at))


@dispatch_task
def dispatch() -> None:
    with Session(engine) as session:
        due = session.exec(
            select(col(Monitor.id), col(Monitor.next_check_at))
            .where(col(Monitor.active).is_(True), Monitor.next_check_at <= now_utc())
            .order_by(col(Monitor.next_check_at))
        ).all()

    for monitor_id, due_at in due:
        run_check.apply_async(args=(cast("int", monitor_id), due_at.isoformat()), expires=60)


@check_task
def run_check(monitor_id: int, scheduled_at: str) -> None:
    with Session(engine) as session:
        run_check_in_transaction(session, monitor_id, scheduled_at)


def run_check_in_transaction(session: Session, monitor_id: int, scheduled_at: str) -> None:
    monitor = session.exec(select(Monitor).where(Monitor.id == monitor_id).with_for_update()).one_or_none()
    started_at = now_utc()
    if (
        monitor is None
        or not monitor.active
        or monitor.next_check_at != datetime.fromisoformat(scheduled_at)
        or monitor.next_check_at > started_at
    ):
        return

    code, elapsed = asyncio.run(probe(monitor.url))
    record_check(
        session,
        monitor,
        Check(
            monitor_id=monitor_id,
            checked_at=now_utc(),
            status_code=code,
            response_time_ms=elapsed,
            passed=code is not None and HTTPStatus.OK <= code < HTTPStatus.BAD_REQUEST,
        ),
    )
    monitor.next_check_at = started_at + timedelta(minutes=monitor.interval_minutes)
    session.commit()
