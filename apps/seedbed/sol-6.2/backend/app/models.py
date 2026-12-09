from datetime import UTC, datetime

from sqlalchemy import Index
from sqlmodel import Field, SQLModel


def now_utc() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


class Monitor(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    name: str
    url: str
    interval_minutes: int
    active: bool = True
    status: str = "pending"
    consecutive_failures: int = 0
    next_check_at: datetime = Field(default_factory=now_utc, index=True)


class Check(SQLModel, table=True):
    __table_args__ = (Index("ix_check_monitor_time", "monitor_id", "checked_at"),)

    id: int | None = Field(default=None, primary_key=True)
    monitor_id: int = Field(foreign_key="monitor.id", ondelete="CASCADE")
    checked_at: datetime
    status_code: int | None
    response_time_ms: int
    passed: bool


class Incident(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    monitor_id: int = Field(foreign_key="monitor.id", ondelete="CASCADE", index=True)
    opened_at: datetime
    resolved_at: datetime | None = None


metadata = SQLModel.metadata
