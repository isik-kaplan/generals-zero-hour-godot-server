from rest_framework import serializers


class SpreadCountSerializer(serializers.Serializer):
    """How many matches lasted from so many minutes on, up to the next."""

    minutes = serializers.IntegerField(read_only=True)
    matches = serializers.IntegerField(read_only=True)
