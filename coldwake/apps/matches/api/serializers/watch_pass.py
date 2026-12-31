from rest_framework import serializers

from apps.matches.models import Match


class WatchPassSerializer(serializers.Serializer):
    """What the browser player needs for one match: addresses that work for a few minutes."""

    match = serializers.PrimaryKeyRelatedField(
        # One still waiting is shown to nobody, so it is not there for this either.
        queryset=Match.objects.exclude(status=Match.Status.WAITING).exclude(replay=None),
        write_only=True,
        pk_field=serializers.UUIDField(),
        help_text="The match, which must have its replay.",
    )
    address = serializers.URLField(read_only=True, help_text="The game's files: a file's name goes behind it.")
    rules = serializers.IntegerField(
        read_only=True,
        allow_null=True,
        help_text="Which rules the replay needs: its player is under player/<rules>/. Null: there is none.",
    )
    replay = serializers.URLField(
        read_only=True, help_text="The replay as the game reads it, the players' views in it."
    )
    expires_at = serializers.DateTimeField(read_only=True, help_text="When the addresses stop working.")
