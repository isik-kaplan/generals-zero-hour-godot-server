"""A replay's header, checked before the file is offered to anybody: the game up to 0.3.1 writes past a buffer when one
of its texts is long, so a crafted file could reach into whoever opens it. Nothing after the header holds a text: the
orders are numbers of fixed sizes.

Both formats are little-endian. The original's: signature (6), start, end and length (4 each), 10 flags, name (text),
date (16), version and build time (texts), 3 numbers, game options and own seat (bytes up to a 0), 4 numbers. Ours of
version 2: signature, version, flags, rules (2), map (4), rate (2), length and name of the program, then blocks of
tag, unpacked size, packed size and raw deflate data; the first kind of block is the original's header, whole.

The options hold every player's internet address and port. Nobody else gets to see those: they are blanked as the game
itself does it since it writes our format."""

import re
import zlib
from typing import NamedTuple


ORIGINAL = (b"GENREP", b"GX60Z4")
OURS = b"CWREPLAY\x02"
# The game's buffers hold 1024. What it writes itself stays far below: the options are the longest by much.
MAX_TEXT = 255
MAX_OPTIONS = 900
# Far more than a header within those limits.
MAX_HEADER = 8 * 1024
HEADER, KINDS, END = 1, 2, 30
# Ours puts the players' views before the last block, which is always these and four bytes more. An upload holds none:
# whose view it is, the file would say itself.
VIEWS = 40
END_BLOCK, END_SIZE = bytes([END, 4, 4]), 7
# The same number as in the game: a small file naming millions of kinds of orders takes a gigabyte to open.
MAX_KINDS = 16384
MAX_KINDS_SIZE = 1024 * 1024
MAX_PROGRAM = 32
SLOTS = 8
# A day, at sixty steps a second.
MAX_STEPS = 24 * 60 * 60 * 60
# A map is named by its path below the game's own folders, two hex digits before it.
# Somebody's seat: name, address in hex, port, two marks, then color, army, place, team and one number more.
PLAYER = re.compile(rb"(H[^,:;=]*),([0-9A-Fa-f]{1,8}),([0-9]{1,5})(,[TF]{2}(?:,-?[0-9]{1,10}){5})")
MAP = re.compile(rb"[0-9a-fA-F]{2}[^/\\:][^\\:]{0,199}")


class BadHeader(Exception):
    pass


class Start(NamedTuple):
    """How many of a replay's first bytes to replace and by which, so that nobody's address is left; how many steps it
    says the match went; and the number of the game rules it needs, which the original's format doesn't say."""

    size: int
    replacement: bytes
    steps: int
    rules: int | None


class Reader:
    """Takes a file apart from its start, and never past its end."""

    def __init__(self, data):
        self.data, self.at = data, 0

    def take(self, size):
        if size > len(self.data) - self.at:
            raise BadHeader
        self.at += size
        return self.data[self.at - size : self.at]

    def text(self, limit, width=1):
        """The characters up to a zero one, which there must be after at most `limit`."""
        found = []
        while any(character := self.take(width)):
            found.append(character)
            if len(found) > limit:
                raise BadHeader
        return b"".join(found)

    def number(self):
        """Seven bits a byte, the lowest first, the high bit set while more follow."""
        value = 0
        for shift in range(0, 35, 7):
            byte = self.take(1)[0]
            value |= (byte & 127) << shift
            if byte < 128:
                return value
        raise BadHeader


def safe_start(data, *, max_unpacked):
    """`data` is the start of a replay: all of its header, and all of the file for ours. Raises BadHeader for all but a
    safe replay."""
    if not data.startswith(OURS):
        return Start(*_blanked(data), _steps(data), None)
    header = _original_header(data, max_unpacked)
    # The game never wrote an address into this format, and a checksum over the whole match says so if it is changed.
    if _blanked(header) != (len(header), header):
        raise BadHeader
    rules = int.from_bytes(data[len(OURS) + 1 :][:2], "little")
    return Start(0, b"", _steps(header), rules)


def _steps(header):
    steps = int.from_bytes(header[14:18], "little")
    if steps > MAX_STEPS:
        raise BadHeader
    return steps


def _blanked(data):
    """How long the original's header is, and the same with no addresses."""
    reader = Reader(data)
    if reader.take(6) not in ORIGINAL:
        raise BadHeader
    reader.take(22)
    # Early recordings on a Mac hold characters of 4 bytes. The game tells them by the first one, so this must too.
    width = 4 if not any(data[reader.at + 2 : reader.at + 4]) else 2
    reader.text(MAX_TEXT, width)
    reader.take(16)
    reader.text(MAX_TEXT, width)
    reader.text(MAX_TEXT, width)
    reader.take(12)
    before = reader.at
    options = _blank_options(reader.text(MAX_OPTIONS))
    after = reader.at - 1
    if reader.text(2) not in {b"-1", *(b"%d" % seat for seat in range(SLOTS))}:
        raise BadHeader
    reader.take(16)
    return reader.at, data[:before] + options + data[after : reader.at]


def _blank_options(options):
    """The map and who plays: "M=03maps/name;...;S=slot:slot:...;" with an X or O for a slot nobody is in. The game
    finds whose replay it is by the address, so each seat gets one of its own: its number, from 1."""
    if any(byte < 32 for byte in options):
        raise BadHeader
    fields = [field.partition(b"=")[::2] for field in options.split(b";")]
    maps, slots = ([value for name, value in fields if name == key] for key in (b"M", b"S"))
    if len(maps) != 1 or not MAP.fullmatch(maps[0]) or b".." in maps[0].split(b"/"):
        raise BadHeader
    seats = slots[0].rstrip(b":").split(b":") if len(slots) == 1 else []
    if len(seats) > SLOTS or not any(seat[:1] in (b"H", b"C") for seat in seats):
        raise BadHeader
    blanked = [_blank_seat(seat, number) for number, seat in enumerate(seats, start=1)]
    return options.replace(b"S=" + b":".join(seats), b"S=" + b":".join(blanked))


def _blank_seat(seat, number):
    if not seat.startswith(b"H"):
        return seat
    player = PLAYER.fullmatch(seat)
    if player is None:
        raise BadHeader
    return b"%s,%X,0%s" % (player[1], number, player[4])


def _original_header(data, max_unpacked):
    reader = Reader(data)
    reader.take(len(OURS) + 7)
    rate = int.from_bytes(reader.take(2), "little")
    program = reader.take(1)[0]
    if rate not in (30, 60) or program > MAX_PROGRAM:
        raise BadHeader
    reader.take(program)
    header, seen, unpacked = None, set(), 0
    while END not in seen:
        tag, full, packed = reader.take(1)[0], reader.number(), reader.number()
        block = reader.take(packed)
        unpacked += full
        if tag in seen or tag == VIEWS or unpacked > max_unpacked:
            raise BadHeader
        seen.add(tag)
        if tag == HEADER:
            header = _inflate(block, full, MAX_HEADER)
        if tag == KINDS:
            _count_kinds(_inflate(block, full, MAX_KINDS_SIZE))
    if header is None or reader.at != len(data) or data[-END_SIZE:][: len(END_BLOCK)] != END_BLOCK:
        raise BadHeader
    return header


def _count_kinds(kinds):
    """Each is an order's number (4), how many sorts of values follow it (1), and two bytes for each of those."""
    reader, count = Reader(kinds), 0
    while reader.at < len(kinds):
        reader.take(4)
        reader.take(2 * reader.take(1)[0])
        count += 1
    if count > MAX_KINDS:
        raise BadHeader


def _inflate(block, full, limit):
    if full > limit:
        raise BadHeader
    stream = zlib.decompressobj(-zlib.MAX_WBITS)
    try:
        content = stream.decompress(block, limit)
    except zlib.error:
        raise BadHeader from None
    if len(content) != full or not stream.eof or stream.unused_data:
        raise BadHeader
    return content
