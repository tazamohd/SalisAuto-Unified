"""Application factory and error handling."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from twilio.base.exceptions import TwilioRestException

from .channel_status import ChannelStatus
from .config import Settings, get_settings
from .dependencies import Limiters
from .errors import ApiError, to_api_error
from .preflight import run_preflight
from .routes import router
from .verify_service import VerifyService

logger = logging.getLogger("verify")

_STATIC_DIR = Path(__file__).resolve().parent.parent / "static"

_SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store",
}


def _configure_logging(level: str) -> None:
    logging.basicConfig(
        level=getattr(logging, level.upper(), logging.INFO),
        format="%(asctime)s %(levelname)s %(name)s %(message)s",
    )
    # The Twilio SDK logs every request and the full response headers at INFO,
    # which buries our own lines and puts upstream account detail in the log.
    # Warnings and errors still come through.
    logging.getLogger("twilio.http_client").setLevel(logging.WARNING)


def _error_response(error: ApiError) -> JSONResponse:
    body: dict[str, object] = {"code": error.code, "message": error.message}
    headers: dict[str, str] = dict(_SECURITY_HEADERS)

    if error.retry_after_seconds is not None:
        body["retry_after_seconds"] = error.retry_after_seconds
        headers["Retry-After"] = str(error.retry_after_seconds)

    return JSONResponse(status_code=error.status, content={"error": body}, headers=headers)


def create_app(settings: Settings | None = None) -> FastAPI:
    resolved = settings or get_settings()
    _configure_logging(resolved.log_level)

    @asynccontextmanager
    async def lifespan(app_: FastAPI):
        if resolved.preflight:
            report = await run_preflight(resolved, app_.state.verify_service)
            if report.fatal:
                # Every request would fail the same way, so serving would only
                # turn a clear configuration error into a stream of 500s. Set
                # PREFLIGHT=false to start anyway.
                raise RuntimeError(
                    "preflight checks failed: "
                    + "; ".join(f.message for f in report.findings if f.level == "error")
                )

        logger.info(
            "ready: channels=%s service=%s ui=%s",
            ",".join(resolved.channels),
            resolved.masked_service_sid,
            "on" if resolved.enable_ui else "off",
        )
        yield

    app = FastAPI(
        title="Twilio Verify service",
        description="One-time code verification over SMS and email.",
        version="1.0.0",
        lifespan=lifespan,
    )

    # Set eagerly rather than in lifespan, so the app is fully usable by any
    # caller that does not run startup (plain TestClient, ASGI embedding).
    # Neither constructor performs I/O.
    app.state.settings = resolved
    app.state.verify_service = VerifyService(resolved)
    app.state.limiters = Limiters(resolved)
    app.state.channel_status = ChannelStatus(resolved.channels)

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        response = await call_next(request)
        for header, value in _SECURITY_HEADERS.items():
            response.headers.setdefault(header, value)
        return response

    @app.exception_handler(ApiError)
    async def handle_api_error(_request: Request, error: ApiError) -> JSONResponse:
        if error.status >= 500:
            logger.error("request failed: %s (twilio=%s)", error.code, error.twilio_code)
        else:
            logger.warning("request rejected: %s", error.code)
        return _error_response(error)

    @app.exception_handler(TwilioRestException)
    async def handle_twilio_error(_request: Request, error: TwilioRestException) -> JSONResponse:
        api_error = to_api_error(error)
        if api_error.status >= 500:
            logger.error("twilio call failed: code=%s status=%s", error.code, error.status)
        else:
            logger.warning("twilio rejected request: code=%s", error.code)
        return _error_response(api_error)

    app.include_router(router, prefix="/api")

    if resolved.enable_ui and _STATIC_DIR.is_dir():
        app.mount("/", StaticFiles(directory=_STATIC_DIR, html=True), name="ui")

    return app


# No module-level `app = create_app()`: that would make importing this module
# require full configuration, which breaks tests and any tooling that merely
# imports it. Run it with uvicorn's factory mode instead:
#
#   uvicorn app.main:create_app --factory --port 8000
