from drf_spectacular.utils import extend_schema
from isik.django.drf.viewsets import BaseViewSet
from rest_framework.generics import get_object_or_404

from apps.common.api.throttling import OwnLimitAlone
from apps.matches.api.authentication.watch_pass import WatchPassAuthentication
from apps.matches.api.permissions.may_watch import MayWatch
from apps.matches.models import Match, Replay
from apps.matches.one_file import send_with_views


@extend_schema(exclude=True)
class WatchedFileViewSet(OwnLimitAlone, BaseViewSet):
    """A replay, the players' views in it, for the browser player, under a pass's address. It reaches only a frame that
    can touch nothing of the site, so this works while downloads are off."""

    endpoint = "watched-files"
    # No player reads the original's format.
    queryset = Replay.objects.exclude(match__status=Match.Status.WAITING).exclude(rules=None)
    authentication_classes = [WatchPassAuthentication]
    permission_classes = [MayWatch]
    throttle_scope = "game_files"

    def retrieve(self, request, token, pk):
        return send_with_views(get_object_or_404(self.get_queryset(), pk=pk))
