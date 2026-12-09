from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, HttpUrl, StringConstraints, TypeAdapter

URL_MAX_LENGTH = 2048
URL_TOO_LONG = "URL is too long"

Interval = Literal[1, 5, 15]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]

http_url_with_host = TypeAdapter(HttpUrl)


def validate_url(value: str) -> str:
    stripped = value.strip()
    if len(stripped) > URL_MAX_LENGTH:
        raise ValueError(URL_TOO_LONG)

    http_url_with_host.validate_python(stripped)

    return stripped


Url = Annotated[str, AfterValidator(validate_url)]

MonitorStatus = Literal["pending", "up", "down", "paused"]

monitor_status = TypeAdapter[MonitorStatus](MonitorStatus)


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
