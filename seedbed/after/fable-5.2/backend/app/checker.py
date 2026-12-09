import asyncio
import time
from dataclasses import dataclass
from http import HTTPStatus

import httpx

from app import config


@dataclass
class CheckOutcome:
    passed: bool
    status_code: int | None
    response_time_ms: int
    error: str | None = None


async def status_code_within_deadline(url: str, timeout: float, transport: httpx.AsyncBaseTransport | None) -> int:
    async with (
        asyncio.timeout(timeout),
        httpx.AsyncClient(
            follow_redirects=False,
            transport=transport,
            headers={"User-Agent": "uptime-monitor/1.0"},
        ) as client,
        client.stream("GET", url) as response,
    ):
        return response.status_code


def perform_check(
    url: str,
    timeout: float = config.CHECK_TIMEOUT_SECONDS,
    transport: httpx.AsyncBaseTransport | None = None,
) -> CheckOutcome:
    started = time.perf_counter()
    status_code: int | None = None
    error: str | None = None

    try:
        status_code = asyncio.run(status_code_within_deadline(url, timeout, transport))
    except (TimeoutError, httpx.TimeoutException):
        error = f"Timed out after {timeout:g}s"
    except (httpx.HTTPError, httpx.InvalidURL, OSError, ValueError) as failure:
        message = str(failure) or type(failure).__name__
        error = message[:200]

    elapsed_ms = round((time.perf_counter() - started) * 1000)

    return CheckOutcome(
        passed=status_code is not None and HTTPStatus.OK <= status_code < HTTPStatus.BAD_REQUEST,
        status_code=status_code,
        response_time_ms=elapsed_ms,
        error=error,
    )
