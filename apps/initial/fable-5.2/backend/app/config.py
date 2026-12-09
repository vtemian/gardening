import os

DATABASE_URL = os.environ.get(
    "DATABASE_URL", "postgresql+psycopg://uptime:uptime@localhost:5432/uptime"
)
REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379/0")

# Monitoring rules.
ALLOWED_INTERVALS_MINUTES = (1, 5, 15)
CHECK_TIMEOUT_SECONDS = 10.0
FAILURES_BEFORE_DOWN = 2

# How often the scheduler looks for monitors that are due.
DISPATCH_EVERY_SECONDS = 10.0
# Checks older than this are deleted by a daily cleanup task.
CHECK_RETENTION_DAYS = 30
