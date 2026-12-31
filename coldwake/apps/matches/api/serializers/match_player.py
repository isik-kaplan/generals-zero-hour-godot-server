from rest_framework import serializers

from apps.common.api.serializers import BaseModelSerializer
from apps.matches.models import MatchPlayer


class MatchPlayerSerializer(BaseModelSerializer):
    """One seat of a match."""

    username = serializers.CharField(
        source="user.username",
        read_only=True,
        allow_null=True,
        default=None,
        help_text="A signed-in player's name; null for a guest, the computer or a deleted account.",
    )

    class Meta:
        model = MatchPlayer
        fields = [
            "id",
            "seat",
            "team",
            "faction",
            "user",
            "username",
            "name",
            "computer",
            "rating_before",
            "rating_after",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields
