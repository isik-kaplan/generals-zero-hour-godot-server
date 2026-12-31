from rest_framework import serializers

from apps.matches.models import MatchReport


class DisputedReportSerializer(serializers.ModelSerializer):
    """What one player's game claimed."""

    username = serializers.CharField(source="reporter.username", read_only=True, help_text="Whose game sent it.")
    map = serializers.CharField(source="claim.map", read_only=True, help_text="The map it named.")
    rules = serializers.CharField(source="claim.rules", read_only=True, help_text="The rules it named.")
    winning_team = serializers.IntegerField(
        source="claim.winning_team", read_only=True, allow_null=True, help_text="The team it named as winner, or null."
    )

    class Meta:
        model = MatchReport
        fields = ["id", "reporter", "username", "map", "rules", "winning_team", "turns", "decided_turn", "checksum"]
        read_only_fields = fields
