from drf_spectacular.utils import extend_schema_serializer
from rest_framework import serializers

from apps.matches.api.serializers.day_count import DayCountSerializer
from apps.matches.api.serializers.faction_record import FactionRecordSerializer
from apps.matches.api.serializers.format_count import FormatCountSerializer
from apps.matches.api.serializers.length_count import LengthCountSerializer
from apps.matches.api.serializers.side_record import SideRecordSerializer
from apps.matches.api.serializers.spread_count import SpreadCountSerializer
from apps.matches.api.serializers.week_record import WeekRecordSerializer


# One answer, though a viewset's `list` gives it, which would be described as many.
@extend_schema_serializer(many=False)
class MatchStatisticsSerializer(serializers.Serializer):
    """All finished matches together. Up to ten minutes old."""

    matches = serializers.IntegerField(read_only=True, help_text="How many there are.")
    with_computers = serializers.IntegerField(read_only=True, help_text="How many of them a computer played in.")
    days = DayCountSerializer(many=True, read_only=True, help_text="The last 90 days, each with its matches.")
    formats = FormatCountSerializer(many=True, read_only=True, help_text="The most played first.")
    lengths = LengthCountSerializer(many=True, read_only=True)
    spread = SpreadCountSerializer(
        many=True, read_only=True, help_text="The same in steps of five minutes; the last has all longer ones."
    )
    weeks = WeekRecordSerializer(many=True, read_only=True, help_text="The last 13 weeks, this one last.")
    sides = SideRecordSerializer(many=True, read_only=True)
    factions = FactionRecordSerializer(
        many=True, read_only=True, help_text="Those people played in matches with a winner, the most played first."
    )
