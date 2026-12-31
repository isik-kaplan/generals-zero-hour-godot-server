"""What an upload must be to be kept: a replay, or a player's view of one, packed with gzip. The file is anybody's: it
is unpacked a piece at a time, and never more of it held than is needed to check a replay's header."""

import zlib
from typing import NamedTuple

from django.core.files.base import ContentFile
from django.utils.translation import gettext_lazy as _
from rest_framework.exceptions import ValidationError

from apps.matches.replay_header import BadHeader, safe_start


VIEW = b"CWVIEW\x01"
RATES = (30, 60)
# A long match with eight players stays far below both.
MAX_SIZE = 4 * 1024 * 1024
MAX_UNPACKED = 32 * 1024 * 1024
PIECE = 64 * 1024
# zlib's word for a gzip stream, its checksum included.
GZIP = 31


class CleanReplay(NamedTuple):
    file: ContentFile
    steps: int
    rules: int | None


def clean_replay(upload):
    """The replay as it is kept: checked, no player's address in it, and packed anew, which drops the file name and the
    remarks a gzip file can carry."""
    # Ours of version 2 are packed inside, so one of them is held whole; a longer one is cut, and fails.
    start = _start_of(upload, MAX_SIZE)
    try:
        size, header, steps, rules = safe_start(start, max_unpacked=MAX_UNPACKED)
    except BadHeader:
        raise _not_a_replay() from None
    packer = zlib.compressobj(wbits=GZIP)
    kept = [packer.compress(header)]
    for piece in _unpacked(upload):
        kept.append(packer.compress(piece[size:]))
        size = max(size - len(piece), 0)
    return CleanReplay(ContentFile(b"".join([*kept, packer.flush()])), steps, rules)


def check_view(upload, seat):
    """It says itself whose it is, behind how many moments a second it holds. The game shows it under that name."""
    start = _start_of(upload, len(VIEW) + 2)
    if not start.startswith(VIEW) or start[-1] != seat or start[-2] not in RATES:
        raise _not_a_replay()
    upload.seek(0)


def _not_a_replay():
    return ValidationError(_("This is not such a file, packed with gzip."), code="not_a_replay")


def _too_large():
    return ValidationError(_("The file is too large."), code="too_large")


def _start_of(upload, held):
    """The first `held` bytes, once all of the file has proved sound."""
    if upload.size > MAX_SIZE:
        raise _too_large()
    start = bytearray()
    for piece in _unpacked(upload):
        start += piece[: held - len(start)]
    return bytes(start)


def _unpacked(upload):
    """The content of one whole gzip stream with nothing after it, a piece at a time."""
    upload.seek(0)
    stream = zlib.decompressobj(GZIP)
    unpacked = 0
    while not stream.eof:
        packed = stream.unconsumed_tail or upload.read(PIECE)
        if not packed:
            raise _not_a_replay()
        try:
            piece = stream.decompress(packed, PIECE)
        except zlib.error:
            raise _not_a_replay() from None
        unpacked += len(piece)
        if unpacked > MAX_UNPACKED:
            raise _too_large()
        yield piece
    if stream.unused_data or upload.read(1):
        raise _not_a_replay()
