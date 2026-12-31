from rest_framework import serializers

from apps.matches.api.serializers.course_seat import CourseSeatSerializer


class CourseSerializer(serializers.Serializer):
    """What everybody had, all along a match, as its replay played again shows it."""

    every = serializers.IntegerField(min_value=1, max_value=600, help_text="How many seconds lie between two values.")
    seats = CourseSeatSerializer(many=True, min_length=1, max_length=8)
