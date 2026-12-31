from rest_framework import serializers


class PlayerNameSerializer(serializers.Serializer):
    """Somebody with a finished match, to pick them by name."""

    id = serializers.UUIDField(read_only=True, help_text="The player's id.")
    username = serializers.CharField(read_only=True, help_text="The player's name.")
