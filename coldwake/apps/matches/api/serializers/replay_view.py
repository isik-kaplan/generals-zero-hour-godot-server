from rest_framework import serializers

from apps.common.api.serializers import BaseModelSerializer
from apps.matches.models import Match, ReplayView


class ReplayViewSerializer(BaseModelSerializer):
    """One player's camera, mouse and clicks, to watch the replay through their eyes."""

    match = serializers.PrimaryKeyRelatedField(
        queryset=Match.objects.all(),
        write_only=True,
        pk_field=serializers.UUIDField(),
        help_text="The match, whose replay must be there already.",
    )
    file = serializers.FileField(write_only=True, help_text="The view as the player's game wrote it, packed with gzip.")

    class Meta:
        model = ReplayView
        fields = ["id", "match", "user", "file", "size", "created_at", "updated_at"]
        read_only_fields = ["user", "size"]
