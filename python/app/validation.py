"""Boundary validation and masking helpers.

Everything here runs on untrusted request bodies. Functions return a result
object instead of raising so the router can map failures to a single 400 shape.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

# E.164: leading +, first digit 1-9, up to 15 digits total.
_E164 = re.compile(r"^\+[1-9]\d{6,14}$")

# Deliberately conservative: one @, no spaces, a dot in the domain.
# Real deliverability is Twilio/SendGrid's problem, not ours.
_EMAIL = re.compile(
    r"^[^\s@,;:<>()\[\]\\\"]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?"
    r"(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$"
)

_CODE = re.compile(r"^\d{4,10}$")

_PHONE_NOISE = re.compile(r"[\s()\-.]")
_CODE_NOISE = re.compile(r"[\s\-]")

MAX_DESTINATION_LENGTH = 254


@dataclass(frozen=True)
class Valid:
    value: str
    ok: bool = True


@dataclass(frozen=True)
class Invalid:
    error: str
    ok: bool = False


Result = Valid | Invalid


def _as_text(value: object, field: str) -> Result:
    if not isinstance(value, str):
        return Invalid(f'"{field}" is required and must be a string.')
    trimmed = value.strip()
    if not trimmed:
        return Invalid(f'"{field}" must not be empty.')
    if len(trimmed) > MAX_DESTINATION_LENGTH:
        return Invalid(f'"{field}" is too long.')
    return Valid(trimmed)


def validate_channel(value: object, allowed: tuple[str, ...]) -> Result:
    text = _as_text(value, "channel")
    if isinstance(text, Invalid):
        return text
    channel = text.value.lower()
    if channel not in allowed:
        return Invalid(f'"channel" must be one of: {", ".join(allowed)}.')
    return Valid(channel)


def validate_destination(value: object, channel: str) -> Result:
    text = _as_text(value, "to")
    if isinstance(text, Invalid):
        return text

    if channel == "sms":
        normalized = _PHONE_NOISE.sub("", text.value)
        if not _E164.match(normalized):
            return Invalid(
                'For the sms channel, "to" must be a phone number in E.164 '
                "format, e.g. +14155552671."
            )
        return Valid(normalized)

    if channel == "email":
        normalized = text.value.lower()
        if not _EMAIL.match(normalized):
            return Invalid('For the email channel, "to" must be a valid email address.')
        return Valid(normalized)

    return Invalid(f'Unsupported channel "{channel}".')


def validate_code(value: object) -> Result:
    text = _as_text(value, "code")
    if isinstance(text, Invalid):
        return text
    # Users paste codes with spaces or dashes surprisingly often.
    normalized = _CODE_NOISE.sub("", text.value)
    if not _CODE.match(normalized):
        return Invalid('"code" must be 4 to 10 digits.')
    return Valid(normalized)


def infer_channel(to: str) -> str | None:
    """Guess the channel from the destination's shape.

    Lets a client call /check without remembering which channel it used.
    """
    if "@" in to:
        return "email"
    if to.startswith("+"):
        return "sms"
    return None


def mask_destination(to: str) -> str:
    """Mask a destination so logs and responses never carry the full value."""
    if "@" in to:
        local, _, domain = to.partition("@")
        return f"{local[:1]}{'*' * max(len(local) - 1, 1)}@{domain}"
    if len(to) <= 4:
        return "*" * len(to)
    return f"{to[:3]}{'*' * (len(to) - 7)}{to[-4:]}"
