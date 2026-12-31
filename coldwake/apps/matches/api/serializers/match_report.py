from django.utils.translation import gettext_lazy as _
from rest_framework import serializers

from apps.matches.api.serializers.reported_player import ReportedPlayerSerializer
from apps.matches.api.serializers.seat_statistics import SeatStatisticsSerializer
from apps.matches.printable import validate_printable


class MatchReportSerializer(serializers.Serializer):
    """What a player's game says of a match that ended for it."""

    key = serializers.UUIDField(help_text="The number the hosting game gave the match, the same for everybody.")
    map = serializers.CharField(max_length=100, validators=[validate_printable], help_text="The map's name.")
    rules = serializers.CharField(
        max_length=200,
        allow_blank=True,
        default="",
        validators=[validate_printable],
        help_text="The match's rules in the game's words.",
    )
    # A day of turns: nothing real is longer.
    turns = serializers.IntegerField(
        min_value=1, max_value=30 * 60 * 60 * 24, help_text="How many turns this game ran, 30 a second."
    )
    checksum = serializers.IntegerField(
        min_value=0, max_value=0xFFFFFFFF, help_text="The game state's checksum at its last turn."
    )
    winning_team = serializers.IntegerField(
        min_value=0, max_value=7, allow_null=True, help_text="The team that won, or null for no winner."
    )
    decided_turn = serializers.IntegerField(
        min_value=0,
        max_value=30 * 60 * 60 * 24,
        allow_null=True,
        default=None,
        help_text="The turn the match was decided at for this game: its last enemy gone, or its own player leaving. "
        "Null if it saw no end.",
    )
    quick = serializers.BooleanField(
        default=False, help_text="Whether the game's quick match made this match. Only these can change a rating."
    )
    players = ReportedPlayerSerializer(many=True, min_length=2, max_length=8, help_text="Everybody who played.")

    statistics = SeatStatisticsSerializer(
        many=True, max_length=8, default=list, help_text="What each seat did. Shown as a claim: nothing depends on it."
    )

    def validate(self, attrs):
        players = attrs["players"]
        users = [player["user"] for player in players if player["user"]]
        if len({player["seat"] for player in players}) != len(players) or len(set(users)) != len(users):
            raise serializers.ValidationError({"players": [_("Every seat and every player once.")]})
        if self.context["request"].user not in users:
            raise serializers.ValidationError({"players": [_("You can only report a match you played.")]})
        counted = [seat["seat"] for seat in attrs["statistics"]]
        if len(set(counted)) != len(counted) or not set(counted) <= {player["seat"] for player in players}:
            raise serializers.ValidationError({"statistics": [_("One entry for a seat that played.")]})
        teams = {player["team"] for player in players}
        if len(teams) < 2:
            raise serializers.ValidationError({"players": [_("A match has at least two sides.")]})
        if attrs["winning_team"] is not None and attrs["winning_team"] not in teams:
            raise serializers.ValidationError({"winning_team": [_("Nobody played on this team.")]})
        return attrs
