from rest_framework import serializers


class DayCountSerializer(serializers.Serializer):
    """How many matches there were of one day."""

    day = serializers.DateField(read_only=True, help_text="The day, in UTC.")
    matches = serializers.IntegerField(read_only=True, help_text="How many matches.")
