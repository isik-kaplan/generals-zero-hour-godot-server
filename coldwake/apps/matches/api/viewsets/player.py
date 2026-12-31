from django.contrib.auth import get_user_model
from isik.django.drf.viewsets import BaseViewSet
from rest_framework import mixins
from rest_framework.filters import SearchFilter

from apps.matches.api.serializers.player import PlayerSerializer
from apps.matches.api.serializers.player_name import PlayerNameSerializer
from apps.matches.models import Match, MatchPlayer


class PlayerViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, BaseViewSet):
    """A player's public profile. Somebody without a finished match has none, so this says nothing of who has an
    account."""

    endpoint = "players"
    serializer_class = PlayerSerializer
    queryset = get_user_model().objects.none()
    filter_backends = [SearchFilter]
    # From its start on, which an index answers.
    search_fields = ["^username"]

    def get_queryset(self):
        played = MatchPlayer.objects.exclude(match__status=Match.Status.WAITING).filter(user__isnull=False)
        players = get_user_model().objects.filter(is_active=True, pk__in=played.values("user"))
        if self.action == "list":
            return players.filter(username__isnull=False).order_by("username")
        return players.prefetch_related("ratings")

    def get_serializer_class(self):
        return PlayerNameSerializer if self.action == "list" else PlayerSerializer
