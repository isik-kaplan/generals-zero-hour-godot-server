from rest_framework import serializers

from apps.matches.api.serializers.side_record import SideRecordSerializer


class WeekRecordSerializer(serializers.Serializer):
    """How the sides did in one week."""

    week = serializers.DateField(read_only=True, help_text="Its Monday, in UTC.")
    sides = SideRecordSerializer(many=True, read_only=True)
