from rest_framework import serializers


class BuilderKillSerializer(serializers.Serializer):
    """A builder of somebody else's a player destroyed."""

    turn = serializers.IntegerField(min_value=0, max_value=30 * 60 * 60 * 24, help_text="When, in turns.")
    seat = serializers.IntegerField(min_value=0, max_value=7, help_text="Whose it was.")
    left = serializers.IntegerField(min_value=0, max_value=10_000, help_text="How many builders that player had left.")
