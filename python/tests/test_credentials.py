"""Credential resolution: API key pair vs account Auth Token.

Settings are built from explicit kwargs with _env_file=None, so a real .env
in the project cannot bleed in. Without that, a developer with credentials
configured would see these tests fail for reasons that have nothing to do
with the code.
"""

from __future__ import annotations

import pytest
from pydantic import ValidationError
from twilio.base.exceptions import TwilioRestException

from app.config import Settings
from app.preflight import run_preflight
from app.verify_service import _build_client

ACCOUNT_SID = "AC" + "0" * 32
API_KEY = "SK" + "1" * 32
SERVICE_SID = "VA" + "2" * 32
AUTH_TOKEN = "test-token-not-a-real-secret"


def make_settings(**overrides: object) -> Settings:
    defaults: dict[str, object] = {
        "twilio_account_sid": ACCOUNT_SID,
        "twilio_verify_service_sid": SERVICE_SID,
        "verify_channels": "sms",
        "enable_ui": False,
        "preflight": False,
    }
    return Settings(_env_file=None, **{**defaults, **overrides})  # type: ignore[arg-type]


class _Reachable:
    """Succeeds, so the only findings are the credential ones."""

    async def fetch_service(self) -> dict[str, str]:
        return {
            "sid": SERVICE_SID,
            "friendly_name": "Test",
            "account_sid": ACCOUNT_SID,
        }


class _Rejecting:
    async def fetch_service(self) -> dict[str, str]:
        raise TwilioRestException(
            status=401, uri="/Services", msg="authenticate", code=20003
        )


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


# --- resolution -------------------------------------------------------------


@pytest.mark.unit
def test_prefers_api_key_pair_over_auth_token() -> None:
    settings = make_settings(
        twilio_api_key=API_KEY,
        twilio_api_secret="api-secret",
        twilio_auth_token=AUTH_TOKEN,
    )
    assert settings.auth_mode == "api_key"


@pytest.mark.unit
def test_falls_back_to_auth_token() -> None:
    settings = make_settings(twilio_auth_token=AUTH_TOKEN)
    assert settings.auth_mode == "auth_token"


@pytest.mark.unit
def test_half_a_key_pair_is_ignored_not_fatal() -> None:
    # Deliberate: the auth token still works, so refusing to start would turn
    # a typo into an outage. Preflight reports it instead - see below.
    settings = make_settings(twilio_api_key=API_KEY, twilio_auth_token=AUTH_TOKEN)
    assert settings.auth_mode == "auth_token"
    assert settings.twilio_api_key == API_KEY, "kept so preflight can report it"


@pytest.mark.unit
def test_rejects_no_credentials_at_all() -> None:
    with pytest.raises(ValidationError, match="No Twilio credentials found"):
        make_settings()


@pytest.mark.unit
def test_rejects_malformed_api_key() -> None:
    with pytest.raises(ValidationError, match="TWILIO_API_KEY must be SK"):
        make_settings(twilio_api_key="not-a-key", twilio_api_secret="api-secret")


@pytest.mark.unit
def test_auth_token_is_optional_with_a_key_pair() -> None:
    settings = make_settings(twilio_api_key=API_KEY, twilio_api_secret="api-secret")
    assert settings.twilio_auth_token is None


@pytest.mark.unit
@pytest.mark.parametrize("blank", ["", "   "])
def test_blank_credentials_count_as_absent(blank: str) -> None:
    # An empty value in .env is how people disable a line, so it must not
    # register as a configured credential.
    with pytest.raises(ValidationError, match="No Twilio credentials found"):
        make_settings(twilio_auth_token=blank)


# --- client construction ----------------------------------------------------


@pytest.mark.unit
def test_key_auth_still_addresses_the_account() -> None:
    # The account SID must survive: under key auth the username is the key
    # SID, and without the third argument the SDK builds request URLs against
    # the key's own SID and every call 404s.
    client = _build_client(
        make_settings(twilio_api_key=API_KEY, twilio_api_secret="api-secret")
    )
    assert client.username == API_KEY
    assert client.account_sid == ACCOUNT_SID


@pytest.mark.unit
def test_token_auth_authenticates_as_the_account() -> None:
    client = _build_client(make_settings(twilio_auth_token=AUTH_TOKEN))
    assert client.username == ACCOUNT_SID
    assert client.account_sid == ACCOUNT_SID


# --- preflight --------------------------------------------------------------


@pytest.mark.unit
@pytest.mark.anyio
async def test_preflight_names_the_key_masked() -> None:
    settings = make_settings(twilio_api_key=API_KEY, twilio_api_secret="api-secret")
    report = await run_preflight(settings, _Reachable())

    finding = report.find("auth_api_key")
    assert finding is not None
    assert finding.level == "info"
    assert "api-secret" not in finding.message, "the secret is never logged"
    assert report.find("api_key_incomplete") is None


@pytest.mark.unit
@pytest.mark.anyio
async def test_preflight_warns_when_only_the_key_is_set() -> None:
    settings = make_settings(twilio_api_key=API_KEY, twilio_auth_token=AUTH_TOKEN)
    report = await run_preflight(settings, _Reachable())

    finding = report.find("api_key_incomplete")
    assert finding is not None, "a key being ignored is worth saying out loud"
    assert finding.level == "warning"
    assert "TWILIO_API_SECRET is not" in finding.message
    assert report.ok, "but it is not a startup failure"


@pytest.mark.unit
@pytest.mark.anyio
async def test_preflight_warns_when_only_the_secret_is_set() -> None:
    settings = make_settings(twilio_api_secret="api-secret", twilio_auth_token=AUTH_TOKEN)
    report = await run_preflight(settings, _Reachable())

    finding = report.find("api_key_incomplete")
    assert finding is not None
    assert "TWILIO_API_KEY is not" in finding.message


@pytest.mark.unit
@pytest.mark.anyio
async def test_preflight_quiet_about_keys_with_token_only() -> None:
    report = await run_preflight(make_settings(twilio_auth_token=AUTH_TOKEN), _Reachable())

    assert report.find("auth_token") is not None
    assert report.find("api_key_incomplete") is None


@pytest.mark.unit
@pytest.mark.anyio
async def test_rejected_key_blames_the_key_variables() -> None:
    settings = make_settings(twilio_api_key=API_KEY, twilio_api_secret="api-secret")
    report = await run_preflight(settings, _Rejecting())

    finding = report.find("credentials_rejected")
    assert finding is not None
    assert "TWILIO_API_KEY and TWILIO_API_SECRET" in finding.message
    assert "TWILIO_AUTH_TOKEN" not in finding.message, "the token is not in play"
    assert report.fatal


@pytest.mark.unit
@pytest.mark.anyio
async def test_no_permission_is_not_reported_as_a_bad_secret() -> None:
    # 8001 is not a wrong-password error: the credential is recognised and
    # grants nothing. Telling someone to recheck the secret sends them to
    # retype a value that was never wrong.
    class _NoPermission:
        async def fetch_service(self) -> dict[str, str]:
            raise TwilioRestException(
                status=401,
                uri="/Services",
                msg="actor doesn't have any assertions",
                code=8001,
            )

    settings = make_settings(twilio_api_key=API_KEY, twilio_api_secret="api-secret")
    report = await run_preflight(settings, _NoPermission())

    finding = report.find("credentials_lack_permission")
    assert finding is not None, "reported as its own cause, not credentials_rejected"
    assert report.find("credentials_rejected") is None
    assert "Restricted" in finding.message
    assert "different account" in finding.message
    assert report.fatal


@pytest.mark.unit
@pytest.mark.anyio
async def test_rejected_token_blames_the_token() -> None:
    report = await run_preflight(make_settings(twilio_auth_token=AUTH_TOKEN), _Rejecting())

    finding = report.find("credentials_rejected")
    assert finding is not None
    assert "TWILIO_AUTH_TOKEN" in finding.message
