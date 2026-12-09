from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, HttpUrl, StringConstraints, TypeAdapter

Interval = Literal[1, 5, 15]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]

_http_url = TypeAdapter(HttpUrl)


def _validate_url(value: str) -> str:
    value = value.strip()
    if len(value) > 2048:
        raise ValueError("URL is too long")
    _http_url.validate_python(value)  # http(s) scheme and a host are required
    return value


Url = Annotated[str, AfterValidator(_validate_url)]

# What an admin sees; "paused" overrides the stored state.
MonitorStatus = Literal["pending", "up", "down", "paused"]


class MonitorCreate(BaseModel):
    name: Name
    url: Url
    interval_minutes: Interval


class MonitorUpdate(BaseModel):
    name: Name | None = None
    url: Url | None = None
    interval_minutes: Interval | None = None


class MonitorRead(BaseModel):
    id: int
    name: str
    url: str
    interval_minutes: int
    paused: bool
    status: MonitorStatus
    uptime_24h: float | None
    last_checked_at: datetime | None
    created_at: datetime


class CheckRead(BaseModel):
    id: int
    checked_at: datetime
    passed: bool
    status_code: int | None
    response_time_ms: int
    error: str | None


class IncidentRead(BaseModel):
    id: int
    started_at: datetime
    resolved_at: datetime | None


# --- Public status page: names only, never URLs. ---


class PublicMonitor(BaseModel):
    id: int
    name: str
    status: MonitorStatus
    uptime_24h: float | None


class PublicIncident(BaseModel):
    id: int
    monitor_name: str
    started_at: datetime
    resolved_at: datetime | None


OverallStatus = Literal["operational", "partial_outage", "major_outage", "unknown"]


class StatusPage(BaseModel):
    overall: OverallStatus
    monitors: list[PublicMonitor]
    open_incidents: list[PublicIncident]
    recent_incidents: list[PublicIncident]
    generated_at: datetime
