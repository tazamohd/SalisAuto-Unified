"""Thin wrapper over the two Verify v2 calls this service needs.

POST /v2/Services/{ServiceSid}/Verifications      -> send a code
POST /v2/Services/{ServiceSid}/VerificationCheck  -> check a code

The Twilio SDK is synchronous, so every call is pushed to a worker thread:
blocking HTTP must never run on the event loop.
"""

from __future__ import annotations

from dataclasses import dataclass

from anyio import to_thread
from twilio.rest import Client

from .config import Settings


def _build_client(settings: Settings) -> Client:
    """Builds a client from whichever credentials are configured.

    Under key auth the username is the key SID, so the account SID must be
    passed as the third argument; without it the SDK builds request URLs
    against the key's own SID and every call 404s.
    """
    if settings.auth_mode == "api_key":
        return Client(
            settings.twilio_api_key,
            settings.twilio_api_secret,
            settings.twilio_account_sid,
        )
    return Client(settings.twilio_account_sid, settings.twilio_auth_token)


@dataclass(frozen=True)
class SendResult:
    sid: str
    status: str
    channel: str


@dataclass(frozen=True)
class CheckResult:
    sid: str
    status: str
    valid: bool


class VerifyService:
    def __init__(self, settings: Settings, client: Client | None = None) -> None:
        self._settings = settings
        self._client = client or _build_client(settings)

    @property
    def _service(self):
        return self._client.verify.v2.services(self._settings.twilio_verify_service_sid)

    def _email_channel_configuration(self) -> dict[str, str] | None:
        """Build the email channel config, if one is set.

        Only meaningful when the Verify service has an email integration; the
        'from' address must match a verified SendGrid sender identity or Twilio
        returns error 60222.
        """
        config: dict[str, str] = {}
        if self._settings.verify_email_from:
            config["from"] = self._settings.verify_email_from
        if self._settings.verify_email_from_name:
            config["from_name"] = self._settings.verify_email_from_name
        return config or None

    def _fetch_service_blocking(self) -> dict[str, str]:
        service = self._service.fetch()
        return {
            "sid": service.sid,
            "friendly_name": service.friendly_name,
            "account_sid": service.account_sid,
        }

    async def fetch_service(self) -> dict[str, str]:
        """Fetch the Verify service, confirming credentials and SID are real.

        Used by the startup preflight. Says nothing about the email channel:
        the service resource has no email field (push, totp, whatsapp and
        passkeys are the only channel sub-objects Twilio returns), so an email
        integration cannot be read here.
        """
        return await to_thread.run_sync(self._fetch_service_blocking)

    def _send_blocking(self, to: str, channel: str) -> SendResult:
        kwargs: dict[str, object] = {"to": to, "channel": channel}
        if self._settings.verify_locale:
            kwargs["locale"] = self._settings.verify_locale
        if channel == "email":
            config = self._email_channel_configuration()
            if config:
                kwargs["channel_configuration"] = config

        verification = self._service.verifications.create(**kwargs)
        return SendResult(
            sid=verification.sid,
            status=verification.status,
            channel=verification.channel,
        )

    def _check_blocking(self, to: str, code: str) -> CheckResult:
        result = self._service.verification_checks.create(to=to, code=code)
        return CheckResult(
            sid=result.sid,
            status=result.status,
            valid=result.status == "approved",
        )

    async def send(self, to: str, channel: str) -> SendResult:
        return await to_thread.run_sync(self._send_blocking, to, channel)

    async def check(self, to: str, code: str) -> CheckResult:
        """Check a submitted code.

        Returns the status rather than raising on a wrong code: Twilio reports
        a mismatch as status 'pending', not as an error.
        """
        return await to_thread.run_sync(self._check_blocking, to, code)

    def _cancel_blocking(self, verification_sid: str) -> str:
        updated = self._service.verifications(verification_sid).update(status="canceled")
        return updated.status

    async def cancel(self, verification_sid: str) -> str:
        """Cancel a pending verification, so a user can start over early."""
        return await to_thread.run_sync(self._cancel_blocking, verification_sid)
