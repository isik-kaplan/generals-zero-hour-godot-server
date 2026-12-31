from datetime import timedelta

import pgtrigger
import pytest
from django.utils import timezone

from apps.common.links import api_path
from apps.matches.models import Match
from apps.matches.tests.test_match_filters import kept, people  # noqa: F401 - fixtures


pytestmark = pytest.mark.django_db


def test_the_statistics_count_every_finished_match_and_rates_only_people_in_decided_ones(client, kept, people):  # noqa: F811
    ann, ben, _ = people
    kept([ann], [ben], winner=0, faction="AmericaLaserGeneral")
    kept([ann], ["*computer"], winner=1, faction="GLA")
    kept([ann], [ben], faction="GLA", minutes=25)
    kept([ann], [ben], winner=0, faction="China", status=Match.Status.DISPUTED)
    kept([ann], [ben], status=Match.Status.WAITING)

    told = client.get(api_path("matches:match-statistics-list")).json()

    assert (told["matches"], told["with_computers"]) == (4, 1)
    assert told["formats"] == [{"format": "1v1", "matches": 4}]
    assert {each["length"]: each["matches"] for each in told["lengths"]} == {
        "under_10": 3,
        "from_10": 0,
        "from_20": 1,
        "from_40": 0,
    }
    assert told["sides"] == [
        {"side": "usa", "played": 2, "won": 1},
        {"side": "china", "played": 0, "won": 0},
        {"side": "gla", "played": 1, "won": 0},
    ]
    assert told["factions"] == [
        {"faction": "AmericaLaserGeneral", "played": 2, "won": 1},
        {"faction": "GLA", "played": 1, "won": 0},
    ]


def test_every_day_of_the_last_ninety_is_told_with_matches_or_without(client, kept):  # noqa: F811
    today = timezone.now().date()
    kept(["a"], ["b"])
    old = kept(["a"], ["b"])
    with pgtrigger.ignore():
        Match.objects.filter(pk=old.pk).update(created_at=timezone.now() - timedelta(days=90))

    days = client.get(api_path("matches:match-statistics-list")).json()["days"]

    assert len(days) == 90
    assert days[0] == {"day": str(today - timedelta(days=89)), "matches": 0}
    assert days[-1] == {"day": str(today), "matches": 1}


def test_lengths_are_told_in_steps_of_five_minutes_the_last_open(client, kept):  # noqa: F811
    for minutes in (4, 5, 9, 60, 200):
        kept(["a"], ["b"], minutes=minutes)

    spread = client.get(api_path("matches:match-statistics-list")).json()["spread"]

    assert len(spread) == 13
    assert {each["minutes"]: each["matches"] for each in spread if each["matches"]} == {0: 1, 5: 2, 60: 2}


def test_each_of_the_last_weeks_tells_how_the_sides_did(client, kept):  # noqa: F811
    monday = timezone.now().date() - timedelta(days=timezone.now().weekday())
    kept(["a"], ["b"], winner=0, faction="GLA")
    for weeks in (1, 13):
        old = kept(["a"], ["b"], winner=0, faction="China")
        with pgtrigger.ignore():
            Match.objects.filter(pk=old.pk).update(created_at=timezone.now() - timedelta(weeks=weeks))

    weeks = client.get(api_path("matches:match-statistics-list")).json()["weeks"]

    assert [each["week"] for each in weeks] == [str(monday - timedelta(weeks=ago)) for ago in range(12, -1, -1)]
    assert weeks[-1]["sides"][2] == {"side": "gla", "played": 2, "won": 1}
    assert weeks[-2]["sides"][1] == {"side": "china", "played": 2, "won": 1}
    assert not any(side["played"] for each in weeks[:-2] for side in each["sides"])


def test_they_are_kept_for_a_while_rather_than_counted_at_each_visit(client, kept):  # noqa: F811
    kept(["a"], ["b"])
    paths = [
        api_path("matches:match-statistics-list"),
        api_path("matches:maps-list"),
        api_path("matches:maps-detail", "desert"),
    ]
    first = [client.get(path).json() for path in paths]
    kept(["a"], ["b"])

    assert [client.get(path).json() for path in paths] == first
    assert first[0]["matches"] == 1


def test_a_map_says_what_its_matches_were_like(client, kept, people):  # noqa: F811
    ann, ben, cem = people
    kept([ann], [ben], map="Lone Eagle", winner=0, minutes=10)
    kept([ann], [cem], map="lone eagle", winner=0, minutes=20)
    kept([ben, "*x"], [ann], map="lone eagle", winner=0, minutes=60)
    kept([ann], [ben], map="desert", winner=1)
    kept([ann], [ben], map="waiting", status=Match.Status.WAITING)
    cem.is_active = False
    cem.save()

    listed = client.get(api_path("matches:maps-list")).json()
    assert [(each["key"], each["matches"]) for each in listed] == [("lone eagle", 3), ("desert", 1)]

    told = client.get(api_path("matches:maps-detail", "Lone Eagle")).json()
    assert (told["key"], told["matches"], told["most_players"], told["turns"]) == ("lone eagle", 3, 3, 20 * 1800)
    assert told["sides"][2] == {"side": "gla", "played": 6, "won": 3}
    assert (len(told["weeks"]), told["weeks"][-1]["matches"], told["weeks"][0]["matches"]) == (13, 3, 0)
    assert {each["minutes"]: each["matches"] for each in told["spread"] if each["matches"]} == {10: 1, 20: 1, 60: 1}
    assert told["best"] == [
        {"id": str(ann.pk), "username": "ann", "played": 3, "won": 2},
        {"id": str(ben.pk), "username": "ben", "played": 2, "won": 1},
    ]
    for unknown in ("waiting", "nowhere"):
        assert client.get(api_path("matches:maps-detail", unknown)).status_code == 404
