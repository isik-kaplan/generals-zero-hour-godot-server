from django.utils.translation import gettext_lazy as _
from isik.django.drf.error_handling import refusal
from isik.django.drf.permissions import guarding

from apps.common.api.viewsets import BaseModelViewSet
from apps.matches.api.permissions.plays_online import PlaysOnline
from apps.matches.api.serializers.replay_view import ReplayViewSerializer
from apps.matches.models import Replay, ReplayView
from apps.matches.replay_files import check_view
from apps.oauth_provider.authentication import ApplicationTokenAuthentication


class ReplayViewViewSet(BaseModelViewSet):
    """What each player saw and did, uploaded by their own game after the match, one each. They are
    downloaded inside the replay."""

    model = ReplayView
    endpoint = "replay-views"
    serializer_class = ReplayViewSerializer
    http_method_names = ["post", "options"]
    # Tokens alone, so an expired one answers 401 and the game knows to refresh it.
    authentication_classes = [ApplicationTokenAuthentication]
    permission_classes = [guarding(PlaysOnline, actions=["create"])]
    token_actions = frozenset({"create"})
    throttle_scope = "replays"

    def perform_create(self, serializer):
        match, upload = serializer.validated_data.pop("match"), serializer.validated_data["file"]
        person = self.request.user
        # A game reports as its match ends, so this also keeps a view from coming before.
        if not match.reports.filter(reporter=person).exists():
            raise refusal(_("Report the match first."), code="not_reported", status=400)
        replay = Replay.objects.select_for_update().filter(match=match).first()
        if replay is None:
            raise refusal(_("Upload the replay first."), code="no_replay", status=409)
        if replay.views.filter(user=person).exists():
            raise refusal(_("Your view is there already."), code="already_uploaded", status=409)
        check_view(upload, match.players.get(user=person).seat)
        size = upload.size
        upload.name = ReplayView.new_name()
        serializer.save(replay=replay, user=person, size=size)
