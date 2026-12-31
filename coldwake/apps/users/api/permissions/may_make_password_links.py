from django.utils.translation import gettext_lazy as _
from isik.django.drf.permissions import SignedInPermission

from apps.common.api.refusals import SUPERUSERS_ONLY


class MayMakePasswordLinks(SignedInPermission):
    """Superusers: whoever holds the link gets into the account, with all that account may do."""

    message = _("Only a superuser makes a link for a new password.")
    code = SUPERUSERS_ONLY

    def allows(self, user, request, view):
        return user.is_superuser
