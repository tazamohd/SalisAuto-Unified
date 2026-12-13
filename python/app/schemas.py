"""Request and response schemas.

Request bodies stay permissive here (plain strings) because the channel-aware
rules in `validation.py` produce better messages than a single regex could, and
they must run after the channel is known. Response models are strict so no
Twilio field is ever echoed back by accident.
"""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


class StartRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    to: str = Field(..., max_length=254, description="Phone number in E.164 format, or email")
    channel: str | None = Field(
        default=None, max_length=16, description="sms or email; defaults to the first configured"
    )


class CheckRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    to: str = Field(..., max_length=254)
    code: str = Field(..., max_length=16)
    channel: str | None = Field(default=None, max_length=16)


class StartResponse(BaseModel):
    status: str
    channel: str
    to: str = Field(description="Masked destination")
    expires_in_seconds: int


class CheckResponse(BaseModel):
    status: str
    valid: bool
    to: str = Field(description="Masked destination")


class HealthResponse(BaseModel):
    status: str
    channels: list[str]
    service_sid: str
    # Observed per-channel readiness. Operator-facing: it carries Twilio codes
    # and console hints, so drop the field if /api/health is ever public.
    channel_status: dict[str, dict[str, object]] = Field(default_factory=dict)


class ErrorBody(BaseModel):
    code: str
    message: str
    retry_after_seconds: int | None = None


class ErrorResponse(BaseModel):
    error: ErrorBody
