"""Tests for email-channel readiness tracking and the startup preflight.

Nothing here touches the network: the Verify service is faked throughout.
"""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager

import pytest
from fastapi.testclient import TestClient
from twilio.base.exceptions import TwilioRestException

from app.channel_status import ChannelStatus
from app.config import Settings
from app.errors import to_api_error
from app.main import create_app
from app.preflight import run_preflight
from app.verify_service import CheckResult, SendResult

FAKE_SID = "VE" + "0" * 32
ACCOUNT_SID = "AC" + "0" * 32
SERVICE_SID = "VA" + "0" * 32


def twilio_error(
    code: int, status: int = 400, message: str = "rejected"
) -> TwilioRestException:
    """An exception shaped like the Twilio SDK's, carrying a numeric code."""
    return TwilioRestException(status=status, uri="/Verifications", msg=message, code=code)


class FakeVerifyService:
    def __init__(self) -> None:
        self.sent: list[tuple[str, str]] = []
        self.next_error: BaseException | None = None
        self.fetch_error: BaseException | None = None
        self.service = {
            "sid": SERVICE_SID,
            "friendly_name": "My New Verify Service",
            "account_sid": ACCOUNT_SID,
        }

    async def fetch_service(self) -> dict[str, str]:
        if self.fetch_error is not None:
            raise self.fetch_error
        return self.service

    async def send(self, to: str, channel: str) -> SendResult:
        if self.next_error is not None:
            error, self.next_error = self.next_error, None
            raise error
        self.sent.append((to, channel))
        return SendResult(sid=FAKE_SID, status="pending", channel=channel)

    async def check(self, to: str, code: str) -> CheckResult:
        return CheckResult(sid=FAKE_SID, status="approved", valid=True)


def make_settings(**overrides: object) -> Settings:
    defaults: dict[str, object] = {
        "twilio_account_sid": ACCOUNT_SID,
        "twilio_auth_token": "test-token-not-a-real-secret",
        "twilio_verify_service_sid": SERVICE_SID,
        "enable_ui": False,
        "preflight": False,
        "verify_channels": "sms,email",
        "send_limit_per_window": 5,
        "check_limit_per_window": 5,
        "send_limit_per_ip": 500,
        "check_limit_per_ip": 500,
        "rate_limit_window_seconds": 600,
    }
    return Settings(**{**defaults, **overrides})  # type: ignore[arg-type]


@pytest.fixture
def anyio_backend() -> str:
    """Async tests run on asyncio only; trio is not a dependency here."""
    return "asyncio"


@contextmanager
def running_app(**overrides: object) -> Iterator[tuple[TestClient, FakeVerifyService]]:
    fake = FakeVerifyService()
    app = create_app(make_settings(**overrides))
    with TestClient(app) as test_client:
        app.state.verify_service = fake
        yield test_client, fake


# --------------------------------------------------------------------------
# ChannelStatus
# --------------------------------------------------------------------------


@pytest.mark.unit
def test_starts_every_configured_channel_as_unknown() -> None:
    status = ChannelStatus(("sms", "email"))
    snap = status.snapshot()

    assert snap["sms"]["state"] == "unknown"
    assert snap["email"]["state"] == "unknown"
    assert status.healthy is True, "nothing sent yet is not a fault"


@pytest.mark.unit
def test_marks_channel_ready_after_successful_send() -> None:
    status = ChannelStatus(("sms", "email"))
    status.record("sms", ok=True)

    snap = status.snapshot()
    assert snap["sms"]["state"] == "ready"
    assert "since" in snap["sms"]
    assert snap["email"]["state"] == "unknown", "one channel says nothing about another"


@pytest.mark.unit
def test_marks_email_unconfigured_on_60428_and_names_console_step() -> None:
    status = ChannelStatus(("sms", "email"))
    status.record("email", ok=False, twilio_code=60428)

    email = status.snapshot()["email"]
    assert email["state"] == "unconfigured"
    assert email["twilio_code"] == 60428
    assert "Email Integration" in str(email["hint"])
    assert status.healthy is False


@pytest.mark.unit
# 60217 ("A Mailer must be associated with the service") is the code Twilio
# actually returns for a Verify service with no email integration -- observed
# live. Without it, the one send that proves the channel is unset would leave
# /api/health reporting "unknown" forever.
@pytest.mark.parametrize("code", [60217, 60223, 60428, 60440])
def test_all_unconfigured_codes_mark_the_channel_unconfigured(code: int) -> None:
    status = ChannelStatus(("email",))
    status.record("email", ok=False, twilio_code=code)

    assert status.snapshot()["email"]["state"] == "unconfigured"


@pytest.mark.unit
def test_bad_sender_is_misconfigured_not_unconfigured() -> None:
    status = ChannelStatus(("email",))
    status.record("email", ok=False, twilio_code=60222)

    email = status.snapshot()["email"]
    assert email["state"] == "misconfigured"
    assert "VERIFY_EMAIL_FROM" in str(email["hint"])
    assert status.healthy is False


@pytest.mark.unit
@pytest.mark.parametrize("code", [60203, None])
def test_non_configuration_failures_leave_state_alone(code: int | None) -> None:
    status = ChannelStatus(("email",))
    status.record("email", ok=False, twilio_code=code)

    assert status.snapshot()["email"]["state"] == "unknown"
    assert status.healthy is True, "a transient failure must not look like a misconfiguration"


@pytest.mark.unit
def test_recovers_to_ready_once_a_send_succeeds_again() -> None:
    status = ChannelStatus(("email",))
    status.record("email", ok=False, twilio_code=60428)
    status.record("email", ok=True)

    assert status.snapshot()["email"]["state"] == "ready"
    assert status.healthy is True


@pytest.mark.unit
def test_ignores_channels_not_configured() -> None:
    status = ChannelStatus(("sms",))
    status.record("email", ok=False, twilio_code=60428)

    assert list(status.snapshot()) == ["sms"]
    assert status.healthy is True


# --------------------------------------------------------------------------
# Error mapping
# --------------------------------------------------------------------------


@pytest.mark.unit
def test_60428_maps_to_channel_disabled_not_generic_502() -> None:
    mapped = to_api_error(twilio_error(60428))

    assert mapped.status == 400
    assert mapped.code == "channel_disabled"
    assert "SendGrid" not in mapped.message, "console details stay server-side"


@pytest.mark.unit
def test_60440_maps_to_our_fault_500() -> None:
    mapped = to_api_error(twilio_error(60440))

    assert mapped.status == 500
    assert mapped.code == "service_misconfigured"


@pytest.mark.unit
def test_21608_is_not_called_an_auth_failure() -> None:
    # Twilio returns HTTP 403 for a trial account sending to an unverified
    # number. Without an explicit entry the 401/403 fallback claims the
    # credentials failed, which sends an operator to re-check a key that
    # works. Observed live: the credential was fine, the number was not.
    mapped = to_api_error(twilio_error(21608, status=403))

    assert mapped.code == "destination_not_verified"
    assert mapped.code != "upstream_auth_failed"
    assert mapped.status == 403


# --------------------------------------------------------------------------
# Health endpoint
# --------------------------------------------------------------------------


@pytest.mark.integration
def test_health_reports_unknown_channels_at_boot() -> None:
    with running_app() as (client, _fake):
        response = client.get("/api/health")
        body = response.json()

        assert response.status_code == 200
        assert body["status"] == "ok"
        assert body["channel_status"]["sms"]["state"] == "unknown"
        assert body["channel_status"]["email"]["state"] == "unknown"


@pytest.mark.integration
def test_health_goes_degraded_after_email_rejected() -> None:
    with running_app() as (client, fake):
        fake.next_error = twilio_error(60428)
        send = client.post(
            "/api/verify/start", json={"to": "user@example.com", "channel": "email"}
        )
        assert send.status_code == 400
        assert send.json()["error"]["code"] == "channel_disabled"

        response = client.get("/api/health")
        body = response.json()

        assert response.status_code == 503, "an unconfigured channel is a real degradation"
        assert body["status"] == "degraded"
        assert body["channel_status"]["email"]["state"] == "unconfigured"
        assert body["channel_status"]["sms"]["state"] == "unknown"


@pytest.mark.integration
def test_health_marks_only_the_channel_that_succeeded() -> None:
    with running_app() as (client, _fake):
        client.post("/api/verify/start", json={"to": "+14155552671", "channel": "sms"})

        body = client.get("/api/health").json()
        assert body["channel_status"]["sms"]["state"] == "ready"
        assert body["channel_status"]["email"]["state"] == "unknown"


@pytest.mark.integration
def test_request_that_never_reached_twilio_does_not_change_state() -> None:
    with running_app() as (client, fake):
        # Invalid destination: rejected by our own validation at the boundary.
        response = client.post(
            "/api/verify/start", json={"to": "not-an-email", "channel": "email"}
        )
        assert response.status_code == 400
        assert fake.sent == [], "nothing was sent upstream"

        body = client.get("/api/health").json()
        assert body["channel_status"]["email"]["state"] == "unknown"


# --------------------------------------------------------------------------
# Preflight
# --------------------------------------------------------------------------


@pytest.mark.unit
@pytest.mark.anyio
async def test_preflight_passes_when_service_reachable() -> None:
    report = await run_preflight(make_settings(), FakeVerifyService())

    assert report.ok is True
    assert report.fatal is False
    assert report.find("service_reachable") is not None


@pytest.mark.unit
@pytest.mark.anyio
async def test_preflight_says_email_integration_cannot_be_checked() -> None:
    report = await run_preflight(
        make_settings(verify_channels="email"), FakeVerifyService()
    )

    finding = report.find("email_integration_unverifiable")
    assert finding is not None, "the limitation is surfaced, not hidden"
    assert finding.level == "info"
    assert report.ok is True, "an unverifiable channel is not a startup failure"


@pytest.mark.unit
@pytest.mark.anyio
async def test_preflight_raises_no_email_findings_when_channel_off() -> None:
    report = await run_preflight(make_settings(verify_channels="sms"), FakeVerifyService())

    assert not [f for f in report.findings if f.code.startswith("email")]


@pytest.mark.unit
@pytest.mark.anyio
async def test_preflight_fails_fast_on_malformed_email_from() -> None:
    report = await run_preflight(
        make_settings(verify_channels="email", verify_email_from="noreply@@bad..domain"),
        FakeVerifyService(),
    )

    assert report.fatal is True
    assert report.find("email_from_invalid") is not None


@pytest.mark.unit
@pytest.mark.anyio
async def test_preflight_accepts_well_formed_email_from() -> None:
    report = await run_preflight(
        make_settings(verify_channels="email", verify_email_from="noreply@example.com"),
        FakeVerifyService(),
    )

    assert report.fatal is False


@pytest.mark.unit
@pytest.mark.anyio
async def test_preflight_warns_on_display_name_without_address() -> None:
    report = await run_preflight(
        make_settings(verify_channels="email", verify_email_from_name="Acme"),
        FakeVerifyService(),
    )

    finding = report.find("email_from_name_without_from")
    assert finding is not None
    assert finding.level == "warning"
    assert report.fatal is False, "a warning does not stop startup"


@pytest.mark.unit
@pytest.mark.anyio
async def test_preflight_fatal_when_service_sid_missing() -> None:
    fake = FakeVerifyService()
    fake.fetch_error = twilio_error(20404, status=404, message="not found")

    report = await run_preflight(make_settings(), fake)

    assert report.fatal is True
    finding = report.find("service_not_found")
    assert finding is not None
    assert "TWILIO_VERIFY_SERVICE_SID" in finding.message


@pytest.mark.unit
@pytest.mark.anyio
async def test_preflight_fatal_when_credentials_rejected() -> None:
    fake = FakeVerifyService()
    fake.fetch_error = twilio_error(20003, status=401, message="authenticate")

    report = await run_preflight(make_settings(), fake)

    assert report.fatal is True
    assert report.find("credentials_rejected") is not None


@pytest.mark.unit
@pytest.mark.anyio
async def test_preflight_starts_anyway_when_twilio_unreachable() -> None:
    fake = FakeVerifyService()
    fake.fetch_error = ConnectionError("connection reset")

    report = await run_preflight(make_settings(), fake)

    assert report.fatal is False, "a network blip must not become our own outage"
    finding = report.find("service_unreachable")
    assert finding is not None
    assert finding.level == "warning"


@pytest.mark.unit
@pytest.mark.anyio
async def test_preflight_warns_when_credentials_belong_to_another_account() -> None:
    fake = FakeVerifyService()
    fake.service = {**fake.service, "account_sid": "AC" + "9" * 32}

    report = await run_preflight(make_settings(), fake)

    finding = report.find("account_sid_mismatch")
    assert finding is not None
    assert finding.level == "warning"
    assert report.fatal is False


@pytest.mark.integration
def test_startup_aborts_when_preflight_is_fatal() -> None:
    """A fatal preflight must stop the app, not let it serve broken requests."""
    fake = FakeVerifyService()
    fake.fetch_error = twilio_error(20404, status=404, message="not found")

    app = create_app(make_settings(preflight=True))
    # Replace before lifespan runs; create_app assigns state eagerly.
    app.state.verify_service = fake

    with pytest.raises(RuntimeError, match="preflight checks failed"):
        with TestClient(app):
            pass


@pytest.mark.integration
def test_startup_proceeds_when_preflight_passes() -> None:
    fake = FakeVerifyService()

    app = create_app(make_settings(preflight=True))
    app.state.verify_service = fake

    with TestClient(app) as client:
        assert client.get("/api/health").status_code == 200
