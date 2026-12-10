"""Tests for the FastAPI verify service.

The Twilio client is replaced wholesale, so nothing here touches the network
or needs real credentials.
"""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager

import pytest
from fastapi.testclient import TestClient
from twilio.base.exceptions import TwilioRestException

from app.config import Settings
from app.main import create_app
from app.rate_limit import RateLimiter
from app.validation import (
    Invalid,
    mask_destination,
    validate_code,
    validate_destination,
)
from app.verify_service import CheckResult, SendResult

FAKE_SID = "VE" + "0" * 32


class FakeVerifyService:
    """Stand-in for VerifyService: records calls, returns canned results."""

    def __init__(self) -> None:
        self.sent: list[tuple[str, str]] = []
        self.checked: list[tuple[str, str]] = []
        self.correct_code = "123456"
        self.next_error: BaseException | None = None

    def _maybe_raise(self) -> None:
        if self.next_error is not None:
            error, self.next_error = self.next_error, None
            raise error

    async def send(self, to: str, channel: str) -> SendResult:
        self._maybe_raise()
        self.sent.append((to, channel))
        return SendResult(sid=FAKE_SID, status="pending", channel=channel)

    async def check(self, to: str, code: str) -> CheckResult:
        self._maybe_raise()
        self.checked.append((to, code))
        valid = code == self.correct_code
        return CheckResult(
            sid=FAKE_SID, status="approved" if valid else "pending", valid=valid
        )


def make_settings(**overrides: object) -> Settings:
    """Test settings.

    The per-IP budgets are deliberately roomy by default: every test request
    arrives from the same client address, so a tight shared-IP bucket would
    mask per-destination assertions. The per-IP path gets its own test.
    """
    defaults: dict[str, object] = {
        "twilio_account_sid": "AC" + "0" * 32,
        "twilio_auth_token": "test-token-not-a-real-secret",
        "twilio_verify_service_sid": "VA" + "0" * 32,
        "enable_ui": False,
        # Off by default: the fake service is swapped in after lifespan runs,
        # so a preflight here would reach the real Twilio client.
        "preflight": False,
        "verify_channels": "sms,email",
        "send_limit_per_window": 3,
        "check_limit_per_window": 3,
        "send_limit_per_ip": 500,
        "check_limit_per_ip": 500,
        "rate_limit_window_seconds": 600,
    }
    return Settings(**{**defaults, **overrides})  # type: ignore[arg-type]


@contextmanager
def running_app(**overrides: object) -> Iterator[tuple[TestClient, FakeVerifyService]]:
    """Start the app with a faked Twilio client and fresh rate-limiter state."""
    fake = FakeVerifyService()
    app = create_app(make_settings(**overrides))
    with TestClient(app) as test_client:
        # Replace the real service built during lifespan startup.
        app.state.verify_service = fake
        yield test_client, fake


@pytest.fixture
def settings() -> Settings:
    return make_settings()


@pytest.fixture
def client_and_fake() -> Iterator[tuple[TestClient, FakeVerifyService]]:
    with running_app() as pair:
        yield pair


@pytest.fixture
def client(client_and_fake: tuple[TestClient, FakeVerifyService]) -> TestClient:
    return client_and_fake[0]


@pytest.fixture
def fake(client_and_fake: tuple[TestClient, FakeVerifyService]) -> FakeVerifyService:
    return client_and_fake[1]


# --- validation -------------------------------------------------------------


@pytest.mark.unit
def test_normalizes_formatted_phone_number() -> None:
    result = validate_destination(" +1 (415) 555-2671 ", "sms")
    assert not isinstance(result, Invalid)
    assert result.value == "+14155552671"


@pytest.mark.unit
@pytest.mark.parametrize("value", ["4155552671", "+0123456789", "a@b.com", ""])
def test_rejects_bad_phone_numbers(value: str) -> None:
    assert isinstance(validate_destination(value, "sms"), Invalid)


@pytest.mark.unit
def test_lowercases_valid_email() -> None:
    result = validate_destination("User@Example.COM", "email")
    assert not isinstance(result, Invalid)
    assert result.value == "user@example.com"


@pytest.mark.unit
@pytest.mark.parametrize("value", ["user@localhost", "no-at-sign.com", "a b@c.com"])
def test_rejects_bad_emails(value: str) -> None:
    assert isinstance(validate_destination(value, "email"), Invalid)


@pytest.mark.unit
def test_strips_separators_from_code() -> None:
    result = validate_code("123 456")
    assert not isinstance(result, Invalid)
    assert result.value == "123456"


@pytest.mark.unit
@pytest.mark.parametrize("value", ["12a456", "123", "12345678901"])
def test_rejects_bad_codes(value: str) -> None:
    assert isinstance(validate_code(value), Invalid)


@pytest.mark.unit
def test_masks_destinations() -> None:
    assert mask_destination("+14155552671") == "+14*****2671"
    assert mask_destination("user@example.com") == "u***@example.com"


# --- rate limiter -----------------------------------------------------------


@pytest.mark.unit
def test_rate_limiter_blocks_past_limit() -> None:
    limiter = RateLimiter(limit=2, window_seconds=60)
    assert limiter.consume("k").allowed
    assert limiter.consume("k").allowed

    blocked = limiter.consume("k")
    assert not blocked.allowed
    assert blocked.retry_after_seconds > 0


@pytest.mark.unit
def test_rate_limiter_window_rollover() -> None:
    limiter = RateLimiter(limit=1, window_seconds=60)
    assert limiter.consume("k", now=1000.0).allowed
    assert not limiter.consume("k", now=1001.0).allowed
    assert limiter.consume("k", now=1061.0).allowed


@pytest.mark.unit
def test_rate_limiter_reset() -> None:
    limiter = RateLimiter(limit=1, window_seconds=60)
    limiter.consume("k")
    limiter.reset("k")
    assert limiter.consume("k").allowed


# --- API --------------------------------------------------------------------


@pytest.mark.integration
def test_health(client: TestClient, settings: Settings) -> None:
    response = client.get("/api/health")
    body = response.json()
    assert response.status_code == 200
    assert body["channels"] == ["sms", "email"]
    assert settings.twilio_verify_service_sid not in body["service_sid"]


@pytest.mark.integration
def test_send_sms_masks_destination(client: TestClient, fake: FakeVerifyService) -> None:
    response = client.post(
        "/api/verify/start", json={"to": "+14155550001", "channel": "sms"}
    )
    body = response.json()

    assert response.status_code == 202
    assert body["channel"] == "sms"
    assert body["to"] == "+14*****0001"
    assert body["expires_in_seconds"] == 600
    assert fake.sent[-1] == ("+14155550001", "sms")


@pytest.mark.integration
def test_send_email(client: TestClient, fake: FakeVerifyService) -> None:
    response = client.post(
        "/api/verify/start", json={"to": "Someone@Example.com", "channel": "email"}
    )
    assert response.status_code == 202
    assert fake.sent[-1] == ("someone@example.com", "email")


@pytest.mark.integration
def test_rejects_malformed_destination(client: TestClient) -> None:
    response = client.post(
        "/api/verify/start", json={"to": "4155550002", "channel": "sms"}
    )
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "invalid_request"


@pytest.mark.integration
def test_rejects_unsupported_channel(client: TestClient) -> None:
    response = client.post(
        "/api/verify/start", json={"to": "+14155550003", "channel": "carrier-pigeon"}
    )
    assert response.status_code == 400


@pytest.mark.integration
def test_rejects_unknown_field(client: TestClient) -> None:
    response = client.post(
        "/api/verify/start", json={"to": "+14155550004", "surprise": "x"}
    )
    assert response.status_code == 422


@pytest.mark.integration
def test_correct_code_is_valid(client: TestClient) -> None:
    client.post("/api/verify/start", json={"to": "+14155550010", "channel": "sms"})
    response = client.post(
        "/api/verify/check", json={"to": "+14155550010", "code": "123456"}
    )
    body = response.json()
    assert response.status_code == 200
    assert body["valid"] is True
    assert body["status"] == "approved"


@pytest.mark.integration
def test_wrong_code_is_200_not_an_error(client: TestClient) -> None:
    client.post("/api/verify/start", json={"to": "+14155550011", "channel": "sms"})
    response = client.post(
        "/api/verify/check", json={"to": "+14155550011", "code": "999999"}
    )
    body = response.json()
    assert response.status_code == 200
    assert body["valid"] is False
    assert body["status"] == "pending"


@pytest.mark.integration
def test_infers_channel_on_check(client: TestClient) -> None:
    client.post("/api/verify/start", json={"to": "infer@example.com", "channel": "email"})
    response = client.post(
        "/api/verify/check", json={"to": "infer@example.com", "code": "123456"}
    )
    assert response.status_code == 200
    assert response.json()["valid"] is True


@pytest.mark.integration
def test_rate_limits_repeated_sends_to_one_destination() -> None:
    with running_app() as (client, _):
        payload = {"to": "+14155550020", "channel": "sms"}
        for _ in range(3):
            assert client.post("/api/verify/start", json=payload).status_code == 202

        blocked = client.post("/api/verify/start", json=payload)
        assert blocked.status_code == 429
        assert blocked.json()["error"]["code"] == "rate_limited"
        assert int(blocked.headers["retry-after"]) > 0


@pytest.mark.integration
def test_one_destination_does_not_exhaust_another() -> None:
    with running_app() as (client, _):
        for _ in range(3):
            client.post("/api/verify/start", json={"to": "+14155550021", "channel": "sms"})
        assert (
            client.post(
                "/api/verify/start", json={"to": "+14155550021", "channel": "sms"}
            ).status_code
            == 429
        )

        # A different destination from the same IP is still fine, because the
        # per-IP budget is separate and much larger.
        other = client.post("/api/verify/start", json={"to": "+14155550022", "channel": "sms"})
        assert other.status_code == 202


@pytest.mark.integration
def test_blocks_client_walking_many_destinations_from_one_ip() -> None:
    # Tight per-IP budget, generous per-destination, so only the IP path trips.
    with running_app(send_limit_per_window=100, send_limit_per_ip=3) as (client, _):
        for index in range(3):
            response = client.post(
                "/api/verify/start",
                json={"to": f"+1415555{1000 + index}", "channel": "sms"},
            )
            assert response.status_code == 202

        blocked = client.post(
            "/api/verify/start", json={"to": "+14155551099", "channel": "sms"}
        )
        assert blocked.status_code == 429
        assert blocked.json()["error"]["code"] == "rate_limited"


@pytest.mark.integration
def test_successful_verification_clears_destination_budget() -> None:
    with running_app() as (client, _):
        to = "+14155550040"
        for _ in range(3):
            client.post("/api/verify/start", json={"to": to, "channel": "sms"})
        assert (
            client.post("/api/verify/start", json={"to": to, "channel": "sms"}).status_code
            == 429
        )

        verified = client.post("/api/verify/check", json={"to": to, "code": "123456"})
        assert verified.json()["valid"] is True

        # Verified users should not stay locked out by their own attempts.
        assert (
            client.post("/api/verify/start", json={"to": to, "channel": "sms"}).status_code
            == 202
        )


@pytest.mark.integration
def test_maps_twilio_error_to_safe_message(
    client: TestClient, fake: FakeVerifyService
) -> None:
    fake.next_error = TwilioRestException(
        status=429, uri="/Verifications", msg="Max send attempts reached", code=60203
    )

    response = client.post(
        "/api/verify/start", json={"to": "+14155550030", "channel": "sms"}
    )
    body = response.json()

    assert response.status_code == 429
    assert body["error"]["code"] == "max_send_attempts"
    assert "Max send attempts reached" not in body["error"]["message"]


@pytest.mark.integration
def test_maps_unknown_twilio_error_to_502(
    client: TestClient, fake: FakeVerifyService
) -> None:
    fake.next_error = TwilioRestException(
        status=400, uri="/Verifications", msg="teapot", code=60999
    )

    response = client.post(
        "/api/verify/start", json={"to": "+14155550031", "channel": "sms"}
    )
    body = response.json()

    assert response.status_code == 502
    assert body["error"]["code"] == "upstream_error"
    assert "teapot" not in body["error"]["message"]
