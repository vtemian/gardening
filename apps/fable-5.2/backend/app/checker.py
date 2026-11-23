"""The HTTP probe. No database access here."""

import asyncio
import time
from dataclasses import dataclass

import httpx

from app import config


@dataclass
class CheckOutcome:
    passed: bool
    status_code: int | None
    response_time_ms: int
    error: str | None = None


async def _probe(url: str, transport: httpx.AsyncBaseTransport | None) -> int:
    # Redirects are not followed: a 3xx answer is itself a passing result.
    async with httpx.AsyncClient(
        follow_redirects=False,
        transport=transport,
        headers={"User-Agent": "uptime-monitor/1.0"},
    ) as client:
        # Streaming: the status line is enough, the body is never downloaded.
        async with client.stream("GET", url) as response:
            return response.status_code


async def _probe_with_deadline(
    url: str, timeout: float, transport: httpx.AsyncBaseTransport | None
) -> int:
    # One deadline for the whole request (DNS + connect + TLS + headers),
    # where httpx's own timeouts apply to each phase separately.
    async with asyncio.timeout(timeout):
        return await _probe(url, transport)


def perform_check(
    url: str,
    timeout: float = config.CHECK_TIMEOUT_SECONDS,
    transport: httpx.AsyncBaseTransport | None = None,
) -> CheckOutcome:
    started = time.perf_counter()
    status_code: int | None = None
    error: str | None = None
    try:
        status_code = asyncio.run(_probe_with_deadline(url, timeout, transport))
    except (TimeoutError, httpx.TimeoutException):
        error = f"Timed out after {timeout:g}s"
    except (httpx.HTTPError, httpx.InvalidURL, OSError, ValueError) as exc:
        error = (str(exc) or type(exc).__name__)[:200]
    elapsed_ms = round((time.perf_counter() - started) * 1000)
    return CheckOutcome(
        passed=status_code is not None and 200 <= status_code < 400,
        status_code=status_code,
        response_time_ms=elapsed_ms,
        error=error,
    )
