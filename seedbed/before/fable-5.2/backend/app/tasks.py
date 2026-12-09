from datetime import timedelta

from sqlmodel import Session

from app import config, db, services
from app.celery_app import celery_app
from app.checker import perform_check
from app.models import Monitor, utcnow


@celery_app.task(name="app.tasks.dispatch_due_checks")
def dispatch_due_checks() -> int:
    with Session(db.engine) as session:
        due = services.claim_due_monitors(session, utcnow())
    for monitor_id, interval_minutes in due:
        # A check that waited a full interval in the queue is superseded.
        check_monitor.apply_async(args=[monitor_id], expires=interval_minutes * 60)
    return len(due)


@celery_app.task(name="app.tasks.check_monitor")
def check_monitor(monitor_id: int) -> None:
    with Session(db.engine) as session:
        monitor = session.get(Monitor, monitor_id)
        if monitor is None or monitor.paused:
            return
        url = monitor.url
    # No transaction is held open during the HTTP request.
    checked_at = utcnow()
    outcome = perform_check(url)
    with Session(db.engine) as session:
        services.record_check(session, monitor_id, url, outcome, checked_at)


@celery_app.task(name="app.tasks.prune_old_checks")
def prune_old_checks() -> int:
    with Session(db.engine) as session:
        return services.prune_old_checks(
            session, utcnow() - timedelta(days=config.CHECK_RETENTION_DAYS)
        )
