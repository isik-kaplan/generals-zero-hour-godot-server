import struct
import zlib
from datetime import timedelta
from uuid import uuid4

import pytest
from django.utils import timezone
from oauth2_provider.models import get_access_token_model

from apps.common.links import api_path
from apps.matches.game_client import register_game_client
from apps.users.models.user import User


SCOPE = "matches:play:online"


class Game:
    """The game, signed in as `user` through its own registration."""

    def __init__(self, client, user, token):
        self.client, self.user, self.headers = client, user, {"Authorization": f"Bearer {token}"}

    def post(self, name, data=None, content_type="application/json"):
        return self.client.post(api_path(name), data, headers=self.headers, content_type=content_type)

    def report(self, **report):
        return self.post("matches:match-reports-list", report)


@pytest.fixture
def offered(settings):
    """A site that offers replays for download; without this it does not."""
    settings.MATCH_REPLAY_DOWNLOADS = True


@pytest.fixture
def owner(db):
    return User.objects.create_superuser(username="owner", email="owner@example.test")


@pytest.fixture
def game_client(owner, settings):
    settings.OAUTH_PROVIDER_MODE = "approval"
    return register_game_client(owner)


@pytest.fixture
def play(client, game_client):
    """Signs somebody in to the game."""

    def _play(username, scope=SCOPE):
        user = User.objects.create_user(username=username, email=f"{username}@example.test")
        token = get_access_token_model().objects.create(
            user=user,
            application=game_client,
            token=f"token-of-{username}",
            scope=scope,
            expires=timezone.now() + timedelta(hours=1),
        )
        return Game(client, user, token.token)

    return _play


@pytest.fixture
def ann(play):
    return play("ann")


@pytest.fixture
def ben(play):
    return play("ben")


def seat(number, player=None, **changed):
    who = {"user": str(player.user.pk)} if player else {"name": f"Guest {number}"}
    return {"seat": number, "team": number, "faction": "USA", **who, **changed}


def result(*players, winner=0, **changed):
    """What every game of one match reports, unless changed."""
    return {
        "key": str(uuid4()),
        "map": "Tournament Desert",
        "rules": "cash 10000",
        "turns": 9000,
        "checksum": 0xDEADBEEF,
        "winning_team": winner,
        "players": [seat(number, player) for number, player in enumerate(players)],
        **changed,
    }


def quick(*players, **changed):
    """The same of a quick match, the only kind that is rated."""
    said = {"quick": True, "decided_turn": 9000, "rules": "10000 money, superweapons", **changed}
    return result(*players, **said)


OPTIONS = (
    b"US=1;M=03maps/made up;MC=0;MS=0;SD=1;C=100;SR=0;SC=10000;O=N;"
    b"S=HAnn,1,0,TT,-1,2,-1,-1,1:HBen,2,0,TT,-1,3,-1,-1,1:X:X:X:X:X:X:;"
)


def replay_header(
    *, signature=b"GENREP", texts=("Made up", "1.0", "today"), options=OPTIONS, seat=b"0", code="utf-16-le", steps=9000
):
    """The start of a replay as the original game writes it."""
    name, version, built = ((text + "\0").encode(code) for text in texts)
    head = (
        signature
        + bytes(8)
        + struct.pack("<I", steps)
        + bytes(10)
        + name
        + struct.pack("<8H", 2026, 12, 3, 30, 4, 0, 0, 0)
        + version
        + built
    )
    return head + bytes(12) + options + b"\0" + seat + b"\0" + bytes(16)


def block(tag, content, *, full=None):
    packed = zlib.compress(content, wbits=-zlib.MAX_WBITS)
    return bytes([tag]) + number(len(content) if full is None else full) + number(len(packed)) + packed


def number(value):
    low = [value >> shift & 127 for shift in range(0, max(value.bit_length(), 1), 7)]
    return bytes([*(each | 128 for each in low[:-1]), low[-1]])


END_BLOCK = bytes([30, 4, 4]) + bytes(4)


def replay_of_ours(*blocks, rate=60, program=b"0.4.0", rules=11):
    """The same in the game's second format; the original's header alone unless told otherwise."""
    head = b"CWREPLAY\x02\0" + struct.pack("<HIHB", rules, 0, rate, len(program)) + program
    return head + b"".join(blocks or (block(1, replay_header()), block(5, b"orders"), END_BLOCK))
