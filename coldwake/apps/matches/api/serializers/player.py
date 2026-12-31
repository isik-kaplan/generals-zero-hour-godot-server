from django.db.models import Count, F, Q
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.matches.api.serializers.faction_record import FactionRecordSerializer
from apps.matches.api.serializers.rating import RatingSerializer
from apps.matches.api.serializers.week_count import WeekCountSerializer
from apps.matches.match_statistics import matches_a_week
from apps.matches.models import Match, MatchPlayer


class PlayerSerializer(serializers.Serializer):
    """What anybody may know about a player: their name and how they played. Nothing else of the account."""

    id = serializers.UUIDField(read_only=True, help_text="The player's id.")
    username = serializers.CharField(read_only=True, help_text="The player's name.")
    ratings = RatingSerializer(many=True, read_only=True)
    factions = serializers.SerializerMethodField(help_text="Their record with each faction, the most played first.")
    weeks = serializers.SerializerMethodField(help_text="How many matches they played in each of the last weeks.")

    @extend_schema_field(FactionRecordSerializer(many=True))
    def get_factions(self, player):
        rows = (
            MatchPlayer.objects.filter(
                user=player, match__status=Match.Status.CONFIRMED, match__winning_team__isnull=False
            )
            .values("faction")
            .annotate(played=Count("id"), won=Count("id", filter=Q(match__winning_team=F("team"))))
            .order_by("-played", "faction")
        )
        return FactionRecordSerializer(rows, many=True).data

    @extend_schema_field(WeekCountSerializer(many=True))
    def get_weeks(self, player):
        played = Match.objects.exclude(status=Match.Status.WAITING).filter(players__user=player)
        return WeekCountSerializer(matches_a_week(played), many=True).data
