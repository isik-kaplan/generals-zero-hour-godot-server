"""The game as an OAuth application of this project's own: public, since a program anybody can read keeps no secret."""

from isik.django.apps.permissions.rows import rows_named

from apps.oauth_provider.models import Application
from apps.oauth_provider.services import approve_application, register_application
from apps.users.permissions import Permission


CLIENT_ID = "coldwake-game"
# Any port: the game takes a free one each time (RFC 8252, section 7.3).
REDIRECT_URI = "http://127.0.0.1/callback"


def register_game_client(owner):
    scopes = list(rows_named([str(Permission.MATCHES_PLAY_ONLINE)]))
    application = register_application(
        user=owner,
        requested_scopes=scopes,
        client_id=CLIENT_ID,
        client_type=Application.CLIENT_PUBLIC,
        redirect_uris=REDIRECT_URI,
        name="Coldwake (the game)",
        description="Plays online under your name, and reports your matches.",
    )
    return approve_application(application, scopes)
