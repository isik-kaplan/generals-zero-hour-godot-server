from datetime import UTC, datetime
from uuid import uuid4

import pgtrigger
import pytest

from apps.common.links import api_path
from apps.matches.formats import format_of
from apps.matches.match_filters import TURNS_A_MINUTE
from apps.matches.models import Match, MatchPlayer
from apps.matches.sides import side_of
from apps.matches.tests.conftest import result, seat
from apps.users.models.user import User


pytestmark = pytest.mark.django_db


@pytest.fixture
def people():
    return [User.objects.create_user(username=name, email=f"{name}@example.test") for name in ("ann", "ben", "cem")]


@pytest.fixture
def kept(client):
    """Keeps a match; `teams` holds each team's players: an account, or the name of a guest or, with a star, a
    computer."""

    def _kept(*teams, map="desert", minutes=5, faction="GLA", winner=None, day=None, **fields):
        rows = [(team, who) for team, players in enumerate(teams) for who in players]
        match = Match.objects.create(
            key=uuid4(),
            participants=uuid4().hex,
            map=map,
            turns=minutes * TURNS_A_MINUTE,
            format=format_of(team for team, _ in rows),
            with_computers=any(isinstance(who, str) and who.startswith("*") for _, who in rows),
            winning_team=winner,
            **{"status": Match.Status.CONFIRMED, **fields},
        )
        MatchPlayer.objects.bulk_create(
            MatchPlayer(
                match=match,
                seat=number,
                team=team,
                faction=faction,
                computer=isinstance(who, str) and who.startswith("*"),
                **({"name": who} if isinstance(who, str) else {"user": who}),
            )
            for number, (team, who) in enumerate(rows)
        )
        if day:
            with pgtrigger.ignore():
                Match.objects.filter(pk=match.pk).update(created_at=datetime(*day, 12, tzinfo=UTC))
        return match

    return _kept


@pytest.fixture
def found(client):
    def _found(**query):
        answer = client.get(api_path("matches:matches-list"), query)
        assert answer.status_code == 200, answer.json()
        return {each["id"] for each in answer.json()["results"]}

    return _found


def ids(*matches):
    return {str(match.pk) for match in matches}


@pytest.mark.parametrize(
    ("teams", "said"),
    [
        ([0, 1], "1v1"),
        ([3, 3, 5], "1v2"),
        ([0, 0, 0, 1, 1, 1], "3v3"),
        ([0, 1, 1, 2, 2, 0], "2v2v2"),
        ([0, 1, 2, 3], "ffa4"),
        ([0, 1, 2, 2], "1v1v2"),
        ([0, 1, 2, 3, 4, 5, 6, 7], "ffa8"),
        ([4, 4], "2"),
    ],
)
def test_a_format_is_the_teams_sizes_the_smaller_first(teams, said):
    assert format_of(teams) == said


@pytest.mark.parametrize(
    ("faction", "side"),
    [
        ("AmericaAirForceGeneral", "usa"),
        ("USA", "usa"),
        ("ChinaTankGeneral", "china"),
        ("GLAToxinGeneral", "gla"),
        ("Observer", None),
    ],
)
def test_a_faction_fights_for_a_side(faction, side):
    assert side_of(faction) == side


def test_a_reported_match_knows_its_format_and_its_computers(ann, ben):
    said = result(ann, ben)
    plain = Match.objects.get(pk=ann.report(**said).json()["id"])
    said = result(ann, ben)
    said["players"].append(seat(2, computer=True, team=1))
    larger = Match.objects.get(pk=ann.report(**said).json()["id"])

    assert (plain.format, plain.with_computers) == ("1v1", False)
    assert (larger.format, larger.with_computers) == ("1v2", True)


def test_by_format_and_map_any_of_several(kept, found):
    duel, pair = kept(["a"], ["b"]), kept(["a", "b"], ["c", "d"], map="Lone Eagle")
    crowd = kept(["a"], ["b"], ["c"], map="lone eagle")

    assert found(formats="1v1") == ids(duel)
    assert found(formats=["2v2", "ffa3"]) == ids(pair, crowd)
    assert found(map="LONE eagle") == ids(pair, crowd)
    assert found(map=["lone eagle", "desert"]) == ids(duel, pair, crowd)
    assert found(map="lone eagle", formats="2v2") == ids(pair)


def test_by_who_played_any_of_them_or_all(kept, found, people):
    ann, ben, cem = people
    both, one = kept([ann], [ben]), kept([ann], [cem])
    kept(["a"], ["b"])

    assert found(player=ann.pk) == ids(both, one)
    assert found(player=[ben.pk, cem.pk]) == ids(both, one)
    assert found(player=[ann.pk, ben.pk], player_match="all") == ids(both)


def test_by_how_it_ended(kept, found, people):
    ann, ben, _ = people
    won, lost = kept([ann], [ben], winner=0), kept([ann], [ben], winner=1)
    undecided = kept([ann], [ben])
    disputed = kept([ann], [ben], status=Match.Status.DISPUTED)

    assert found(result="decided") == ids(won, lost)
    assert found(result="undecided") == ids(undecided)
    assert found(result="disputed") == ids(disputed)
    assert found(result="won", player=ann.pk) == ids(won)
    assert found(result="lost", player=ann.pk) == ids(lost)
    assert found(result="won") == set()


def test_by_length_each_in_one_span_only(kept, found):
    spans = {"under_10": (0, 9), "from_10": (10, 19), "from_20": (20, 39), "from_40": (40, 200)}
    matches = {span: [kept(["a"], ["b"], minutes=each) for each in minutes] for span, minutes in spans.items()}

    for span, expected in matches.items():
        assert found(length=span) == ids(*expected)


def test_quick_matches_or_hosted_ones(kept, found):
    searched, hosted = kept(["a"], ["b"], quick=True), kept(["a"], ["b"])

    assert (found(quick="true"), found(quick="false")) == (ids(searched), ids(hosted))


def test_by_side_computers_and_rating(kept, found):
    usa = kept(["a"], ["*b"], faction="AmericaLaserGeneral")
    gla = kept(["a"], ["b"], rated=True)

    assert found(side="usa") == ids(usa)
    assert found(side="gla") == ids(gla)
    assert found(side="china") == set()
    assert (found(with_computers="true"), found(with_computers="false")) == (ids(usa), ids(gla))
    assert (found(rated="true"), found(rated="false")) == (ids(gla), ids(usa))


def test_by_days_and_which_days_there_are(client, kept, found):
    early, late = kept(["a"], ["b"], day=(2026, 12, 3)), kept(["a"], ["b"], day=(2026, 12, 9))
    kept(["a"], ["b"], day=(2026, 12, 20), status=Match.Status.WAITING)

    assert found(happened_from="2026-12-04") == ids(late)
    assert found(happened_until="2026-12-03") == ids(early)
    days = client.get(api_path("matches:matches-days"), {"month": "2026-12-01"}).json()
    assert days == {"days": ["2026-12-03", "2026-12-09"]}


def test_players_are_found_by_how_their_name_starts_if_they_have_played(client, kept, people):
    ann, _, cem = people
    kept([ann], ["a"])
    kept([cem], ["a"], status=Match.Status.WAITING)

    def named(search):
        return client.get(api_path("matches:players-list"), {"search": search}).json()["results"]

    assert named("AN") == [{"id": str(ann.pk), "username": "ann"}]
    assert named("nn") == named("ben") == named("cem") == []
