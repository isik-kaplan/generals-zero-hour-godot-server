from rest_framework import serializers


class BestPlayerSerializer(serializers.Serializer):
    """Somebody who won often on a map."""

    id = serializers.UUIDField(read_only=True, help_text="The player's id.")
    username = serializers.CharField(read_only=True, help_text="The player's name.")
    played = serializers.IntegerField(read_only=True, help_text="Their matches there that had a winner.")
    won = serializers.IntegerField(read_only=True, help_text="How many of them they won.")
