from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.matches.api.serializers.disputed_report import DisputedReportSerializer
from apps.matches.models import Match
from apps.matches.reporting import differences


class DisputedMatchSerializer(serializers.ModelSerializer):
    """A match whose reports tell different stories, with each of them."""

    differs = serializers.SerializerMethodField(help_text="In what the reports differ.")
    reports = DisputedReportSerializer(many=True, read_only=True)

    class Meta:
        model = Match
        fields = ["id", "map", "differs", "reports", "created_at"]
        read_only_fields = fields

    @extend_schema_field(
        serializers.ListField(
            child=serializers.ChoiceField(choices=["map", "rules", "winning_team", "quick", "players", "checksum"])
        )
    )
    def get_differs(self, match):
        return differences(match.reports.all())
