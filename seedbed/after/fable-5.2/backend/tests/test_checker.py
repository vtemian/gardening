import asyncio

import httpx
import pytest

from app import config
from app.checker import perform_check

CONNECTION_REFUSED = "connection refused"


@pytest.mark.parametrize(
    "status_code,passed",
    [(200, True), (204, True), (301, True), (399, True), (400, False), (404, False), (500, False), (199, False)],
)
def test_passes_on_2xx_and_3xx_only(status_code: int, passed: bool) -> None:
    transport = httpx.MockTransport(lambda request: httpx.Response(status_code))
    outcome = perform_check("https://example.com", transport=transport)
    assert outcome.passed is passed
    assert outcome.status_code == status_code
    assert outcome.response_time_ms >= 0
    assert outcome.error is None


def test_uses_get_and_does_not_follow_redirects() -> None:
    seen = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append((request.method, str(request.url)))

        return httpx.Response(302, headers={"Location": "https://example.com/next"})

    outcome = perform_check("https://example.com/", transport=httpx.MockTransport(handler))
    assert seen == [("GET", "https://example.com/")]
    assert outcome.status_code == 302 and outcome.passed


def test_connection_error_fails_without_status_code() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError(CONNECTION_REFUSED)

    outcome = perform_check("https://example.com", transport=httpx.MockTransport(handler))
    assert not outcome.passed
    assert outcome.status_code is None
    assert outcome.error is not None
    assert CONNECTION_REFUSED in outcome.error


def test_overall_timeout_is_enforced() -> None:
    async def handler(request: httpx.Request) -> httpx.Response:
        await asyncio.sleep(5)

        return httpx.Response(200)

    outcome = perform_check("https://example.com", timeout=0.1, transport=httpx.MockTransport(handler))
    assert not outcome.passed
    assert outcome.status_code is None
    assert outcome.error is not None
    assert "Timed out" in outcome.error
    assert outcome.response_time_ms < 2000


def test_default_timeout_is_10_seconds() -> None:
    assert config.CHECK_TIMEOUT_SECONDS == 10
