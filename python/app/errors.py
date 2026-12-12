"""Maps Twilio Verify v2 error codes to safe HTTP responses.

Reference: https://www.twilio.com/docs/verify/api/error-codes
"""

from __future__ import annotations

from dataclasses import dataclass, field

from twilio.base.exceptions import TwilioRestException


@dataclass(frozen=True)
class ApiError(Exception):
    """An error already shaped for the client. `message` is safe to display."""

    status: int
    code: str
    message: str
    retry_after_seconds: int | None = None
    twilio_code: int | None = None
    details: dict[str, object] = field(default_factory=dict)

    def __str__(self) -> str:  # pragma: no cover - debugging aid
        return f"{self.code}: {self.message}"


@dataclass(frozen=True)
class _Mapped:
    status: int
    code: str
    message: str


# Codes we translate deliberately. Anything else becomes a generic 502 so we
# never leak Twilio's wording or account details to an untrusted caller.
_TWILIO_ERRORS: dict[int, _Mapped] = {
    20404: _Mapped(
        404,
        "verification_not_found",
        "No active verification for this destination. Request a new code.",
    ),
    60200: _Mapped(400, "invalid_parameter", "That phone number or email address is not valid."),
    60202: _Mapped(429, "max_check_attempts", "Too many incorrect attempts. Request a new code."),
    60203: _Mapped(
        429,
        "max_send_attempts",
        "Too many codes sent. Wait a few minutes before trying again.",
    ),
    60205: _Mapped(
        400,
        "channel_unsupported_for_destination",
        "That number cannot receive SMS. Try a different number or channel.",
    ),
    60212: _Mapped(
        429,
        "concurrent_requests",
        "A verification is already in flight for this destination. Try again shortly.",
    ),
    60220: _Mapped(
        400,
        "destination_requires_vetting",
        "This destination is not enabled for your account.",
    ),
    60222: _Mapped(
        500,
        "email_sender_unverified",
        "Email verification is not configured correctly. Contact support.",
    ),
    60223: _Mapped(
        400, "channel_disabled", "That verification channel is disabled for this service."
    ),
    # What Twilio actually returns when you send channel=email to a service
    # with no SendGrid integration. Distinct from 60223 and easy to miss: the
    # docs for the email channel point at 60223, but an unconfigured
    # integration surfaces here.
    60428: _Mapped(
        400, "channel_disabled", "That verification channel is disabled for this service."
    ),
    60440: _Mapped(500, "service_misconfigured", "Verification is temporarily unavailable."),
    60238: _Mapped(
        403,
        "blocked_by_fraud_guard",
        "This verification request was blocked. Try a different destination.",
    ),
    60245: _Mapped(429, "messaging_limit_exceeded", "Messaging limits exceeded. Try again later."),
    60410: _Mapped(
        403,
        "destination_not_permitted",
        "Verification to that destination is not permitted for this account.",
    ),
    # Trial account sending to a number that is not a Verified Caller ID.
    # Listed explicitly because Twilio returns HTTP 403 for it, which the
    # fallback would otherwise report as upstream_auth_failed - sending an
    # operator to re-check credentials that are in fact working.
    21608: _Mapped(
        403,
        "destination_not_verified",
        "Verification to that destination is not permitted for this account.",
    ),
}

# Service misconfiguration: our fault, not the caller's.
_OUR_FAULT = frozenset({60204, 60217, 60239})

_UNAVAILABLE = "Verification is temporarily unavailable."


def to_api_error(error: BaseException) -> ApiError:
    """Convert any exception into an ApiError with a client-safe message."""
    if isinstance(error, ApiError):
        return error

    if isinstance(error, TwilioRestException):
        twilio_code = error.code
        mapped = _TWILIO_ERRORS.get(twilio_code) if twilio_code else None
        if mapped is not None:
            return ApiError(
                status=mapped.status,
                code=mapped.code,
                message=mapped.message,
                twilio_code=twilio_code,
            )
        if twilio_code in _OUR_FAULT:
            return ApiError(500, "service_misconfigured", _UNAVAILABLE, twilio_code=twilio_code)
        if error.status in (401, 403):
            return ApiError(500, "upstream_auth_failed", _UNAVAILABLE, twilio_code=twilio_code)
        return ApiError(502, "upstream_error", _UNAVAILABLE, twilio_code=twilio_code)

    return ApiError(502, "upstream_error", _UNAVAILABLE)
