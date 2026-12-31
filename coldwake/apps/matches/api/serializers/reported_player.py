from django.contrib.auth import get_user_model
from django.utils.translation import gettext_lazy as _
from rest_framework import serializers

from apps.matches.printable import validate_printable


class ReportedPlayerSerializer(serializers.Serializer):
    """One seat of a reported match."""

    seat = serializers.IntegerField(min_value=0, max_value=7, help_text="The place in the lobby.")
    team = serializers.IntegerField(min_value=0, max_value=7, help_text="Players with the same number played together.")
    faction = serializers.CharField(max_length=40, validators=[validate_printable], help_text="What they played.")
    user = serializers.PrimaryKeyRelatedField(
        queryset=get_user_model().objects.filter(is_active=True),
        allow_null=True,
        default=None,
        pk_field=serializers.UUIDField(),
        help_text="The player's id from their ticket, or null for a guest or the computer.",
    )
    name = serializers.CharField(
        max_length=40,
        allow_blank=True,
        default="",
        validators=[validate_printable],
        help_text="What a guest or computer player was called; blank for a signed-in one.",
    )
    computer = serializers.BooleanField(default=False, help_text="Whether the computer played this seat.")

    def validate(self, attrs):
        if bool(attrs["user"]) == bool(attrs["name"]):
            raise serializers.ValidationError(_("Name a signed-in player by id alone, anybody else by name alone."))
        if attrs["user"] and attrs["computer"]:
            raise serializers.ValidationError(_("The computer has no account."))
        return attrs
