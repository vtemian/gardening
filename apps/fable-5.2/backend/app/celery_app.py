from celery import Celery
from celery.schedules import crontab

from app import config

celery_app = Celery("uptime", broker=config.REDIS_URL, include=["app.tasks"])
celery_app.conf.update(
    task_ignore_result=True,
    timezone="UTC",
    broker_connection_retry_on_startup=True,
    task_time_limit=60,
    beat_schedule={
        "dispatch-due-checks": {
            "task": "app.tasks.dispatch_due_checks",
            "schedule": config.DISPATCH_EVERY_SECONDS,
            # Do not pile up while the worker is away.
            "options": {"expires": config.DISPATCH_EVERY_SECONDS},
        },
        "prune-old-checks": {
            "task": "app.tasks.prune_old_checks",
            "schedule": crontab(hour=3, minute=0),
        },
    },
)
