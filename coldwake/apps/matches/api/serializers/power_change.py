from rest_framework import serializers


class PowerChangeSerializer(serializers.Serializer):
    """A GLA player got a power plant, which only another side can build, or lost the last one."""

    turn = serializers.IntegerField(min_value=0, max_value=30 * 60 * 60 * 24, help_text="When, in turns.")
    on = serializers.BooleanField(help_text="Whether they had one from then on.")
