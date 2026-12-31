from rest_framework import serializers


class WeekCountSerializer(serializers.Serializer):
    """How many matches there were in one week."""

    week = serializers.DateField(read_only=True, help_text="Its Monday, in UTC.")
    matches = serializers.IntegerField(read_only=True, help_text="How many matches.")
