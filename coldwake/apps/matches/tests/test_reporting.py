from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from uuid import uuid4

import pgtrigger
import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from apps.common.links import api_path
from apps.matches import reporting
from apps.matches.models import Match, MatchPlayer, Rating
from apps.matches.reporting import report_match
from apps.matches.seasons import OVERALL, season_of
from apps.matches.tests.conftest import quick, result, seat
from apps.users.models.user import User


def counted(number, **changed):
    promotions = [{"turn": 5400, "rank": 2}]
    return {
        "seat": number,
        "promotions": promotions,
        "powers": [],
        "builders_killed": 3,
        "income": [0, 1200],
        **changed,
    }


pytestmark = pytest.mark.django_db


def standing(player, season=OVERALL):
    rating = Rating.objects.get(user=player.user, season=season)
    return rating.points, rating.wins, rating.losses


class TestAgreement:
    def test_one_report_of_two_settles_nothing(self, ann, ben):
        response = ann.report(**result(ann, ben))

        assert (response.status_code, response.json()["status"]) == (201, "waiting")
        assert not Rating.objects.exists()

    def test_two_that_agree_confirm_the_match_and_move_both_ratings(self, ann, ben):
        said = quick(ann, ben, winner=1)
        ann.report(**said)
        response = ben.report(**said)

        match = Match.objects.get(pk=response.json()["id"])
        assert (match.status, match.winning_team, match.rated) == ("confirmed", 1, True)
        for season in (OVERALL, season_of(match.created_at)):
            assert standing(ben, season) == (1516, 1, 0)
            assert standing(ann, season) == (1484, 0, 1)
        moved = {player.user_id: (player.rating_before, player.rating_after) for player in match.players.all()}
        assert moved == {ann.user.pk: (1500, 1484), ben.user.pk: (1500, 1516)}

    @pytest.mark.parametrize(
        "changed",
        [
            {"winning_team": 1},
            {"winning_team": None},
            {"map": "Another"},
            {"rules": "cash 5000"},
            # As long as the other, so it must have ended in the same state.
            {"checksum": 1},
            # One altered game alone can't make a hosted match count.
            {"quick": False},
        ],
    )
    def test_two_that_differ_are_a_dispute_and_move_no_rating(self, ann, ben, changed):
        said = quick(ann, ben)
        ann.report(**said)
        response = ben.report(**{**said, **changed})

        match = Match.objects.get()
        assert response.json()["status"] == match.status == "disputed"
        assert (match.winning_team, match.rated) == (None, False)
        assert not Rating.objects.exists()

    def test_another_faction_is_a_dispute(self, ann, ben):
        said = result(ann, ben)
        ann.report(**said)

        other = [said["players"][0], {**said["players"][1], "faction": "China"}]
        assert ben.report(**{**said, "players": other}).json()["status"] == "disputed"

    def test_whoever_gave_up_early_saw_fewer_turns_and_still_agrees(self, ann, ben):
        said = result(ann, ben)
        ann.report(**{**said, "turns": 100, "checksum": 1})
        ben.report(**said)

        match = Match.objects.get()
        assert (match.status, match.turns) == ("confirmed", 9000)

    @pytest.mark.parametrize(("turns", "status", "winner"), [(100, "confirmed", 0), (9000, "disputed", None)])
    def test_whoever_left_before_it_was_decided_does_not_contradict_a_longer_report(
        self, ann, ben, turns, status, winner
    ):
        said = quick(ann, ben)
        ben.report(**{**said, "turns": turns, "winning_team": None})
        ann.report(**said)

        match = Match.objects.get()
        assert (match.status, match.winning_team) == (status, winner)

    def test_a_match_lists_its_players_by_seat(self, client, ann, ben):
        said = result(ann, ben)
        for player in (ann, ben):
            player.report(**said)

        with CaptureQueriesContext(connection) as queries:
            shown = client.get(api_path("matches:matches-detail", Match.objects.get().pk)).json()
        assert [player["seat"] for player in shown["players"]] == [0, 1]
        # Without the order, so few rows would mostly come in it all the same.
        assert any('ORDER BY "matches_match_player"."seat"' in query["sql"] for query in queries)

    def test_a_shorter_report_of_a_winner_is_no_match_for_a_longer_one_without(self, ann, ben):
        said = result(ann, ben)
        ann.report(**{**said, "turns": 100})
        ben.report(**{**said, "winning_team": None})

        assert Match.objects.get().status == "disputed"

    def test_the_order_the_players_are_named_in_does_not_matter(self, ann, ben):
        said = result(ann, ben)
        ann.report(**said)

        assert ben.report(**{**said, "players": said["players"][::-1]}).json()["status"] == "confirmed"

    def test_a_third_player_is_waited_for(self, ann, ben, play):
        carl = play("carl")
        said = result(ann, ben, carl)

        assert [each.report(**said).json()["status"] for each in (ann, ben, carl)] == [
            "waiting",
            "waiting",
            "confirmed",
        ]

    def test_statistics_that_differ_are_no_dispute_and_the_longest_reports_are_shown(self, client, ann, ben):
        said = result(ann, ben)
        ann.report(**{**said, "turns": 100, "statistics": [counted(1, builders_killed=1)]})
        powers = [{"turn": 5400, "name": "SCIENCE_Paladin"}]
        ben.report(**said, statistics=[counted(0, powers=powers), counted(1)])

        shown = client.get(api_path("matches:matches-detail", Match.objects.get().pk)).json()
        assert (shown["status"], shown["statistics"]) == ("confirmed", [counted(0, powers=powers), counted(1)])

    def test_the_only_statistics_there_are_are_shown(self, client, ann, ben):
        said = result(ann, ben)
        ann.report(**{**said, "turns": 100, "statistics": [counted(1)]})
        ben.report(**said)

        shown = client.get(api_path("matches:matches-detail", Match.objects.get().pk)).json()
        assert shown["statistics"] == [counted(1)]


class TestWhoMayReport:
    def test_nobody_reports_a_match_they_were_not_in(self, ann, ben, play):
        response = play("mallory").report(**result(ann, ben))

        assert response.status_code == 400
        assert not Match.objects.exists()

    def test_the_same_key_with_other_players_is_another_match(self, ann, ben, play):
        """Whoever learns a match's key can neither settle nor dispute it."""
        mallory = play("mallory")
        said = result(ann, ben)
        ann.report(**said)
        mallory.report(**{**result(ann, mallory), "key": said["key"]})
        mallory.report(**{**result(mallory, None), "key": said["key"]})

        assert ben.report(**said).json()["status"] == "confirmed"
        assert Match.objects.count() == 3

    def test_a_report_sent_again_changes_nothing(self, ann, ben):
        said = quick(ann, ben)
        ann.report(**said)
        ben.report(**said)
        again = ben.report(**said)

        assert (again.status_code, again.json()["status"]) == (201, "confirmed")
        assert standing(ann) == (1516, 1, 0)

    @pytest.mark.parametrize("changed", [{"winning_team": 1}, {"turns": 5}, {"checksum": 5}, {"decided_turn": 5}])
    def test_a_report_cannot_be_taken_back(self, ann, ben, changed):
        said = quick(ann, ben)
        ann.report(**said)
        response = ann.report(**{**said, **changed})

        assert (response.status_code, response.json()["code"]) == (409, "already_reported")
        assert Match.objects.get().reports.get().claim["winning_team"] == 0

    def test_a_missing_report_comes_within_a_day_or_not_at_all(self, ann, ben, monkeypatch):
        said = quick(ann, ben)
        ann.report(**said)
        monkeypatch.setattr(reporting, "OPEN_FOR", timedelta(0))
        response = ben.report(**said)

        assert (response.status_code, response.json()["code"]) == (409, "too_late")
        assert Match.objects.get().status == "waiting"
        assert not Rating.objects.exists()


class TestWhatIsRated:
    def test_a_match_with_a_guest_is_kept_and_not_rated(self, ann):
        response = ann.report(**quick(ann, None))

        assert response.json()["status"] == "confirmed"
        assert not Match.objects.get().rated
        assert not Rating.objects.exists()

    def test_no_winner_moves_no_rating(self, ann, ben):
        said = quick(ann, ben, winner=None)
        ann.report(**said)
        ben.report(**said)

        assert Match.objects.get().status == "confirmed"
        assert not Rating.objects.exists()

    def test_three_players_move_no_rating(self, ann, ben):
        said = quick(ann, ben, None)
        ann.report(**said)
        ben.report(**said)

        assert Match.objects.get().status == "confirmed"
        assert not Rating.objects.exists()

    def test_a_second_match_counts_from_the_first(self, ann, ben):
        for _ in range(2):
            said = quick(ann, ben)
            ann.report(**said)
            ben.report(**said)

        assert standing(ann) == (1531, 2, 0)
        assert standing(ben) == (1469, 0, 2)

    def test_an_old_season_leaves_the_new_one_alone(self, ann, ben):
        Rating.objects.create(user=ann.user, season="2020-Q1", points=1900)
        said = quick(ann, ben)
        ann.report(**said)
        ben.report(**said)

        assert standing(ann, "2020-Q1") == (1900, 0, 0)
        assert standing(ann) == (1516, 1, 0)

    @pytest.mark.parametrize("winner", [0, None])
    def test_a_hosted_match_moves_no_rating(self, ann, ben, winner):
        said = result(ann, ben, winner=winner, decided_turn=9000)
        ann.report(**said)
        ben.report(**said)

        match = Match.objects.get()
        assert (match.status, match.quick, match.rated) == ("confirmed", False, False)
        assert not Rating.objects.exists()

    @pytest.mark.parametrize(
        ("of_ann", "of_ben", "rated"),
        [
            ({"decided_turn": 900}, {"decided_turn": 903}, True),
            ({"decided_turn": 899}, {"decided_turn": 9000}, False),
            ({"decided_turn": 9000}, {"decided_turn": 899}, False),
            # The other's game broke off: before the match counted, or after.
            ({"decided_turn": 9000}, {"decided_turn": None, "turns": 899, "winning_team": None}, False),
            ({"decided_turn": 9000}, {"decided_turn": None, "turns": 900, "winning_team": None}, True),
            # Nobody says when.
            ({"decided_turn": None}, {"decided_turn": None}, False),
        ],
    )
    def test_whoever_leaves_within_half_a_minute_has_not_lost(self, ann, ben, of_ann, of_ben, rated):
        said = quick(ann, ben)
        ann.report(**{**said, **of_ann})
        ben.report(**{**said, **of_ben})

        match = Match.objects.get()
        assert (match.status, match.winning_team, match.rated) == ("confirmed", 0, rated)
        assert Rating.objects.exists() == rated

    def test_the_same_two_move_their_ratings_three_times_a_day(self, ann, ben, play):
        def won(winner, loser):
            said = quick(winner, loser)
            loser.report(**said)
            return Match.objects.get(pk=winner.report(**said).json()["id"])

        assert [won(*pair).rated for pair in ((ann, ben), (ben, ann), (ann, ben), (ann, ben), (ben, ann))] == [
            True,
            True,
            True,
            False,
            False,
        ]
        assert sum(standing(ann)[1:]) == 3
        # Somebody else is still worth points, and a day later so are they.
        assert won(ann, play("carl")).rated
        with pgtrigger.ignore():
            Match.objects.update(created_at=timezone.now() - timedelta(hours=24, seconds=1))
        assert won(ann, ben).rated

    def test_ratings_of_another_kind_are_not_on_the_leaderboard(self, client, ann):
        with connection.cursor() as cursor:
            cursor.execute("ALTER TABLE matches_rating DROP CONSTRAINT matches_rating_kind_choices")
        Rating.objects.bulk_create([Rating(user=ann.user, kind="another")])

        assert client.get(api_path("matches:ratings-list")).json()["results"] == []


class TestAtTheSameMoment:
    """Each report in a transaction of its own, as they come."""

    @pytest.mark.django_db(transaction=True)
    def test_two_reports_at_once_settle_the_match_once(self, ann, ben):
        said = quick(ann, ben)

        def report(player):
            try:
                return report_match(
                    player.user,
                    **{
                        **said,
                        "players": [
                            {**each, "user": User.objects.get(pk=each["user"]), "computer": False, "name": ""}
                            for each in said["players"]
                        ],
                    },
                ).status
            finally:
                connection.close()

        with ThreadPoolExecutor(4) as pool:
            told = list(pool.map(report, [ann, ben, ann, ben]))

        assert "confirmed" in told
        assert Match.objects.get().rated
        assert (standing(ann), standing(ben)) == ((1516, 1, 0), (1484, 0, 1))


class TestDisputes:
    def test_staff_see_what_each_game_claimed(self, client, owner, ann, ben):
        said = quick(ann, ben)
        ann.report(**said)
        ben.report(**{**said, "winning_team": 1, "checksum": 1})
        ann.report(**quick(ann, ben))
        client.force_login(owner)

        [match] = client.get(api_path("matches:disputed-matches-list")).json()["results"]
        assert match["differs"] == ["winning_team", "checksum"]
        assert [(each["username"], each["winning_team"], each["checksum"]) for each in match["reports"]] == [
            ("ann", 0, 0xDEADBEEF),
            ("ben", 1, 1),
        ]

    def test_reports_that_ran_unequally_long_do_not_differ_in_the_checksum(self, client, owner, ann, ben):
        said = quick(ann, ben)
        ann.report(**said)
        ben.report(**{**said, "map": "Another", "turns": 8000, "checksum": 1})
        client.force_login(owner)

        [match] = client.get(api_path("matches:disputed-matches-list")).json()["results"]
        assert match["differs"] == ["map"]

    def test_nobody_else_does(self, client, ann):
        assert client.get(api_path("matches:disputed-matches-list")).status_code == 403
        client.force_login(ann.user)
        assert client.get(api_path("matches:disputed-matches-list")).status_code == 403


class TestWhatIsRefused:
    @pytest.mark.parametrize(
        "players",
        [
            lambda ann, ben: [seat(0, ann)],
            lambda ann, ben: [seat(0, ann), seat(0, ben, team=1)],
            lambda ann, ben: [seat(0, ann), seat(1, ann)],
            lambda ann, ben: [seat(0, ann), seat(1, ben, team=0)],
            lambda ann, ben: [seat(0, ann), seat(1, ben, name="Ben")],
            lambda ann, ben: [seat(0, ann), seat(1, ben, computer=True)],
            lambda ann, ben: [seat(0, ann), {"seat": 1, "team": 1, "faction": "USA"}],
            lambda ann, ben: [seat(0, ann), seat(1, None, name="x\u202ey")],
            lambda ann, ben: [seat(0, ann), seat(1, None, faction="x\ny")],
            lambda ann, ben: [seat(0, ann), {"seat": 1, "team": 1, "faction": "USA", "user": str(uuid4())}],
            lambda ann, ben: [seat(0, ann), seat(8, ben, team=1)],
            lambda ann, ben: [seat(0, ann), *(seat(number, team=1) for number in range(1, 8)), seat(7, team=1)],
        ],
    )
    def test_players_that_make_no_match(self, ann, ben, players):
        response = ann.report(**{**result(ann, ben), "players": players(ann, ben)})

        assert response.status_code == 400
        assert not MatchPlayer.objects.exists()

    @pytest.mark.parametrize(
        "changed",
        [
            {"winning_team": 5},
            {"turns": 0},
            {"decided_turn": -1},
            {"quick": "perhaps"},
            {"checksum": 2**32},
            {"map": ""},
            {"map": "x\u0007"},
            {"map": "x" * 101},
            {"rules": "x\u2066"},
            {"key": "one"},
            {"statistics": [counted(2)]},
            {"statistics": [counted(0), counted(0)]},
            {"statistics": [counted(0, income=[0] * 1441)]},
            {"statistics": [counted(0, income=[-1])]},
            {"statistics": [counted(0, promotions=[{"turn": 1, "rank": 2}] * 21)]},
            {"statistics": [counted(0, powers=[{"turn": 1, "name": "<b>"}])]},
            {"statistics": "<script>"},
        ],
    )
    def test_values_that_make_no_sense(self, ann, ben, changed):
        assert ann.report(**{**result(ann, ben), **changed}).status_code == 400
        assert not Match.objects.exists()
