from drf_spectacular.utils import extend_schema
from isik.django.drf.viewsets import BaseViewSet

from apps.common.api.throttling import OwnLimitAlone
from apps.common.files import serve_game_file
from apps.matches.api.authentication.watch_pass import WatchPassAuthentication
from apps.matches.api.permissions.may_watch import MayWatch
from apps.matches.models import Replay


@extend_schema(exclude=True)
class GameFileViewSet(OwnLimitAlone, BaseViewSet):
    """The game's own files, for the browser player, under a pass's address. nginx sends them."""

    endpoint = "game-files"
    queryset = Replay.objects.none()
    authentication_classes = [WatchPassAuthentication]
    # Asked at every file, so closing it ends the passes already out.
    permission_classes = [MayWatch]
    throttle_scope = "game_files"

    def retrieve(self, request, token, name):
        return serve_game_file(name)
