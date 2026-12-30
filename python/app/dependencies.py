"""Shared dependencies: settings, the Verify service, and the rate limiters.

Built once at import of the app module and injected with Depends, so tests can
override any of them without patching module globals.
"""

from __future__ import annotations

from fastapi import Depends, Request

from .channel_status import ChannelStatus
from .config import Settings
from .rate_limit import RateLimiter
from .verify_service import VerifyService


class LimiterPair:
    """A per-destination and a per-IP limiter with independent budgets."""

    def __init__(self, by_destination: RateLimiter, by_ip: RateLimiter) -> None:
        self.by_destination = by_destination
        self.by_ip = by_ip


class Limiters:
    def __init__(self, settings: Settings) -> None:
        window = settings.rate_limit_window_seconds
        self.send = LimiterPair(
            by_destination=RateLimiter(settings.send_limit_per_window, window),
            by_ip=RateLimiter(settings.send_limit_per_ip, window),
        )
        self.check = LimiterPair(
            by_destination=RateLimiter(settings.check_limit_per_window, window),
            by_ip=RateLimiter(settings.check_limit_per_ip, window),
        )


def get_app_settings(request: Request) -> Settings:
    """Resolve the settings this app was built with.

    Deliberately reads app.state rather than calling get_settings(): the app
    may have been constructed with explicit settings (tests, embedding), and
    re-reading the environment here would silently use a different source.
    """
    return request.app.state.settings


def get_verify_service(request: Request) -> VerifyService:
    return request.app.state.verify_service


def get_limiters(request: Request) -> Limiters:
    return request.app.state.limiters


def get_channel_status(request: Request) -> ChannelStatus:
    return request.app.state.channel_status


def get_client_ip(request: Request, settings: Settings = Depends(get_app_settings)) -> str:
    """Resolve the caller's IP.

    X-Forwarded-For is only honoured when TRUST_PROXY is on; otherwise a client
    could spoof the header and sidestep the per-IP limit.
    """
    if settings.trust_proxy:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"
