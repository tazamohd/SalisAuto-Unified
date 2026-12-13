"""Verify endpoints."""

from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, Response
from twilio.base.exceptions import TwilioRestException

from .channel_status import ChannelStatus
from .config import VERIFICATION_TTL_SECONDS, Settings
from .dependencies import (
    LimiterPair,
    Limiters,
    get_app_settings,
    get_channel_status,
    get_client_ip,
    get_limiters,
    get_verify_service,
)
from .errors import ApiError
from .rate_limit import hash_key
from .schemas import (
    CheckRequest,
    CheckResponse,
    ErrorResponse,
    HealthResponse,
    StartRequest,
    StartResponse,
)
from .validation import (
    Invalid,
    infer_channel,
    mask_destination,
    validate_channel,
    validate_code,
    validate_destination,
)
from .verify_service import VerifyService

logger = logging.getLogger("verify")

router = APIRouter()

_ERROR_RESPONSES: dict[int | str, dict[str, object]] = {
    400: {"model": ErrorResponse, "description": "Invalid request"},
    429: {"model": ErrorResponse, "description": "Rate limited"},
    502: {"model": ErrorResponse, "description": "Upstream failure"},
}


def _enforce_limit(pair: LimiterPair, destination: str, ip: str) -> None:
    """Apply the per-destination and per-IP limits.

    Per-destination stops one target being spammed from many IPs; per-IP stops
    one client walking through many targets. The budgets are independent.
    """
    checks = (
        (pair.by_destination, f"to:{hash_key(destination)}"),
        (pair.by_ip, f"ip:{hash_key(ip)}"),
    )
    for limiter, key in checks:
        decision = limiter.consume(key)
        if not decision.allowed:
            raise ApiError(
                status=429,
                code="rate_limited",
                message="Too many requests. Try again shortly.",
                retry_after_seconds=decision.retry_after_seconds,
            )


def _bad_request(message: str) -> ApiError:
    return ApiError(status=400, code="invalid_request", message=message)


@router.get("/health", response_model=HealthResponse)
async def health(
    response: Response,
    settings: Settings = Depends(get_app_settings),
    channel_status: ChannelStatus = Depends(get_channel_status),
) -> HealthResponse:
    healthy = channel_status.healthy
    if not healthy:
        # A channel Twilio has refused is a real degradation, and worth a
        # non-2xx so an uptime check notices without parsing the body.
        response.status_code = 503

    return HealthResponse(
        status="ok" if healthy else "degraded",
        channels=list(settings.channels),
        service_sid=settings.masked_service_sid,
        channel_status=channel_status.snapshot(),
    )


@router.post(
    "/verify/start",
    response_model=StartResponse,
    status_code=202,
    responses=_ERROR_RESPONSES,
)
async def start_verification(
    body: StartRequest,
    settings: Settings = Depends(get_app_settings),
    verify: VerifyService = Depends(get_verify_service),
    limiters: Limiters = Depends(get_limiters),
    channel_status: ChannelStatus = Depends(get_channel_status),
    ip: str = Depends(get_client_ip),
) -> StartResponse:
    channel_result = validate_channel(body.channel or settings.channels[0], settings.channels)
    if isinstance(channel_result, Invalid):
        raise _bad_request(channel_result.error)
    channel = channel_result.value

    to_result = validate_destination(body.to, channel)
    if isinstance(to_result, Invalid):
        raise _bad_request(to_result.error)
    to = to_result.value

    _enforce_limit(limiters.send, to, ip)

    # Record what Twilio makes of this channel. Only outcomes from here on
    # count: everything above failed locally and never reached Twilio, so it is
    # no evidence either way about whether the channel is configured.
    try:
        result = await verify.send(to=to, channel=channel)
    except TwilioRestException as error:
        channel_status.record(channel, ok=False, twilio_code=error.code)
        raise
    except Exception:
        channel_status.record(channel, ok=False, twilio_code=None)
        raise
    channel_status.record(channel, ok=True)

    logger.info(
        "verification sent",
        extra={
            "channel": result.channel,
            "to": mask_destination(to),
            "status": result.status,
            "verification_sid": result.sid,
        },
    )

    return StartResponse(
        status=result.status,
        channel=result.channel,
        to=mask_destination(to),
        expires_in_seconds=VERIFICATION_TTL_SECONDS,
    )


@router.post("/verify/check", response_model=CheckResponse, responses=_ERROR_RESPONSES)
async def check_verification(
    body: CheckRequest,
    settings: Settings = Depends(get_app_settings),
    verify: VerifyService = Depends(get_verify_service),
    limiters: Limiters = Depends(get_limiters),
    ip: str = Depends(get_client_ip),
) -> CheckResponse:
    # The channel is only needed to pick the right validator; a caller does not
    # have to remember which one it used to send.
    if body.channel:
        channel_result = validate_channel(body.channel, settings.channels)
        if isinstance(channel_result, Invalid):
            raise _bad_request(channel_result.error)
        channel = channel_result.value
    else:
        inferred = infer_channel(body.to.strip())
        if inferred is None:
            raise _bad_request(
                '"to" must be a phone number in E.164 format or an email address.'
            )
        channel = inferred

    to_result = validate_destination(body.to, channel)
    if isinstance(to_result, Invalid):
        raise _bad_request(to_result.error)
    to = to_result.value

    code_result = validate_code(body.code)
    if isinstance(code_result, Invalid):
        raise _bad_request(code_result.error)

    _enforce_limit(limiters.check, to, ip)

    result = await verify.check(to=to, code=code_result.value)

    if result.valid:
        # Clear this destination's counters so a verified user is not blocked
        # by their own successful attempt sequence. The per-IP counters stay
        # put: clearing them would let one client reset its own budget by
        # completing a single verification.
        destination_key = f"to:{hash_key(to)}"
        limiters.send.by_destination.reset(destination_key)
        limiters.check.by_destination.reset(destination_key)

    logger.info(
        "verification checked",
        extra={"to": mask_destination(to), "status": result.status, "valid": result.valid},
    )

    # A wrong code is a normal outcome, not an error: 200 with valid=false.
    return CheckResponse(status=result.status, valid=result.valid, to=mask_destination(to))
