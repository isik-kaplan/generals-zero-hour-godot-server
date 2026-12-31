import gzip
import io
import json
from uuid import uuid4

import pytest
from django.core.files.base import ContentFile
from django.core.management import CommandError, call_command

from apps.common.links import api_path
from apps.matches.models import Match, MatchCourse, Replay
from apps.matches.tests.conftest import replay_of_ours
from apps.matches.tests.test_match_filters import kept, people  # noqa: F401


VALUES = ("army", "money", "earned", "units", "buildings", "destroyed", "lost", "experience")


def seat(number, values=(1, 2, 3), **changed):
    return {
        "seat": number,
        "faction": "AmericaAirForceGeneral",
        "color": "#ff0000",
        "defeated": None,
        "promotions": [{"turn": 900, "rank": 2}],
        "powers": [],
        "superweapons": [{"turn": 1200, "name": "Demo_GLAScudStorm"}],
        "power": [{"turn": 1500, "on": True}, {"turn": 2100, "on": False}],
        "kills": [{"turn": 600, "seat": 1, "left": 0}],
        "builders_killed": 1,
        **{name: list(values) for name in VALUES},
        **changed,
    }


@pytest.fixture
def replay(db, kept, people):  # noqa: F811
    ann, ben, _ = people
    match = kept([ann], [ben])
    packed = gzip.compress(replay_of_ours())
    return Replay.objects.create(
        match=match, uploader=ann, file=ContentFile(packed, name=uuid4().hex), size=len(packed), steps=9000, rules=11
    )


def keep(replay, monkeypatch, **course):
    said = json.dumps({"every": 10, "turns": 9000, "seats": [seat(0), seat(1)], **course})
    monkeypatch.setattr("sys.stdin", io.StringIO(said))
    call_command("match_course", "keep", str(replay.pk), stdout=io.StringIO())


def missing(*rules):
    out = io.StringIO()
    call_command("match_course", "missing", *map(str, rules), stdout=out)
    return out.getvalue().split()


def course(client, match):
    return client.get(api_path("matches:matches-course", match.pk))


def test_what_the_game_said_of_a_replay_is_there_for_anybody(client, replay, monkeypatch):
    assert course(client, replay.match).status_code == 404
    keep(replay, monkeypatch, seats=[seat(0), seat(1, defeated=8000), seat(5)])

    told = course(client, replay.match).json()

    # Nobody sat in seat 5.
    assert [each["seat"] for each in told["seats"]] == [0, 1]
    assert told == {"every": 10, "seats": [seat(0), seat(1, defeated=8000)]}


def test_a_match_that_waits_shows_no_course(client, replay, monkeypatch):
    keep(replay, monkeypatch)
    Match.objects.filter(pk=replay.match_id).update(status=Match.Status.WAITING)

    assert course(client, replay.match).status_code == 404


def test_a_longer_replay_makes_the_course_out_of_date(client, replay, monkeypatch):
    assert missing(11, 12) == [str(replay.pk)]
    assert missing(12) == []
    keep(replay, monkeypatch)
    assert missing(11) == []

    Replay.objects.filter(pk=replay.pk).update(steps=12000)

    assert course(client, replay.match).status_code == 404
    assert missing(11) == [str(replay.pk)]
    replay.refresh_from_db()
    keep(replay, monkeypatch)
    assert course(client, replay.match).status_code == 200
    assert MatchCourse.objects.count() == 1


@pytest.mark.parametrize(
    "wrong",
    [
        {"seats": [seat(0, army=[1, 2])]},
        {"seats": [seat(0, money=[1, 2, -3])]},
        {"seats": [seat(0, color="red;}")]},
        {"seats": [seat(0, kills=[{"turn": 600, "seat": 9, "left": 0}])]},
        {"seats": [seat(0, values=[1] * 8641)]},
        {"seats": []},
        {"every": 0},
    ],
)
def test_what_is_no_course_is_not_kept(replay, monkeypatch, wrong):
    with pytest.raises(CommandError):
        keep(replay, monkeypatch, **wrong)

    assert not MatchCourse.objects.exists()


def test_the_replay_comes_out_as_the_game_reads_it(replay, monkeypatch, capsysbinary):
    call_command("match_course", "replay", str(replay.pk))
    assert capsysbinary.readouterr().out == replay_of_ours()

    # The original game's format says no rules, and no game here could play it the same.
    Replay.objects.filter(pk=replay.pk).update(rules=None)
    with pytest.raises(CommandError):
        call_command("match_course", "replay", str(replay.pk))
