from rest_framework import serializers


class PasswordLinkSerializer(serializers.Serializer):
    """Where somebody sets a new password."""

    url = serializers.CharField(
        read_only=True,
        help_text="The page that sets their new password. It works once, until it expires or they sign in. Whoever has "
        "it gets into the account.",
    )
