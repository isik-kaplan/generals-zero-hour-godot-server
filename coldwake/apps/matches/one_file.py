"""A match's one download: the replay with every player's view in it, as the game reads it. Each view stands in a block
of its own before the last one: tag 40, its size twice, the player's seat, and the view as their game sent it. They are
put together only when asked for, so a view that is deleted is in no file any more."""

import zlib

from django.http import HttpResponse

from apps.matches.replay_files import GZIP
from apps.matches.replay_header import END_SIZE, VIEWS


MAX_VIEWS = 8


def with_views(replay):
    """The bytes of one of our replays. What was uploaded is at most 32 MiB unpacked, and so are eight views together:
    the 64 MiB the game opens at most hold any of them."""
    seats = dict(replay.match.players.exclude(user=None).values_list("user", "seat"))
    # A view of somebody who has no seat any more is nobody's to choose.
    views = sorted((seats[view.user_id], view) for view in replay.views.all() if view.user_id in seats)
    with replay.file.open() as file:
        content = zlib.decompress(file.read(), GZIP)
    blocks = []
    for seat, view in views[:MAX_VIEWS]:
        with view.file.open() as file:
            sent = bytes([seat]) + file.read()
        blocks.append(bytes([VIEWS]) + _number(len(sent)) * 2 + sent)
    return b"".join([content[:-END_SIZE], *blocks, content[-END_SIZE:]])


def send_with_views(replay):
    response = HttpResponse(with_views(replay), content_type="application/octet-stream")
    response["Content-Disposition"] = f'attachment; filename="coldwake-{replay.pk}.rep"'
    return response


def _number(value):
    """Seven bits a byte, the lowest first, the high bit set while more follow."""
    low = []
    while value > 127:
        low.append(value & 127 | 128)
        value >>= 7
    return bytes([*low, value])
