"""Startup checks against the live Twilio account.

config.py validates the *shape* of configuration without any network calls.
This goes one step further and asks Twilio whether the credentials and service
actually exist, so a typo surfaces at boot rather than on a user's first
verification attempt.

Scope limit worth knowing: the email channel cannot be checked here. Twilio
exposes no API for reading a Verify service's email integration -- the service
resource carries push, totp, whatsapp and passkeys sub-objects and nothing for
email. See channel_status.py for how email readiness is instead observed from
real sends.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Literal, Protocol

from twilio.base.exceptions import TwilioRestException

from .config import Settings
from .validation import Invalid, validate_destination

logger = logging.getLogger("verify")

#: Twilio codes that mean the configuration is definitively wrong. These are
#: worth refusing to start over: every request would fail the same way.
FATAL_TWILIO_CODES = frozenset(
    {
        8001,  # the credential authenticates but carries no permissions
        20003,  # authenticate - bad account SID or auth token
        20404,  # not found - the service SID does not exist on this account
    }
)

Level = Literal["info", "warning", "error"]


@dataclass(frozen=True)
class Finding:
    level: Level
    code: str
    message: str


@dataclass(frozen=True)
class PreflightReport:
    findings: tuple[Finding, ...]

    @property
    def fatal(self) -> bool:
        return any(f.level == "error" for f in self.findings)

    @property
    def ok(self) -> bool:
        return not self.fatal

    def find(self, code: str) -> Finding | None:
        return next((f for f in self.findings if f.code == code), None)


class ServiceFetcher(Protocol):
    """The part of VerifyService preflight needs."""

    async def fetch_service(self) -> dict[str, str]: ...


def _credential_hint(settings: Settings) -> str:
    """Name the variable to blame when Twilio rejects the credentials."""
    if settings.auth_mode == "api_key":
        return (
            "Check TWILIO_API_KEY and TWILIO_API_SECRET, and that the key has not "
            "been deleted."
        )
    return "Check TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN."


def _check_credentials(settings: Settings) -> list[Finding]:
    """Report which credentials are in use, and catch a half-configured key pair.

    Config falls back to the Auth Token when only one half of a key pair is
    set, which is the right call but silent — someone who set the key and
    forgot the secret would otherwise believe they had moved off the root
    credential while still using it.
    """
    if settings.auth_mode == "api_key":
        key = settings.twilio_api_key or ""
        return [
            Finding(
                "info",
                "auth_api_key",
                f"Authenticating with API key {key[:6]}...{key[-4:]}.",
            )
        ]

    findings: list[Finding] = []
    if bool(settings.twilio_api_key) != bool(settings.twilio_api_secret):
        present, missing = (
            ("TWILIO_API_KEY", "TWILIO_API_SECRET")
            if settings.twilio_api_key
            else ("TWILIO_API_SECRET", "TWILIO_API_KEY")
        )
        findings.append(
            Finding(
                "warning",
                "api_key_incomplete",
                f"{present} is set but {missing} is not, so the API key is being "
                "ignored and TWILIO_AUTH_TOKEN used instead. Set both to use the key.",
            )
        )

    findings.append(
        Finding(
            "info",
            "auth_token",
            "Authenticating with the account Auth Token. An API key pair "
            "(TWILIO_API_KEY, TWILIO_API_SECRET) is narrower in scope and can be "
            "rotated without disturbing other integrations.",
        )
    )
    return findings


def _check_local_config(settings: Settings) -> list[Finding]:
    """Check configuration that needs no network access."""
    findings: list[Finding] = []

    if "email" not in settings.channels:
        return findings

    if settings.verify_email_from:
        result = validate_destination(settings.verify_email_from, "email")
        if isinstance(result, Invalid):
            # Caught here rather than at send time, where it would come back as
            # Twilio error 60222 and look like a console problem.
            findings.append(
                Finding(
                    "error",
                    "email_from_invalid",
                    f"VERIFY_EMAIL_FROM is not a valid email address: {result.error}",
                )
            )

    if settings.verify_email_from_name and not settings.verify_email_from:
        findings.append(
            Finding(
                "warning",
                "email_from_name_without_from",
                "VERIFY_EMAIL_FROM_NAME is set but VERIFY_EMAIL_FROM is not. Twilio "
                "ignores the display name unless a sender address accompanies it.",
            )
        )

    findings.append(
        Finding(
            "info",
            "email_integration_unverifiable",
            "The email channel is enabled. Twilio provides no API for reading whether "
            "this service has a SendGrid email integration, so it cannot be verified "
            "at startup -- the first email send will reveal it. Check /api/health for "
            "observed state.",
        )
    )

    return findings


async def _check_service(settings: Settings, fetcher: ServiceFetcher) -> list[Finding]:
    """Ask Twilio to confirm the credentials and service SID."""
    findings: list[Finding] = []

    try:
        service = await fetcher.fetch_service()
    except TwilioRestException as error:
        if error.code in FATAL_TWILIO_CODES or error.status in (401, 403):
            if error.code == 20404:
                findings.append(
                    Finding(
                        "error",
                        "service_not_found",
                        f"Twilio has no Verify service {settings.twilio_verify_service_sid} "
                        "on this account. Check TWILIO_VERIFY_SERVICE_SID, and that it "
                        "belongs to the account the credentials authenticate.",
                    )
                )
            elif error.code == 8001:
                # Distinct from 20003: the credential itself is recognised, it
                # just grants nothing. A Restricted API key created without
                # permissions behaves exactly this way, as does a key paired
                # with the wrong account SID, so neither the key nor the
                # secret is worth retyping.
                findings.append(
                    Finding(
                        "error",
                        "credentials_lack_permission",
                        "Twilio recognised the credentials but they carry no permissions "
                        "(8001). The key or secret is not wrong. Either the API key is "
                        "Restricted without the Verify permissions, or it belongs to a "
                        "different account than TWILIO_ACCOUNT_SID "
                        f"({settings.twilio_account_sid}). A Standard key on that account "
                        "is the usual fix.",
                    )
                )
            else:
                findings.append(
                    Finding(
                        "error",
                        "credentials_rejected",
                        f"Twilio rejected the credentials. {_credential_hint(settings)}",
                    )
                )
        else:
            findings.append(_unreachable(error))
        return findings
    except Exception as error:  # noqa: BLE001 - any transport failure is non-fatal
        # Network blip, Twilio outage, proxy in the way. Starting anyway is the
        # right call: refusing to boot over a transient failure turns a brief
        # upstream wobble into our own outage, and a deploy that cannot start.
        findings.append(_unreachable(error))
        return findings

    findings.append(
        Finding(
            "info",
            "service_reachable",
            f"Verify service \"{service.get('friendly_name')}\" "
            f"({service.get('sid')}) is reachable.",
        )
    )

    # A mismatch means the auth token belongs to a different account than
    # TWILIO_ACCOUNT_SID claims. Requests still succeed, so this would
    # otherwise go unnoticed until someone audited the wrong account's logs.
    account_sid = service.get("account_sid")
    if account_sid and account_sid != settings.twilio_account_sid:
        findings.append(
            Finding(
                "warning",
                "account_sid_mismatch",
                "The credentials in use belong to a different account than "
                "TWILIO_ACCOUNT_SID names. Verifications will be billed to the account "
                "that owns the auth token.",
            )
        )

    return findings


def _unreachable(error: BaseException) -> Finding:
    return Finding(
        "warning",
        "service_unreachable",
        "Could not reach Twilio to confirm the Verify service; starting anyway. "
        f"Cause: {error}",
    )


async def run_preflight(settings: Settings, fetcher: ServiceFetcher) -> PreflightReport:
    """Run every startup check and log the findings.

    Does not raise. The caller decides what to do with a fatal report, so a
    long-running process can choose to keep serving.
    """
    findings = [
        *_check_credentials(settings),
        *_check_local_config(settings),
        *await _check_service(settings, fetcher),
    ]

    for finding in findings:
        logger.log(
            getattr(logging, finding.level.upper()),
            "preflight %s: %s",
            finding.code,
            finding.message,
        )

    return PreflightReport(tuple(findings))
