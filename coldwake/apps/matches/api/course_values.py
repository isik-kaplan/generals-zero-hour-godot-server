from rest_framework import serializers


# A day, a value every ten seconds.
MOST = 6 * 60 * 24


def course_values(help_text):
    """One measure of a seat, all along a match."""
    amount = serializers.IntegerField(min_value=0, max_value=2_000_000_000)
    return serializers.ListField(child=amount, max_length=MOST, help_text=help_text)
