from rest_framework import serializers


class SuperweaponSerializer(serializers.Serializer):
    """The first superweapon a player finished."""

    turn = serializers.IntegerField(min_value=0, max_value=30 * 60 * 60 * 24, help_text="When, in turns.")
    name = serializers.RegexField(r"^[A-Za-z0-9_]+\Z", max_length=64, help_text="Its name in the game's own data.")
