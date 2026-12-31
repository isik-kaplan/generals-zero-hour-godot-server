"""A ticket tells the match server who somebody is. It is checked with the public key alone, so that server needs no
database and never asks this one. Layout, big-endian: version (1), expiry in Unix seconds (8), player id (16), length
of the name (1), name in ASCII, Ed25519 signature (64) over CONTEXT, everything before it, and the connection. The
connection is not in the ticket: the match server works it out itself, so whoever copies a ticket cannot use it."""

import base64
import binascii
import struct
import time

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from django.core.exceptions import ImproperlyConfigured


VERSION = 2
# So nothing else ever signed with this key can pass for a ticket.
CONTEXT = b"coldwake match ticket\0"
# Long enough to join a room; being in one needs no further ticket.
LIFETIME = 300


def ticket_key(value):
    """Fails startup on a key that isn't 32 bytes in base64; empty leaves tickets off."""
    if not value:
        return None
    try:
        return Ed25519PrivateKey.from_private_bytes(base64.b64decode(value, validate=True))
    except (binascii.Error, ValueError):
        raise ImproperlyConfigured(
            "MATCHES__TICKET_KEY must be 32 bytes in base64 - make one with: openssl rand -base64 32"
        ) from None


def issue_ticket(key, *, player_id, name, connection):
    """The ticket's bytes, and the Unix second it ends at. `connection` is 8 bytes the game made of its room secret."""
    expires = int(time.time()) + LIFETIME
    label = name.encode("ascii")
    body = struct.pack(">BQ16sB", VERSION, expires, player_id.bytes, len(label)) + label
    return body + key.sign(CONTEXT + body + connection), expires
