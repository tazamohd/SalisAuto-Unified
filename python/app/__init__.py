"""Twilio Verify v2 one-time code service (SMS + email)."""

__all__ = ["create_app"]


def __getattr__(name: str):
    # Lazy so importing the package does not require configuration to be present.
    if name == "create_app":
        from .main import create_app

        return create_app
    raise AttributeError(name)
