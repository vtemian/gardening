from datetime import UTC, datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, Field, HttpUrl, StringConstraints

UtcTimestamp = Annotated[datetime, AfterValidator(lambda value: value.replace(tzinfo=UTC))]
Status = Literal["up", "down", "pending", "paused"]


class MonitorInput(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    url: HttpUrl
    interval_minutes: Literal[1, 5, 15]


class MonitorView(BaseModel):
    id: int
    name: str
    url: str
    interval_minutes: int
    active: bool
    status: Status


class CheckView(BaseModel):
    id: int
    checked_at: UtcTimestamp
    status_code: int | None
    response_time_ms: int
    passed: bool


class IncidentView(BaseModel):
    id: int
    opened_at: UtcTimestamp
    resolved_at: UtcTimestamp | None


class MonitorDetail(MonitorView):
    checks: list[CheckView]
    incidents: list[IncidentView]


class PublicMonitor(BaseModel):
    name: str
    status: Status
    uptime_24h: float | None = Field(ge=0, le=100)


class PublicIncident(IncidentView):
    monitor_name: str


class PublicStatus(BaseModel):
    overall: Literal["operational", "disrupted", "pending"]
    monitors: list[PublicMonitor]
    open_incidents: list[PublicIncident]
    recent_incidents: list[PublicIncident]
