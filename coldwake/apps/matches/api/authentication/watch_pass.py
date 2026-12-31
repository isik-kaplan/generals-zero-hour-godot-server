from django.utils.translation import gettext_lazy as _
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

from apps.matches.watching import holder_of_pass


class WatchPassAuthentication(BaseAuthentication):
    """The pass in the address says who is asking, so the player's limits and features are read as theirs."""

    def authenticate(self, request):
        user = holder_of_pass(request.parser_context["kwargs"]["token"])
        if user is None:
            raise AuthenticationFailed(_("This address no longer works."))
        return user, None
