from rest_framework import serializers


class FormatCountSerializer(serializers.Serializer):
    """How many matches there were of one format."""

    format = serializers.CharField(read_only=True, help_text="The format, such as 1v1 or ffa4.")
    matches = serializers.IntegerField(read_only=True, help_text="How many matches.")
