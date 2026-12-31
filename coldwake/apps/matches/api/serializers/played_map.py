from rest_framework import serializers


class PlayedMapSerializer(serializers.Serializer):
    """A map matches were played on."""

    key = serializers.CharField(read_only=True, help_text="Its name in small letters, which its address holds.")
    name = serializers.CharField(read_only=True, help_text="Its name, as a match has it.")
    matches = serializers.IntegerField(read_only=True, help_text="Matches on it.")
