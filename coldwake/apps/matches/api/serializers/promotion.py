from rest_framework import serializers


class PromotionSerializer(serializers.Serializer):
    """One promotion of a player's general."""

    turn = serializers.IntegerField(min_value=0, max_value=30 * 60 * 60 * 24, help_text="When, in turns.")
    rank = serializers.IntegerField(min_value=1, max_value=10, help_text="The rank reached.")
