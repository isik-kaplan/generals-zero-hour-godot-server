from rest_framework import serializers

from apps.matches.api.serializers.power import PowerSerializer
from apps.matches.api.serializers.promotion import PromotionSerializer


class SeatStatisticsSerializer(serializers.Serializer):
    """What one seat did in a match, as a player's game counted it. A claim: nothing is rated by it."""

    seat = serializers.IntegerField(min_value=0, max_value=7, help_text="The place in the lobby.")
    promotions = PromotionSerializer(many=True, max_length=20, help_text="Their general's promotions, in order.")
    powers = PowerSerializer(many=True, max_length=64, default=list, help_text="The generals' powers they bought.")
    builders_killed = serializers.IntegerField(
        min_value=0, max_value=10_000, help_text="Dozers and workers they destroyed."
    )
    income = serializers.ListField(
        child=serializers.IntegerField(min_value=0, max_value=100_000_000),
        max_length=60 * 24,
        help_text="What they earned in each minute.",
    )
