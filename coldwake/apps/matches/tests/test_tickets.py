import base64
import struct
import time

import pytest
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from django.core.exceptions import ImproperlyConfigured
from django.core.management import CommandError, call_command

from apps.matches.tickets import ticket_key


SEED = bytes(range(32))
CONNECTION = "00ff10203040506a"


@pytest.fixture(autouse=True)
def key(settings):
    settings.MATCH_TICKET_KEY = ticket_key(base64.b64encode(SEED).decode())
    return settings.MATCH_TICKET_KEY


@pytest.mark.django_db
def test_a_ticket_as_the_match_server_reads_it(ann, key):
    """Byte by byte, without the code that wrote it: the C++ server follows the same layout."""
    response = ann.post("matches:match-tickets-list", {"connection": CONNECTION})
    ticket = base64.b64decode(response.json()["ticket"])
    body, signature = ticket[:-64], ticket[-64:]

    version, expires, player, length = struct.unpack(">BQ16sB", body[:26])
    assert (response.status_code, version, player, length, body[26:]) == (201, 2, ann.user.pk.bytes, 3, b"ann")
    assert 290 <= expires - time.time() <= 300
    assert (response.json()["player"], response.json()["name"]) == (str(ann.user.pk), "ann")
    context, connection = b"coldwake match ticket\0", bytes.fromhex(CONNECTION)
    key.public_key().verify(signature, context + body + connection)
    # Another name, somebody else's connection, and the same bytes signed for another purpose.
    for forged in (context + body[:-1] + b"m" + connection, context + body + bytes(8), body + connection):
        with pytest.raises(InvalidSignature):
            key.public_key().verify(signature, forged)


@pytest.mark.django_db
@pytest.mark.parametrize("name", ["b", "Ann Smith", "\u0430nn", "x" * 21, "ann\n", None])
def test_a_name_the_game_cannot_carry_gets_no_ticket(ann, name):
    type(ann.user).objects.filter(pk=ann.user.pk).update(username=name)

    assert ann.post("matches:match-tickets-list", {"connection": CONNECTION}).status_code == 400


@pytest.mark.django_db
def test_without_a_key_no_ticket_is_issued(ann, settings):
    settings.MATCH_TICKET_KEY = None
    response = ann.post("matches:match-tickets-list", {"connection": CONNECTION})

    assert (response.status_code, response.json()["code"]) == (403, "switched_off")


@pytest.mark.django_db
@pytest.mark.parametrize("connection", ["", "00ff", CONNECTION + "00", CONNECTION.upper(), "0x" + CONNECTION[2:], None])
def test_a_ticket_is_for_a_connection_or_not_given(ann, connection):
    assert ann.post("matches:match-tickets-list", {"connection": connection}).status_code == 400
    assert ann.post("matches:match-tickets-list").status_code == 400


class TestTheKey:
    def test_none_is_allowed(self):
        assert ticket_key("") is None

    @pytest.mark.parametrize("value", ["short", "not base64!", base64.b64encode(SEED[1:]).decode()])
    def test_a_wrong_one_fails_startup(self, value):
        with pytest.raises(ImproperlyConfigured, match="openssl rand -base64 32"):
            ticket_key(value)

    def test_the_match_server_is_given_its_public_half(self, capsys):
        call_command("match_ticket_public_key")

        expected = Ed25519PrivateKey.from_private_bytes(SEED).public_key().public_bytes_raw().hex()
        assert capsys.readouterr().out.strip() == expected

    def test_without_one_there_is_nothing_to_print(self, settings):
        settings.MATCH_TICKET_KEY = None
        with pytest.raises(CommandError):
            call_command("match_ticket_public_key")
