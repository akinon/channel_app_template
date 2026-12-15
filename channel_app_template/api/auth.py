"""Channel token verification for the API.

The channel token lives in Omnitron (``channel.conf["token"]``). It is read
with ``create_batch=False`` (no batch request per API call), cached for
``CHANNEL_TOKEN_CACHE_TTL`` seconds, refreshed early when a request carries a
different token (token rotation) but at most every ``min_refresh_seconds``,
and compared in constant time.
"""
import hmac
import logging
import os
import threading
import time
from typing import Callable, Optional

from channel_app_template.akinon.integration import OmnitronIntegration

logger = logging.getLogger(__name__)

DEFAULT_TTL_SECONDS = 60.0
DEFAULT_MIN_REFRESH_SECONDS = 5.0


class ChannelUnavailable(Exception):
    """Omnitron could not be reached to read the channel token."""


class ChannelTokenProvider:
    def __init__(
        self,
        ttl_seconds: float = DEFAULT_TTL_SECONDS,
        min_refresh_seconds: float = DEFAULT_MIN_REFRESH_SECONDS,
        clock: Callable[[], float] = time.monotonic,
    ):
        self.ttl_seconds = ttl_seconds
        self.min_refresh_seconds = min_refresh_seconds
        self.clock = clock
        self._lock = threading.Lock()
        self._token: Optional[str] = None
        self._fetched_at: Optional[float] = None

    def verify(self, token: str) -> bool:
        if not token:
            return False
        current = self._current(force_refresh=False)
        if current and hmac.compare_digest(current, token):
            return True
        # The token may have been rotated in Omnitron: re-read it once.
        current = self._current(force_refresh=True)
        return bool(current) and hmac.compare_digest(current, token)

    def _current(self, force_refresh: bool) -> Optional[str]:
        with self._lock:
            now = self.clock()
            age = None if self._fetched_at is None else now - self._fetched_at
            expired = age is None or age >= self.ttl_seconds
            may_refresh = age is None or age >= self.min_refresh_seconds
            if expired or (force_refresh and may_refresh):
                self._token = self._fetch()
                self._fetched_at = now
            return self._token

    @staticmethod
    def _fetch() -> Optional[str]:
        try:
            with OmnitronIntegration(create_batch=False) as integration:
                if integration is None:  # inactive channel
                    return None
                conf = getattr(integration.channel, "conf", None) or {}
                token = conf.get("token")
                return token if isinstance(token, str) and token else None
        except Exception as exc:  # noqa: BLE001 — any failure means "unavailable"
            logger.warning("Could not read channel token from Omnitron: %s", exc)
            raise ChannelUnavailable(str(exc)) from exc


def _ttl_from_env() -> float:
    raw = os.getenv("CHANNEL_TOKEN_CACHE_TTL")
    if not raw:
        return DEFAULT_TTL_SECONDS
    try:
        value = float(raw)
    except ValueError:
        raise ValueError(f"CHANNEL_TOKEN_CACHE_TTL must be a number of seconds, got {raw!r}")
    if value < 0:
        raise ValueError(f"CHANNEL_TOKEN_CACHE_TTL must not be negative, got {raw!r}")
    return value


token_provider = ChannelTokenProvider(ttl_seconds=_ttl_from_env())
