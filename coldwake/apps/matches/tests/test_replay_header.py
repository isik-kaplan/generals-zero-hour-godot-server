import pytest

from apps.matches.replay_header import (
    MAX_HEADER,
    MAX_KINDS,
    MAX_KINDS_SIZE,
    MAX_OPTIONS,
    MAX_STEPS,
    MAX_TEXT,
    BadHeader,
    safe_start,
)
from apps.matches.tests.conftest import END_BLOCK, OPTIONS, block, number, replay_header, replay_of_ours


def safe(data, max_unpacked=100_000):
    try:
        safe_start(data, max_unpacked=max_unpacked)
    except BadHeader:
        return False
    return True


def human(name=b"Ann", address=b"1", port=b"0"):
    return b"H" + name + b"," + address + b"," + port + b",TT,-1,2,-1,-1,1"


def long(position, length):
    return ["a" * length if each == position else "xx" for each in range(3)]


def options(length=0, *, map_name=b"03maps/made up", slots=b"CH,-1,2,-1,-1:X:"):
    whole = b"M=" + map_name + b";S=" + slots + b";X="
    return whole + b"a" * (length - len(whole))


class TestTheOriginalFormat:
    @pytest.mark.parametrize("signature", [b"GENREP", b"GX60Z4"])
    def test_what_the_game_writes_passes_with_and_without_orders(self, signature):
        assert safe(replay_header(signature=signature))
        assert safe(replay_header(signature=signature) + b"orders")

    def test_one_with_four_bytes_a_character_is_read_as_the_game_does(self):
        assert safe(replay_header(code="utf-32-le"))
        # Read two bytes a character, its long text would end at the first zero half.
        assert not safe(replay_header(code="utf-32-le", texts=["name", "a" * 1100, "x"]))

    def test_an_empty_name_is_no_sign_of_four_bytes(self):
        assert safe(replay_header(texts=["", "1.0", "today"]))

    @pytest.mark.parametrize("position", range(3))
    def test_no_text_is_longer_than_allowed(self, position):
        assert safe(replay_header(texts=long(position, MAX_TEXT)))
        assert not safe(replay_header(texts=long(position, MAX_TEXT + 1)))

    def test_nor_are_the_options(self):
        assert safe(replay_header(options=options(MAX_OPTIONS)))
        assert not safe(replay_header(options=options(MAX_OPTIONS + 1)))

    def test_a_file_that_ends_anywhere_in_its_header_fails(self):
        whole = replay_header()
        assert not any(safe(whole[:end]) for end in range(len(whole)))

    @pytest.mark.parametrize("seat", [b"-1", b"0", b"7"])
    def test_its_own_seat_is_one_of_eight_or_none(self, seat):
        assert safe(replay_header(seat=seat))

    @pytest.mark.parametrize("seat", [b"8", b"-2", b"", b"x", b"07", b"0" * 1100])
    def test_and_nothing_else(self, seat):
        assert not safe(replay_header(seat=seat))

    @pytest.mark.parametrize(
        "name",
        [
            b"",
            b"03",
            b"maps/x",
            b"03/etc/passwd",
            b"03maps/../../x",
            b"03c:x",
            b"03maps\\x",
            b"03" + b"a" * 201,
            b"03ma\nps",
        ],
    )
    def test_a_map_is_named_by_a_short_path_inside_the_game(self, name):
        assert not safe(replay_header(options=options(map_name=name)))
        assert safe(replay_header(options=options(map_name=b"03" + b"a" * 200)))

    @pytest.mark.parametrize("slots", [b"", b"X:X:", b"CH,-1,2,-1,-1:" * 9])
    def test_one_to_eight_play(self, slots):
        assert not safe(replay_header(options=options(slots=slots)))
        assert safe(replay_header(options=options(slots=b"CH,-1,2,-1,-1:" * 8)))

    @pytest.mark.parametrize("said", [b"", b"M=03maps/x;", b"S=CH:;", OPTIONS + b"M=03maps/y;", OPTIONS + b"S=CH:;"])
    def test_the_map_and_the_slots_are_said_once(self, said):
        assert not safe(replay_header(options=said))


def test_it_says_how_long_the_match_went_and_ours_which_rules_it_needs():
    assert safe_start(replay_header(steps=36001), max_unpacked=1)[2:] == (36001, None)
    ours = replay_of_ours(block(1, replay_header(steps=2197)), END_BLOCK, rules=0x0201)
    assert safe_start(ours, max_unpacked=100_000) == (0, b"", 2197, 0x0201)


def test_no_match_goes_longer_than_a_day():
    assert safe(replay_header(steps=MAX_STEPS))
    assert not safe(replay_header(steps=MAX_STEPS + 1))


class TestAddresses:
    # As the game writes them: hex, and a port.
    slots = b":".join(
        [human(b"Ann", b"C0A80102", b"8088"), b"CH,-1,2,-1,-1", b"O", human(b"Ben", b"5BC7D41F", b"64999"), b""]
    )

    def test_each_seat_gets_its_number_instead_and_nothing_else_changes(self):
        orders = b"orders" + b"C0A80102"
        size, header, *_ = safe_start(replay_header(options=options(slots=self.slots)) + orders, max_unpacked=1)

        blank = b":".join([human(b"Ann", b"1"), b"CH,-1,2,-1,-1", b"O", human(b"Ben", b"4"), b""])
        assert size == len(replay_header(options=options(slots=self.slots)))
        assert header == replay_header(options=options(slots=blank))

    @pytest.mark.parametrize("address", [b"", b"C0A801021", b"1.2.3.4", b"G"])
    def test_a_seat_not_written_as_the_game_does_is_refused(self, address):
        """What cannot be read cannot be blanked."""
        assert not safe(replay_header(options=options(slots=human(address=address))))
        assert safe(replay_header(options=options(slots=human(address=b"C0A80102"))))

    @pytest.mark.parametrize("one", [human(address=b"C0A80102"), human(address=b"2"), human(port=b"8088")])
    def test_ours_never_holds_one(self, one):
        assert not safe(replay_of_ours(block(1, replay_header(options=options(slots=one))), END_BLOCK))
        assert safe(replay_of_ours(block(1, replay_header(options=options(slots=human()))), END_BLOCK))


class TestOurs:
    header = block(1, replay_header())

    def test_what_the_game_writes_passes(self):
        assert safe(replay_of_ours())
        # A later version may add blocks, and the game leaves those out.
        assert safe(replay_of_ours(block(99, b"new"), self.header, END_BLOCK))

    def test_its_inner_header_is_held_to_the_same_limits(self):
        long_one = replay_header(options=options(1100))
        assert not safe(replay_of_ours(block(1, long_one), END_BLOCK))

    def test_the_inner_header_is_whole_and_alone(self):
        """The game puts the orders right behind it, so a text left open would run on into them."""
        for inner in (replay_header()[:-1], replay_header() + b"x", b""):
            assert not safe(replay_of_ours(block(1, inner), END_BLOCK))

    @pytest.mark.parametrize("changed", [{"rate": 0}, {"rate": 31}, {"program": b"x" * 33}])
    def test_its_first_fields_are_the_games(self, changed):
        assert not safe(replay_of_ours(self.header, END_BLOCK, **changed))

    @pytest.mark.parametrize(
        "blocks",
        [
            [END_BLOCK],
            [header, END_BLOCK, b"x"],
            # The views are put before its last seven bytes, which must be the last block.
            [header, block(30, b"four")],
            [header, block(40, b"view"), END_BLOCK],
            [header],
            [header, header, END_BLOCK],
            [header, b"\x05\x01"],
            [header, b"\x05\x01\x7fshort"],
            [header, b"\x05" + b"\xff" * 9, END_BLOCK],
            [block(1, replay_header(), full=5), END_BLOCK],
            [block(1, replay_header() + bytes(MAX_HEADER)), END_BLOCK],
            [b"\x01" + number(4) + number(4) + b"\xff" * 4, END_BLOCK],
            [b"\x01" + number(4) + number(0), END_BLOCK],
        ],
    )
    def test_blocks_that_do_not_hold_together_fail(self, blocks):
        assert not safe(replay_of_ours(*blocks))

    def test_only_so_many_kinds_of_orders_are_named(self):
        """Each takes the game memory, and a list of the same one over and over packs to almost nothing."""

        def naming(kinds):
            return replay_of_ours(self.header, block(2, kinds), END_BLOCK)

        one = b"\x01\x02\0\0" + bytes([2]) + b"abcd"
        assert safe(naming(one * MAX_KINDS), max_unpacked=10**7)
        assert not safe(naming(one * MAX_KINDS + bytes(5)), max_unpacked=10**7)
        # One cut short, and few that are large.
        assert not safe(naming(one[:-1]))
        assert not safe(naming((bytes(4) + b"\xff" + bytes(510)) * (MAX_KINDS_SIZE // 515 + 1)), max_unpacked=10**7)

    def test_what_all_blocks_say_they_unpack_to_is_limited(self):
        said = len(replay_header()) + 4 + 1000
        whole = replay_of_ours(self.header, block(5, b"", full=1000), END_BLOCK)

        assert safe(whole, max_unpacked=said)
        assert not safe(whole, max_unpacked=said - 1)
