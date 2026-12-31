from rest_framework import serializers

from apps.matches.models import Match


class ReportedMatchSerializer(serializers.Serializer):
    """Where a match stands after a report."""

    id = serializers.UUIDField(read_only=True, help_text="The match's id here, for its page and its replay.")
    status = serializers.ChoiceField(
        choices=Match.Status.choices, read_only=True, help_text="Whether the reports agree, once all are in."
    )
