"""Auth middleware: no batch request per call, cached token, fail closed."""
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from requests.exceptions import ConnectionError as RequestsConnectionError

from channel_app_template.api import auth
from channel_app_template.api.main import app


class FakeClock:
    def __init__(self):
        self.now = 1000.0

    def __call__(self):
        return self.now


class FakeOmnitron:
    """Stands in for OmnitronIntegration; counts logins, records create_batch."""

    def __init__(self, token="t-1", active=True, error=None):
        self.token = token
        self.active = active
        self.error = error
        self.opened = []

    def __call__(self, create_batch=True, content_type=None):
        self.opened.append(create_batch)
        return self

    def __enter__(self):
        if self.error:
            raise self.error
        if not self.active:
            return None  # channel_app returns None for an inactive channel
        conf = {"token": self.token} if self.token is not None else {}
        return SimpleNamespace(channel=SimpleNamespace(conf=conf))

    def __exit__(self, *exc):
        return False


@pytest.fixture
def omnitron(monkeypatch):
    fake = FakeOmnitron()
    monkeypatch.setattr(auth, "OmnitronIntegration", fake)
    return fake


@pytest.fixture
def clock():
    return FakeClock()


@pytest.fixture
def provider(omnitron, clock):
    return auth.ChannelTokenProvider(ttl_seconds=60, min_refresh_seconds=5, clock=clock)


def test_verification_does_not_create_a_batch_request(provider, omnitron):
    assert provider.verify("t-1") is True
    assert omnitron.opened == [False]


def test_comparison_is_constant_time(provider, monkeypatch):
    calls = []
    real = auth.hmac.compare_digest

    def spy(a, b):
        calls.append((a, b))
        return real(a, b)

    monkeypatch.setattr(auth.hmac, "compare_digest", spy)
    provider.verify("t-1")
    assert calls == [("t-1", "t-1")]


def test_token_is_cached_within_ttl(provider, omnitron, clock):
    """10 requests within TTL -> one Omnitron call."""
    for _ in range(10):
        assert provider.verify("t-1")
        clock.now += 5
    assert len(omnitron.opened) == 1
    clock.now += 60
    assert provider.verify("t-1")
    assert len(omnitron.opened) == 2


def test_rotated_token_works_immediately_and_old_one_is_rejected(provider, omnitron, clock):
    assert provider.verify("t-1")
    omnitron.token = "t-2"
    clock.now += 6
    assert provider.verify("t-2") is True
    assert provider.verify("t-1") is False


def test_forced_refresh_is_rate_limited(provider, omnitron, clock):
    """A stream of wrong tokens must not turn into a stream of logins."""
    provider.verify("t-1")
    for _ in range(20):
        assert provider.verify("wrong") is False
    assert len(omnitron.opened) == 1
    clock.now += 6
    assert provider.verify("wrong") is False
    assert len(omnitron.opened) == 2


@pytest.mark.parametrize(
    "fake",
    [FakeOmnitron(active=False), FakeOmnitron(token=None), FakeOmnitron(token="")],
    ids=["inactive-channel", "no-token-in-conf", "empty-token"],
)
def test_fails_closed_without_a_channel_token(monkeypatch, clock, fake):
    monkeypatch.setattr(auth, "OmnitronIntegration", fake)
    provider = auth.ChannelTokenProvider(ttl_seconds=60, clock=clock)
    assert provider.verify("") is False
    assert provider.verify("anything") is False


def test_unreachable_omnitron_raises_unavailable(monkeypatch, clock):
    monkeypatch.setattr(
        auth, "OmnitronIntegration", FakeOmnitron(error=RequestsConnectionError("down"))
    )
    provider = auth.ChannelTokenProvider(ttl_seconds=60, clock=clock)
    with pytest.raises(auth.ChannelUnavailable):
        provider.verify("t-1")


class _Provider:
    def __init__(self, result):
        self.result = result

    def verify(self, token):
        if isinstance(self.result, Exception):
            raise self.result
        return self.result and token == "good"


@pytest.mark.parametrize(
    "headers, provider_result, expected",
    [
        ({}, True, 401),
        ({"Authorization": "Bearer good"}, True, 401),
        ({"Authorization": "Token "}, True, 401),
        ({"Authorization": "Token bad"}, True, 403),
        ({"Authorization": "Token good"}, True, 200),
        ({"Authorization": "Token good"}, False, 403),
        ({"Authorization": "Token good"}, auth.ChannelUnavailable("down"), 503),
    ],
)
def test_middleware_contract(monkeypatch, headers, provider_result, expected):
    monkeypatch.setattr(auth, "token_provider", _Provider(provider_result))
    monkeypatch.setattr(
        "channel_app_template.api.routes.get_task_info_list", lambda: []
    )
    response = TestClient(app).get("/api/task-list", headers=headers)
    assert response.status_code == expected
    if expected != 200:
        assert "detail" in response.json()
