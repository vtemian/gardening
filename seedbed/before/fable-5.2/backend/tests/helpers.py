from datetime import datetime, timedelta, timezone

from sqlmodel import Session

from app import services
from app.checker import CheckOutcome
from app.models import Monitor

T0 = datetime(2026, 1, 1, 12, 0, tzinfo=timezone.utc)
OK = CheckOutcome(passed=True, status_code=200, response_time_ms=42)
FAIL = CheckOutcome(passed=False, status_code=500, response_time_ms=42)


def minutes(n: float) -> timedelta:
    return timedelta(minutes=n)


def make_monitor(session: Session, **kwargs) -> Monitor:
    values = {"name": "API", "url": "https://secret.example.com/health", "interval_minutes": 1}
    monitor = Monitor(**(values | kwargs))
    session.add(monitor)
    session.commit()
    session.refresh(monitor)
    return monitor


def record(session: Session, monitor: Monitor, outcome: CheckOutcome, at: datetime):
    return services.record_check(session, monitor.id, monitor.url, outcome, at)
