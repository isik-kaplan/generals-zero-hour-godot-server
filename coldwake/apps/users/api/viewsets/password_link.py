from django.utils.translation import gettext_lazy as _
from drf_spectacular.utils import extend_schema
from isik.django.apps.idempotency.drf import IdempotencyMixin, NoReplay
from isik.django.drf.viewsets import NoPrecondition, PreconditionMixin
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.common.api.reauthentication import ProvesWhoTheyAre
from apps.users.api.permissions.may_make_password_links import MayMakePasswordLinks
from apps.users.api.serializers.password_link import PasswordLinkSerializer
from apps.users.models.user import User
from apps.users.password_links import password_link


class PasswordLinkViewSet(ProvesWhoTheyAre, IdempotencyMixin, PreconditionMixin, viewsets.GenericViewSet):
    """A superuser making somebody a link that sets a new password, to hand over where no mail reaches them."""

    endpoint = "users-password-link"
    permission_classes = [MayMakePasswordLinks]
    serializer_class = PasswordLinkSerializer
    queryset = User.objects.all()
    reauthentication_acts = {"make": None}
    idempotency_no_replay_actions = {
        "make": NoReplay(reason="a kept answer would keep a way into the account, and asking again is harmless"),
    }
    precondition_exempt_actions = {
        "make": NoPrecondition(reason="making a link changes nothing of the account, only opening it does")
    }

    def refuse_before_proving(self, request):
        if self.get_object().pk == request.user.pk:
            return _("You change your own password in your profile.")
        return None

    @extend_schema(request=None, responses=PasswordLinkSerializer)
    @action(detail=True, methods=["post"], url_path="password-link")
    def make(self, request, pk=None):
        """Makes a link that sets this person a new password. It is shown this once and works once; until then their
        old password goes on working."""
        link = password_link(self.get_object(), staff=request.user)
        return Response(PasswordLinkSerializer({"url": link}).data)
