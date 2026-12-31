from rest_framework import serializers

from apps.matches.api.serializers.best_player import BestPlayerSerializer
from apps.matches.api.serializers.played_map import PlayedMapSerializer
from apps.matches.api.serializers.side_record import SideRecordSerializer
from apps.matches.api.serializers.spread_count import SpreadCountSerializer
from apps.matches.api.serializers.week_count import WeekCountSerializer


class MapSerializer(PlayedMapSerializer):
    """One map, as its matches tell it. Up to ten minutes old."""

    turns = serializers.FloatField(
        read_only=True, help_text="How long the middle one of its matches went, in turns of a thirtieth of a second."
    )
    most_players = serializers.IntegerField(read_only=True, help_text="The most seats a match on it had.")
    sides = SideRecordSerializer(many=True, read_only=True)
    weeks = WeekCountSerializer(many=True, read_only=True, help_text="The last weeks, the oldest first.")
    spread = SpreadCountSerializer(many=True, read_only=True, help_text="How long its matches went.")
    best = BestPlayerSerializer(many=True, read_only=True, help_text="Who won there most often.")
