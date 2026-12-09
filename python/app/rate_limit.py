"""In-memory fixed-window rate limiter.

Scope is deliberate: this guards a single process. Behind more than one worker
or instance, counters diverge and the effective limit multiplies by the worker
count -- move the store to Redis before running this in production. Twilio's own
per-verification limits (5 sends, 5 checks, 10-minute TTL) still apply
underneath, so this is defence in depth, not the only control.
"""

from __future__ import annotations

import hashlib
import threading
import time
from dataclasses import dataclass


@dataclass(frozen=True)
class Decision:
    allowed: bool
    remaining: int
    retry_after_seconds: int


class RateLimiter:
    def __init__(self, limit: int, window_seconds: int, max_keys: int = 10_000) -> None:
        if limit < 1:
            raise ValueError("limit must be a positive integer")
        if window_seconds < 1:
            raise ValueError("window_seconds must be a positive integer")
        self._limit = limit
        self._window = float(window_seconds)
        self._max_keys = max_keys
        self._buckets: dict[str, tuple[int, float]] = {}
        # uvicorn can serve requests from a threadpool, so guard the dict.
        self._lock = threading.Lock()

    def consume(self, key: str, now: float | None = None) -> Decision:
        moment = time.monotonic() if now is None else now
        with self._lock:
            self._evict_expired(moment)
            entry = self._buckets.get(key)

            if entry is None or entry[1] <= moment:
                self._buckets[key] = (1, moment + self._window)
                return Decision(True, self._limit - 1, 0)

            count, reset_at = entry
            if count >= self._limit:
                return Decision(False, 0, max(1, int(reset_at - moment) + 1))

            self._buckets[key] = (count + 1, reset_at)
            return Decision(True, self._limit - count - 1, 0)

    def reset(self, key: str) -> None:
        """Clear a key after a successful verification.

        Keeps a verified user from being blocked by their own legitimate
        earlier attempts.
        """
        with self._lock:
            self._buckets.pop(key, None)

    def _evict_expired(self, now: float) -> None:
        if len(self._buckets) < self._max_keys:
            return
        for key in [k for k, (_, reset_at) in self._buckets.items() if reset_at <= now]:
            del self._buckets[key]
        # Still full of live entries: drop oldest insertions to bound memory.
        if len(self._buckets) >= self._max_keys:
            overflow = len(self._buckets) - int(self._max_keys * 0.9)
            for key in list(self._buckets.keys())[:overflow]:
                del self._buckets[key]


def hash_key(value: str) -> str:
    """Hash a destination so numbers and addresses are never memory-resident keys."""
    digest = hashlib.sha256(value.encode("utf-8")).hexdigest()
    return digest[:22]
