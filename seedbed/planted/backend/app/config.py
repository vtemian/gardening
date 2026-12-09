import os

DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql+psycopg://uptime:uptime@localhost:5432/uptime")
REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379/0")

CHECK_TIMEOUT_SECONDS = 10.0
FAILURES_BEFORE_DOWN = 2

DISPATCH_EVERY_SECONDS = 10.0
CHECK_RETENTION_DAYS = 30
