from datetime import UTC, datetime

from sqlalchemy import DateTime, Dialect, Index, text
from sqlalchemy.types import TypeDecorator
from sqlmodel import Field, SQLModel

NAIVE_DATETIME = "naive datetime not allowed"

STATUS_PENDING = "pending"
STATUS_UP = "up"
STATUS_DOWN = "down"

TABLES = SQLModel.metadata


class UnsavedRowError(Exception):
    pass


def utcnow() -> datetime:
    return datetime.now(UTC)


class UTCDateTime(TypeDecorator[datetime]):
    impl = DateTime(timezone=True)
    cache_ok = True

    def process_bind_param(self, value: datetime | None, _dialect: Dialect) -> datetime | None:
        if value is None:
            return None

        if value.tzinfo is None:
            raise ValueError(NAIVE_DATETIME)

        return value.astimezone(UTC)

    def process_result_value(self, value: datetime | None, _dialect: Dialect) -> datetime | None:
        if value is not None and value.tzinfo is None:
            return value.replace(tzinfo=UTC)

        return value


class Monitor(SQLModel, table=True):
    __tablename__ = "monitors"

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(max_length=100)
    url: str = Field(max_length=2048)
    interval_minutes: int
    paused: bool = False
    status: str = Field(default=STATUS_PENDING, max_length=16)
    consecutive_failures: int = 0
    next_check_at: datetime = Field(default_factory=utcnow, sa_type=UTCDateTime, index=True)
    last_checked_at: datetime | None = Field(default=None, sa_type=UTCDateTime)
    created_at: datetime = Field(default_factory=utcnow, sa_type=UTCDateTime)


class Check(SQLModel, table=True):
    __tablename__ = "checks"
    __table_args__ = (Index("ix_checks_monitor_checked_at", "monitor_id", "checked_at"),)

    id: int | None = Field(default=None, primary_key=True)
    monitor_id: int = Field(foreign_key="monitors.id", ondelete="CASCADE")
    checked_at: datetime = Field(sa_type=UTCDateTime)
    passed: bool
    status_code: int | None = None
    response_time_ms: int
    error: str | None = Field(default=None, max_length=200)


class Incident(SQLModel, table=True):
    __tablename__ = "incidents"
    __table_args__ = (
        Index(
            "uq_incidents_one_open_per_monitor",
            "monitor_id",
            unique=True,
            postgresql_where=text("resolved_at IS NULL"),
            sqlite_where=text("resolved_at IS NULL"),
        ),
        Index("ix_incidents_monitor_started_at", "monitor_id", "started_at"),
    )

    id: int | None = Field(default=None, primary_key=True)
    monitor_id: int = Field(foreign_key="monitors.id", ondelete="CASCADE")
    started_at: datetime = Field(sa_type=UTCDateTime)
    resolved_at: datetime | None = Field(default=None, sa_type=UTCDateTime)


def saved_id(row: Monitor | Check | Incident) -> int:
    if row.id is None:
        raise UnsavedRowError(type(row).__name__)

    return row.id
