import pytest
from django.core.files.storage import default_storage
from isik.django.apps.tasks.declarations import NOTHING_DONE

from apps.common.links import api_path
from apps.matches import tasks
from apps.matches.models import Match, Rating, Replay
from apps.matches.tests.conftest import quick, result
from apps.matches.tests.test_replays import upload
from apps.users.deletion_backends import AnonymizeAndTell


pytestmark = pytest.mark.django_db


@pytest.fixture
def played(ann, ben):
    """A rated match, one with a guest, and one still waiting."""
    said = quick(ann, ben)
    ann.report(**said)
    rated = ben.report(**said).json()["id"]
    guest = ann.report(**result(ann, None)).json()["id"]
    waiting = ann.report(**result(ann, ben)).json()["id"]
    return rated, guest, waiting


def _a_hundred_days_on(monkeypatch):
    later = tasks.timezone.now() + tasks.timedelta(days=100)
    monkeypatch.setattr(tasks.timezone, "now", lambda: later)


def test_old_matches_go_with_their_files_and_rated_ones_stay(ann, played, settings, monkeypatch):
    settings.KEEP_UNRATED_MATCHES_DAYS = "site"
    rated, guest, _ = played
    upload(ann, guest)
    name = Replay.objects.get().file.name
    assert tasks.remove_old_matches() is NOTHING_DONE

    _a_hundred_days_on(monkeypatch)
    assert tasks.remove_old_matches() == 2
    assert [str(match.pk) for match in Match.objects.all()] == [rated]
    assert not default_storage.exists(name)
    assert Rating.objects.filter(user=ann.user, season="").get().points == 1516


@pytest.mark.parametrize("days", [0, 101])
def test_staff_may_keep_them_longer_or_for_good(played, settings, monkeypatch, days):
    settings.KEEP_UNRATED_MATCHES_DAYS = days
    _a_hundred_days_on(monkeypatch)

    assert tasks.remove_old_matches() is NOTHING_DONE
    assert Match.objects.count() == 3


def test_a_closed_account_leaves_a_nameless_seat_and_no_replay(client, ann, ben, played):
    rated, _, _ = played
    upload(ben, rated)
    AnonymizeAndTell().delete(ann.user)

    # Ben's file named ann too.
    assert not Replay.objects.exists()
    players = client.get(api_path("matches:matches-detail", rated)).json()["players"]
    assert [player["username"] for player in players] == [None, "ben"]
