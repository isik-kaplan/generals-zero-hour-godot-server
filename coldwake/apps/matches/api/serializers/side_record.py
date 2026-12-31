from rest_framework import serializers

from apps.matches.sides import Side


class SideRecordSerializer(serializers.Serializer):
    """How people did with one side, over every confirmed match that had a winner. Computers don't count."""

    side = serializers.ChoiceField(choices=Side.choices, read_only=True, help_text="The side.")
    played = serializers.IntegerField(read_only=True, help_text="How often somebody played it.")
    won = serializers.IntegerField(read_only=True, help_text="How often they won.")
