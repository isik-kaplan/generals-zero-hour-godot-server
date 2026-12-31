from django.utils.translation import gettext_lazy as _
from isik.django.drf.permissions import SignedInPermission

from apps.users.permissions import Permission


class PlaysOnline(SignedInPermission):
    """The game, acting for somebody who let it. The scope is the person's to give without holding it: it reaches
    only their own matches."""

    message = _("Only the game does this, for a player who signed in with it.")
    code = "game_only"

    def allows(self, user, request, view):
        return user.acting_through_a_token and str(Permission.MATCHES_PLAY_ONLINE) in user.token_scopes
