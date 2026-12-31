from rest_framework import serializers

from apps.common.api.serializers import BaseModelSerializer
from apps.matches.api.serializers.replay_view import ReplayViewSerializer
from apps.matches.models import Replay


class ReplaySerializer(BaseModelSerializer):
    """The replay of a match, packed with gzip."""

    file = serializers.FileField(write_only=True, help_text="The replay as the game wrote it, packed with gzip.")

    views = ReplayViewSerializer(many=True, read_only=True)

    class Meta:
        model = Replay
        # The viewset says it with a status of its own.
        extra_kwargs = {"match": {"validators": []}}
        fields = ["id", "match", "uploader", "file", "size", "steps", "rules", "views", "created_at", "updated_at"]
        read_only_fields = ["uploader", "size", "steps", "rules"]
