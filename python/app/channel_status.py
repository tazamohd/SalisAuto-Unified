"""Tracks what we actually know about each channel's readiness.

Why this exists: Twilio exposes no API for reading whether a Verify service has
an email integration. GET /v2/Services/{Sid} returns sub-objects for push,
totp, whatsapp and passkeys -- but nothing for email. The integration is
created in the console (Settings -> Email Integration) and linked to a service
there, and nothing in the REST API reports that link.

So readiness cannot be checked up front; it can only be *observed* from how
Twilio answers a real send. This records those observations so an operator can
read the current state from /api/health instead of guessing from logs.

States:
    unknown        nothing sent on this channel yet since boot
    ready          a send succeeded
    unconfigured   Twilio says the channel is not set up on this service
    misconfigured  the channel exists but our settings are wrong (bad sender)
"""

from __future__ import annotations

import threading
from dataclasses import dataclass
from datetime import datetime, timezone

UNKNOWN = "unknown"
READY = "ready"
UNCONFIGURED = "unconfigured"
MISCONFIGURED = "misconfigured"

#: Twilio codes meaning "this channel is not set up on this service".
UNCONFIGURED_CODES = frozenset(
    {
        60217,  # no Mailer associated with the service - what Twilio actually returns
        60223,  # channel disabled for this service
        60428,  # unsupported channel - email with no SendGrid integration
        60440,  # unsupported verification content type - email integration missing
    }
)

#: Twilio codes meaning the channel exists but our configuration is wrong.
MISCONFIGURED_CODES = frozenset(
    {
        60222,  # 'from' does not match a verified SendGrid sender identity
    }
)

#: Operator-facing explanations. Never returned to an end user -- only to
#: /api/health, which is for whoever runs the service.
_HINTS = {
    (UNCONFIGURED, "email"): (
        "Twilio rejected the email channel. Connect a SendGrid email integration in "
        "the Twilio console (Settings -> Email Integration), then link it to this "
        "Verify service under Verify -> Services -> your service -> Email."
    ),
    (UNCONFIGURED, "sms"): (
        "Twilio rejected the SMS channel for this service. Check that SMS is enabled "
        "on the Verify service and that the destination country is permitted."
    ),
    (MISCONFIGURED, "email"): (
        "The email integration exists but rejected the sender address. "
        "VERIFY_EMAIL_FROM must exactly match a verified SendGrid sender identity."
    ),
}


@dataclass(frozen=True)
class _Entry:
    state: str
    twilio_code: int | None = None
    at: str | None = None


class ChannelStatus:
    """Per-channel readiness, learned from real send outcomes."""

    def __init__(self, channels: tuple[str, ...] | list[str]) -> None:
        # Guarded because uvicorn may serve requests from a threadpool, so two
        # sends can record concurrently.
        self._lock = threading.Lock()
        self._by_channel: dict[str, _Entry] = {c: _Entry(UNKNOWN) for c in channels}

    def record(self, channel: str, *, ok: bool, twilio_code: int | None = None) -> None:
        """Record the outcome of a send attempt.

        Only Twilio's own verdict moves a channel off 'unknown'. A local failure
        (rate limit, bad input) never reached Twilio and says nothing about
        whether the channel works, so callers must not report those here.
        """
        with self._lock:
            if channel not in self._by_channel:
                return

            now = datetime.now(timezone.utc).isoformat()

            if ok:
                self._by_channel[channel] = _Entry(READY, at=now)
                return

            # An unrecognised failure is left alone on purpose: a transient 500
            # from Twilio is not evidence that the channel is unconfigured, and
            # marking it so would send an operator chasing a console setting
            # that is already fine.
            if twilio_code is None:
                return

            if twilio_code in UNCONFIGURED_CODES:
                state = UNCONFIGURED
            elif twilio_code in MISCONFIGURED_CODES:
                state = MISCONFIGURED
            else:
                return

            self._by_channel[channel] = _Entry(state, twilio_code=twilio_code, at=now)

    def snapshot(self) -> dict[str, dict[str, object]]:
        """Current state of every configured channel, for /api/health."""
        with self._lock:
            entries = dict(self._by_channel)

        out: dict[str, dict[str, object]] = {}
        for channel, entry in entries.items():
            payload: dict[str, object] = {"state": entry.state}
            if entry.at:
                payload["since"] = entry.at
            if entry.twilio_code:
                payload["twilio_code"] = entry.twilio_code
            hint = _HINTS.get((entry.state, channel))
            if hint:
                payload["hint"] = hint
            out[channel] = payload

        return out

    @property
    def healthy(self) -> bool:
        """True when no configured channel is known-broken.

        'unknown' counts as healthy: a freshly booted service has sent nothing
        yet, and that is not a fault.
        """
        with self._lock:
            return all(
                entry.state not in (UNCONFIGURED, MISCONFIGURED)
                for entry in self._by_channel.values()
            )
