from rest_framework import serializers

from apps.matches.match_filters import Length


class LengthCountSerializer(serializers.Serializer):
    """How many matches there were of one length."""

    length = serializers.ChoiceField(
        choices=Length.choices, read_only=True, help_text="The span of lengths, as the list of matches is narrowed by."
    )
    matches = serializers.IntegerField(read_only=True, help_text="How many matches.")
