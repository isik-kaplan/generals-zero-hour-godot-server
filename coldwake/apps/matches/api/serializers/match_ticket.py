from rest_framework import serializers


class MatchTicketSerializer(serializers.Serializer):
    """What the game shows the match server to be known by its player's name."""

    connection = serializers.RegexField(
        r"^[0-9a-f]{16}\Z",
        write_only=True,
        help_text="What the game made of its room secret, 16 hex digits: the ticket is good for that connection alone.",
    )
    ticket = serializers.CharField(read_only=True, help_text="The signed ticket, in base64.")
    expires_at = serializers.DateTimeField(read_only=True, help_text="When it stops letting anybody in.")
    player = serializers.UUIDField(read_only=True, help_text="The player's id, as match reports name them.")
    name = serializers.CharField(read_only=True, help_text="The name the match server will show.")
