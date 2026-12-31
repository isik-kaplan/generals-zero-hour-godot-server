from rest_framework import serializers

from apps.matches.api.course_values import course_values
from apps.matches.api.serializers.builder_kill import BuilderKillSerializer
from apps.matches.api.serializers.power import PowerSerializer
from apps.matches.api.serializers.power_change import PowerChangeSerializer
from apps.matches.api.serializers.promotion import PromotionSerializer
from apps.matches.api.serializers.superweapon import SuperweaponSerializer


class CourseSeatSerializer(serializers.Serializer):
    """What one seat had, all along a match. Each list has one value for every so many seconds, the first after them."""

    seat = serializers.IntegerField(min_value=0, max_value=7, help_text="The place in the lobby.")
    faction = serializers.RegexField(
        r"^[A-Za-z0-9_]*\Z", max_length=40, allow_blank=True, help_text="What they played, chance's choice too."
    )
    color = serializers.RegexField(r"^#[0-9a-f]{6}\Z", help_text="Their colour in the match.")
    defeated = serializers.IntegerField(
        min_value=0, max_value=30 * 60 * 60 * 24, allow_null=True, help_text="The turn they were beaten at, or null."
    )
    promotions = PromotionSerializer(many=True, max_length=20, help_text="Their general's promotions, in order.")
    powers = PowerSerializer(many=True, max_length=64, help_text="The generals' powers they bought.")
    superweapons = SuperweaponSerializer(many=True, max_length=1, help_text="Their first superweapon, if any.")
    power = PowerChangeSerializer(many=True, max_length=100, help_text="When a GLA player had power, in order.")
    kills = BuilderKillSerializer(many=True, max_length=1000, help_text="The builders they destroyed, in order.")
    builders_killed = serializers.IntegerField(min_value=0, max_value=10_000, help_text="Builders they destroyed.")
    army = course_values("What their fighting units cost, together.")
    money = course_values("The money they had.")
    earned = course_values("What they earned since the value before.")
    units = course_values("Units they had, builders and gatherers too.")
    buildings = course_values("Finished buildings they had.")
    destroyed = course_values("Units and buildings they had destroyed so far.")
    lost = course_values("Units and buildings they had lost so far.")
    experience = course_values("Their general's experience.")

    def validate(self, seat):
        lengths = {len(values) for name, values in seat.items() if name in VALUES}
        if len(lengths) > 1:
            raise serializers.ValidationError("The lists are of different lengths.", code="uneven")
        return seat


VALUES = ("army", "money", "earned", "units", "buildings", "destroyed", "lost", "experience")
