from django.utils import timezone
from drf_spectacular.utils import extend_schema
from isik.django.apps.idempotency.drf import IdempotencyMixin, NoIdempotencyKey
from isik.django.drf.viewsets import BaseViewSet
from rest_framework import status
from rest_framework.response import Response
from rest_framework.reverse import reverse

from apps.common.api.throttling import OwnLimitAlone
from apps.matches.api.permissions.may_watch import MayWatch
from apps.matches.api.serializers.watch_pass import WatchPassSerializer
from apps.matches.models import Replay
from apps.matches.watching import LIFETIME, issue_watch_pass


class WatchPassViewSet(OwnLimitAlone, IdempotencyMixin, BaseViewSet):
    """Lets the browser player read the game's files and one match's replay for a few minutes. For whoever may
    watch here: everybody, unless the site keeps it to some accounts."""

    endpoint = "watch-passes"
    # Only the schema generator reads it: a pass is no row.
    queryset = Replay.objects.none()
    serializer_class = WatchPassSerializer
    permission_classes = [MayWatch]
    throttle_scope = "watch_passes"
    idempotency_exempt_actions = {
        "create": NoIdempotencyKey(reason="a pass is signed and forgotten, so asking twice changes nothing"),
    }

    @extend_schema(responses={201: WatchPassSerializer})
    def create(self, request):
        asked = WatchPassSerializer(data=request.data)
        asked.is_valid(raise_exception=True)
        match, token = asked.validated_data["match"], issue_watch_pass(request.user)

        def address(route, **kwargs):
            return reverse(f"matches:{route}", kwargs={"token": token, **kwargs}, request=request)

        shown = {
            "address": address("game-files", name="x").removesuffix("x"),
            "rules": match.replay.rules,
            "replay": address("watched-replays", pk=match.replay.pk),
            "expires_at": timezone.now() + LIFETIME,
        }
        return Response(WatchPassSerializer(shown).data, status=status.HTTP_201_CREATED)
