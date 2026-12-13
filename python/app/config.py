"""Configuration, validated at import time so the process fails fast."""

from __future__ import annotations

import re
from functools import lru_cache

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ALLOWED_CHANNELS: tuple[str, ...] = ("sms", "email")

_ACCOUNT_SID = re.compile(r"^AC[0-9a-fA-F]{32}$")
_SERVICE_SID = re.compile(r"^VA[0-9a-fA-F]{32}$")
_API_KEY = re.compile(r"^SK[0-9a-fA-F]{32}$")

# Twilio's own verification TTL. Informational only; it is not configurable.
VERIFICATION_TTL_SECONDS = 600


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    twilio_account_sid: str
    twilio_verify_service_sid: str

    # Credentials: an API key pair is preferred when both halves are present.
    # A key is scoped and revocable on its own, so rotating one does not
    # disturb other integrations, whereas the Auth Token is the account's root
    # credential. One of the two must be configured; see _check_credentials.
    #
    # The account SID stays required either way — the SDK needs it to build
    # request URLs, and under key auth the username no longer implies it.
    twilio_api_key: str | None = None
    twilio_api_secret: str | None = None
    twilio_auth_token: str | None = None

    port: int = Field(default=8000, ge=1, le=65535)
    enable_ui: bool = True
    trust_proxy: bool = False

    verify_channels: str = "sms,email"
    verify_email_from: str | None = None
    verify_email_from_name: str | None = None
    verify_locale: str | None = None

    # Startup checks reach out to Twilio. Off for tests and offline dev.
    preflight: bool = True

    # App-level limits in front of Twilio's per-verification caps
    # (5 sends, 5 checks, 10-minute TTL).
    #
    # Per-destination and per-IP budgets are separate on purpose: many
    # legitimate users share one egress IP (office NAT, mobile carrier, VPN),
    # so a per-IP budget as small as the per-destination one would lock out
    # everyone behind it. Keep per-IP generous enough for a shared address but
    # tight enough to stop one client enumerating many destinations.
    send_limit_per_window: int = Field(default=5, ge=1)
    check_limit_per_window: int = Field(default=10, ge=1)
    send_limit_per_ip: int = Field(default=30, ge=1)
    check_limit_per_ip: int = Field(default=60, ge=1)
    rate_limit_window_seconds: int = Field(default=600, ge=1)

    log_level: str = "INFO"

    @field_validator("twilio_account_sid")
    @classmethod
    def _check_account_sid(cls, value: str) -> str:
        if not _ACCOUNT_SID.match(value):
            raise ValueError("TWILIO_ACCOUNT_SID must be AC followed by 32 hex characters")
        return value

    @field_validator("twilio_verify_service_sid")
    @classmethod
    def _check_service_sid(cls, value: str) -> str:
        if not _SERVICE_SID.match(value):
            raise ValueError("TWILIO_VERIFY_SERVICE_SID must be VA followed by 32 hex characters")
        return value

    @field_validator("twilio_auth_token")
    @classmethod
    def _check_auth_token(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        if len(value.strip()) < 16:
            raise ValueError("TWILIO_AUTH_TOKEN looks too short to be valid")
        return value.strip()

    @field_validator("twilio_api_key")
    @classmethod
    def _check_api_key(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        if not _API_KEY.match(value.strip()):
            raise ValueError("TWILIO_API_KEY must be SK followed by 32 hex characters")
        return value.strip()

    @field_validator("twilio_api_secret")
    @classmethod
    def _check_api_secret(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        return value.strip()

    @model_validator(mode="after")
    def _check_credentials(self) -> "Settings":
        # A half-configured key pair is not fatal: the Auth Token still works.
        # It is silent, though, so preflight reports it as api_key_incomplete.
        if self.auth_mode == "api_key" or self.twilio_auth_token:
            return self
        raise ValueError(
            "No Twilio credentials found. Set TWILIO_API_KEY and TWILIO_API_SECRET "
            "(preferred), or TWILIO_AUTH_TOKEN."
        )

    @property
    def auth_mode(self) -> str:
        """'api_key' when both halves of a key pair are set, else 'auth_token'."""
        if self.twilio_api_key and self.twilio_api_secret:
            return "api_key"
        return "auth_token"

    @model_validator(mode="after")
    def _check_channels(self) -> "Settings":
        if not self.channels:
            raise ValueError("VERIFY_CHANNELS must list at least one channel")
        invalid = [c for c in self.channels if c not in ALLOWED_CHANNELS]
        if invalid:
            raise ValueError(
                f"VERIFY_CHANNELS contains unsupported channel(s): {', '.join(invalid)}. "
                f"Supported: {', '.join(ALLOWED_CHANNELS)}."
            )
        return self

    @property
    def channels(self) -> tuple[str, ...]:
        return tuple(
            part.strip().lower() for part in self.verify_channels.split(",") if part.strip()
        )

    @property
    def masked_service_sid(self) -> str:
        return f"{self.twilio_verify_service_sid[:6]}...{self.twilio_verify_service_sid[-4:]}"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]
