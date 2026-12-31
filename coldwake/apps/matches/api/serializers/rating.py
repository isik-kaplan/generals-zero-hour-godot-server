from rest_framework import serializers

from apps.common.api.serializers import BaseModelSerializer
from apps.matches.models import Rating


class RatingSerializer(BaseModelSerializer):
    """A player's rating in one kind of match."""

    username = serializers.CharField(source="user.username", read_only=True, help_text="The player's name.")

    class Meta:
        model = Rating
        fields = ["id", "user", "username", "kind", "season", "points", "wins", "losses", "created_at", "updated_at"]
        read_only_fields = fields
