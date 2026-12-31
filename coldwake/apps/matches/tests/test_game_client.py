"""Signing in from the game, as it will: its own browser window, a port of its own choosing, PKCE and no secret."""

from urllib.parse import parse_qs, urlsplit

import pytest
from django.core.management import call_command

from apps.common.links import api_path
from apps.matches.game_client import CLIENT_ID
from apps.matches.tests.conftest import SCOPE
from apps.oauth_provider.models import Application
from apps.oauth_provider.tests import conftest as oauth
from apps.users.models.user import User


provider = oauth.provider
alice = oauth.alice
signed_in = oauth.signed_in
BACK = "http://127.0.0.1:5000/callback"


@pytest.fixture
def in_production(provider):
    """As outside DEBUG, where every other application must return to https."""
    provider.OAUTH2_PROVIDER = {**provider.OAUTH2_PROVIDER, "ALLOWED_REDIRECT_URI_SCHEMES": ["https"]}


def _consent(client, application, redirect_uri, **changed):
    return oauth.consent(client, application, scope=SCOPE, redirect_uri=redirect_uri, **changed)["Location"]


def _post(client, name, **data):
    return client.post(oauth.o(name), {"client_id": CLIENT_ID, **data}, HTTP_HOST=oauth.auth_host())


@pytest.mark.django_db
@pytest.mark.usefixtures("in_production", "signed_in")
class TestSigningIn:
    @pytest.mark.parametrize("port", [49152, 61234])
    def test_any_port_of_this_computer_gets_a_token_that_works_until_signed_out(self, client, game_client, port):
        back = f"http://127.0.0.1:{port}/callback"
        sent = _consent(client, game_client, back)
        answer = parse_qs(urlsplit(sent).query)
        assert sent.startswith(f"{back}?")
        assert answer["state"] == ["the-state"]

        exchange = {"grant_type": "authorization_code", "code": answer["code"][0], "redirect_uri": back}
        tokens = _post(client, "token", **exchange, code_verifier=oauth.VERIFIER).json()
        client.logout()
        ticket = client.post(
            api_path("matches:match-tickets-list"),
            {"connection": "00" * 8},
            content_type="application/json",
            headers={"Authorization": f"Bearer {tokens['access_token']}"},
        )
        assert (ticket.status_code, ticket.json()["name"]) == (201, "alice")

        _post(client, "revoke-token", token=tokens["refresh_token"])
        again = _post(client, "token", grant_type="refresh_token", refresh_token=tokens["refresh_token"])
        assert again.status_code == 400

    @pytest.mark.parametrize(
        "elsewhere",
        [
            "http://127.0.0.1:5000/other",
            "http://localhost:5000/callback",
            "http://127.0.0.2:5000/callback",
            "http://127.0.0.1.example.test:5000/callback",
            "https://127.0.0.1:5000/callback",
            "http://evil.example.test/callback",
            "http://127.0.0.1:5000@evil.example.test/callback",
        ],
    )
    def test_nowhere_else_gets_a_code(self, client, game_client, elsewhere):
        assert "code=" not in _consent(client, game_client, elsewhere)

    def test_a_code_without_its_verifier_is_worth_nothing(self, client, game_client):
        code = parse_qs(urlsplit(_consent(client, game_client, BACK)).query)["code"][0]
        asked = {"grant_type": "authorization_code", "code": code, "redirect_uri": BACK}

        assert _post(client, "token", **asked).status_code == 400
        assert _post(client, "token", **asked, code_verifier="x" * 43).status_code == 400

    def test_no_challenge_no_code(self, client, game_client):
        assert "code=" not in _consent(client, game_client, BACK, code_challenge="")


@pytest.mark.parametrize(
    ("uris", "plain"),
    [
        ("http://127.0.0.1/callback", True),
        ("http://[::1]/callback https://app.example.test/", True),
        ("https://app.example.test/", False),
        ("http://127.0.0.1/callback http://app.example.test/", False),
        ("http://localhost/callback", False),
    ],
)
def test_http_is_only_for_this_computer_s_own_address(settings, uris, plain):
    settings.OAUTH2_PROVIDER = {**settings.OAUTH2_PROVIDER, "ALLOWED_REDIRECT_URI_SCHEMES": ["https"]}

    assert ("http" in Application(redirect_uris=uris).get_allowed_schemes()) is plain


@pytest.mark.django_db
class TestRegistering:
    def test_once_and_approved_for_its_one_scope(self, owner, capsys):
        call_command("register_game_client")
        call_command("register_game_client")

        application = Application.objects.get(client_id=CLIENT_ID)
        assert (application.user, application.approval, application.client_type) == (owner, "approved", "public")
        assert [scope.codename for scope in application.approved_scopes.all()] == [SCOPE]
        assert "already registered" in capsys.readouterr().out

    def test_not_without_a_superuser(self, capsys):
        User.objects.create_user(username="alice", email="alice@example.test")
        call_command("register_game_client")

        assert not Application.objects.exists()
        assert "no superuser" in capsys.readouterr().out
