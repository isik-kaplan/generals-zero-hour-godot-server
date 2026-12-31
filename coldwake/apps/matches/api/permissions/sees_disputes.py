from django.utils.translation import gettext_lazy as _
from isik.django.drf.permissions import SignedInPermission

from apps.common.api.refusals import STAFF_ONLY


class SeesDisputes(SignedInPermission):
    """Staff: a dispute shows what each player's game claimed."""

    message = _("Only staff see disputed matches.")
    code = STAFF_ONLY

    def allows(self, user, request, view):
        return user.is_staff
