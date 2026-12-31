from rest_framework import serializers


class FactionRecordSerializer(serializers.Serializer):
    """How a player did with one faction, over every confirmed match that had a winner."""

    faction = serializers.CharField(read_only=True, help_text="The faction, in the game's words.")
    played = serializers.IntegerField(read_only=True, help_text="Matches with it.")
    won = serializers.IntegerField(read_only=True, help_text="Matches won with it.")
