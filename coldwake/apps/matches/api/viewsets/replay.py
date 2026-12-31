from datetime import timedelta

from django.conf import settings
from django.core.files.storage import default_storage
from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from isik.django.drf.error_handling import refusal
from isik.django.drf.permissions import guarding
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny

from apps.common.api.viewsets import BaseModelViewSet
from apps.common.files import serve_file
from apps.matches.api.permissions.plays_online import PlaysOnline
from apps.matches.api.serializers.replay import ReplaySerializer
from apps.matches.models import Match, Replay
from apps.matches.one_file import send_with_views
from apps.matches.replay_files import clean_replay
from apps.oauth_provider.authentication import ApplicationTokenAuthentication


# How long a longer replay of another player may take the place of the first.
REPLACEABLE = timedelta(days=1)


class ReplayViewSet(BaseModelViewSet):
    """Replays of matches, uploaded by the players' games: one for a match, the longest of those that come within a
    day. Anybody may download that of a finished match, the players' views in it, where the site offers them."""

    model = Replay
    endpoint = "replays"
    serializer_class = ReplaySerializer
    http_method_names = ["get", "post", "head", "options"]
    # Tokens alone, so an expired one answers 401 and the game knows to refresh it.
    authentication_classes = [ApplicationTokenAuthentication]
    permission_classes = [guarding(PlaysOnline, actions=["create"])]
    token_actions = frozenset({"create"})

    def get_throttles(self):
        self.throttle_scope = "replays" if self.action == "create" else None
        return super().get_throttles()

    def get_queryset(self):
        offered = super().get_queryset().exclude(match__status=Match.Status.WAITING)
        return offered if settings.MATCH_REPLAY_DOWNLOADS else offered.none()

    def perform_create(self, serializer):
        match, upload = serializer.validated_data["match"], serializer.validated_data["file"]
        person = self.request.user
        # Told alike whether it isn't there or isn't theirs.
        if not match.reports.filter(reporter=person).exists():
            raise refusal(_("Report the match first."), code="not_reported", status=400)
        # The players' games all send theirs as the match ends: the second waits here, and is told there is one.
        Match.objects.select_for_update().get(pk=match.pk)
        there = Replay.objects.filter(match=match).first()
        taken = refusal(_("This match has its replay already."), code="already_uploaded", status=409)
        if there and (there.uploader_id == person.pk or match.created_at < timezone.now() - REPLACEABLE):
            raise taken
        kept, steps, rules = clean_replay(upload)
        if there:
            # Whoever leaves first records less than the one who stays to the end.
            if steps <= there.steps:
                raise taken
            replaced = there.file.name
            transaction.on_commit(lambda: default_storage.delete(replaced))
            # The same row: the players' views hang on it, and fit the longer one as well.
            serializer.instance = there
        kept.name = Replay.new_name()
        serializer.save(uploader=person, file=kept, size=kept.size, steps=steps, rules=rules)

    @extend_schema(responses={(200, "*/*"): OpenApiTypes.BINARY})
    @action(detail=True, methods=["get"], permission_classes=[AllowAny])
    def download(self, request, pk=None):
        replay = self.get_object()
        if replay.rules is None:
            # The original's format has no place for a view, and is not packed inside.
            return serve_file(replay.file.name, as_attachment=True, filename=f"coldwake-{replay.pk}.rep.gz")
        return send_with_views(replay)
