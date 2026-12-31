"""Only the game, with the scope its player gave it, writes; anybody reads what is finished."""

import pytest
from django.utils import timezone
from oauth2_provider.models import get_access_token_model

from apps.common.links import api_path
from apps.matches.models import Match
from apps.matches.seasons import season_of
from apps.matches.tests.conftest import quick, result


pytestmark = pytest.mark.django_db


@pytest.mark.parametrize("name", ["match-reports-list", "match-tickets-list", "replays-list", "replay-views-list"])
class TestWrites:
    def test_nobody_signed_in_is_refused(self, client, name):
        assert client.post(api_path(f"matches:{name}"), {}, content_type="application/json").status_code == 401

    def test_a_browser_is_refused(self, client, ann, name):
        client.force_login(ann.user)
        response = client.post(api_path(f"matches:{name}"), {}, content_type="application/json")

        assert response.status_code == 401

    def test_an_expired_token_is_told_apart_so_the_game_refreshes_it(self, ann, name):
        get_access_token_model().objects.update(expires=timezone.now())

        assert ann.post(f"matches:{name}", {}).status_code == 401

    def test_a_token_without_the_scope_is_refused(self, play, name):
        response = play("carl", scope="openid").post(f"matches:{name}", {})

        assert (response.status_code, response.json()["code"]) == (403, "game_only")


def test_a_waiting_match_is_shown_to_nobody(client, ann, ben):
    """Or anybody could list a match against anybody."""
    said = quick(ann, ben)
    waiting = ann.report(**said).json()["id"]

    assert client.get(api_path("matches:matches-list")).json()["count"] == 0
    assert client.get(api_path("matches:matches-detail", waiting)).status_code == 404
    assert client.get(api_path("matches:players-detail", ben.user.pk)).status_code == 404

    ben.report(**said)
    assert client.get(api_path("matches:matches-list")).json()["count"] == 1
    assert client.get(api_path("matches:matches-detail", waiting)).json()["winning_team"] == 0


def test_the_matches_of_one_player(client, ann, ben, play):
    carl = play("carl")
    for players in ((ann, ben), (ben, carl)):
        said = result(*players)
        for player in players:
            player.report(**said)

    def found(player):
        return client.get(api_path("matches:matches-list"), {"player": str(player.user.pk)}).json()["count"]

    assert [found(each) for each in (ann, ben, carl)] == [1, 2, 1]


def test_a_profile_says_nothing_private(client, ann, ben):
    said = quick(ann, ben)
    ann.report(**said)
    ben.report(**said)
    profile = client.get(api_path("matches:players-detail", ann.user.pk)).json()

    assert set(profile) == {"id", "username", "ratings", "factions", "weeks"}
    assert (len(profile["weeks"]), profile["weeks"][-1]["matches"]) == (13, 1)
    assert (profile["username"], profile["factions"]) == ("ann", [{"faction": "USA", "played": 1, "won": 1}])
    assert {rating["points"] for rating in profile["ratings"]} == {1516}
    listed = client.get(api_path("matches:matches-list"))
    assert listed.status_code == 200
    assert "example.test" not in listed.content.decode()


def test_the_leaderboard_is_one_season_at_a_time_without_closed_accounts(client, ann, ben, play):
    carl = play("carl")
    for winner, loser in ((ann, ben), (carl, ben)):
        said = quick(winner, loser)
        winner.report(**said)
        loser.report(**said)
    carl.user.is_active = False
    carl.user.save()

    def names(**query):
        return [row["username"] for row in client.get(api_path("matches:ratings-list"), query).json()["results"]]

    assert names() == ["ann", "ben"]
    assert names(season=season_of(Match.objects.first().created_at)) == ["ann", "ben"]
    assert names(season="2001-Q1") == []
