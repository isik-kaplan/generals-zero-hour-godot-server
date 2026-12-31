import gzip
from pathlib import Path

import pytest
from django.core.files.storage import default_storage
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test.client import MULTIPART_CONTENT

from apps.common.links import api_path
from apps.matches import replay_files
from apps.matches.models import Match, Replay, ReplayView
from apps.matches.tests.conftest import result
from apps.matches.tests.test_replays import upload as upload_replay


pytestmark = [pytest.mark.django_db, pytest.mark.usefixtures("offered")]
# Made up by the game's own writer, so what it reads is what must come out here.
FILES = Path(__file__).parent / "files"


def view_of(seat, start=b"CWVIEW\x01\x3c"):
    return gzip.compress(start + bytes([seat]) + b"clicks")


VIEW = view_of(0)


def upload(player, match, content=VIEW):
    sent = {"match": str(match), "file": SimpleUploadedFile("view.gz", content)}
    return player.post("matches:replay-views-list", sent, content_type=MULTIPART_CONTENT)


def _refusal(response):
    return response.status_code, response.json()["code"]


@pytest.fixture
def reported(ann, ben):
    said = result(ann, ben)
    ann.report(**said)
    return ben.report(**said).json()["id"]


@pytest.fixture
def finished(ann, reported):
    assert upload_replay(ann, reported).status_code == 201
    return reported


def test_each_player_s_own_view_is_kept_beside_the_replay(client, ann, ben, finished):
    assert [upload(each, finished, view_of(seat)).status_code for seat, each in enumerate((ann, ben))] == [201, 201]

    shown = client.get(api_path("matches:matches-detail", finished)).json()["replay"]["views"]
    assert {view["user"] for view in shown} == {str(ann.user.pk), str(ben.user.pk)}


def test_the_one_download_holds_every_view_as_the_game_itself_would_write_it(client, ann, ben, reported):
    upload_replay(ann, reported, gzip.compress((FILES / "none.rep").read_bytes()))
    # In the order they came, not that of the seats.
    for seat, player in ((1, ben), (0, ann)):
        assert upload(player, reported, (FILES / f"view-{seat}.view").read_bytes()).status_code == 201
    replay = Replay.objects.get()
    address = api_path("matches:replays-download", replay.pk)

    sent = client.get(address)
    assert sent.content == (FILES / "two.rep").read_bytes()
    assert sent["Content-Disposition"] == f'attachment; filename="coldwake-{replay.pk}.rep"'

    ReplayView.objects.all().delete()
    assert client.get(address).content == (FILES / "none.rep").read_bytes()


def test_an_upload_that_brings_views_of_its_own_is_refused(ann, reported):
    """Whose they are, only the file would say."""
    response = upload_replay(ann, reported, gzip.compress((FILES / "two.rep").read_bytes()))

    assert (response.status_code, Replay.objects.exists()) == (400, False)


@pytest.mark.parametrize(("rules", "watchable"), [(12, "yes"), (13, "yes"), (14, "other_rules")])
def test_a_replay_is_kept_whatever_its_rules_and_offered_where_there_is_a_player(
    client, ann, reported, settings, rules, watchable
):
    settings.MATCH_PLAYER_RULES = [11, 12, 13]
    settings.MATCH_PLAYER_MAPS = [Match.objects.get(pk=reported).map.casefold()]
    recorded = bytearray((FILES / "none.rep").read_bytes())
    recorded[10:12] = rules.to_bytes(2, "little")

    assert upload_replay(ann, reported, gzip.compress(bytes(recorded))).status_code == 201
    assert Replay.objects.get().rules == rules
    assert client.get(api_path("matches:matches-detail", reported)).json()["watchable"] == watchable


def test_a_replay_of_the_original_game_is_sent_as_it_is(client, ann, finished):
    upload(ann, finished)
    replay = Replay.objects.get()
    sent = client.get(api_path("matches:replays-download", replay.pk))

    assert (sent["Content-Disposition"], sent.content) == (f'attachment; filename="coldwake-{replay.pk}.rep.gz"', b"")


@pytest.mark.parametrize("seat", [1, 2, 255])
def test_nobody_s_game_sends_a_view_of_another_seat(ann, finished, seat):
    """The game shows it as what the player in that seat saw."""
    assert upload(ann, finished, view_of(seat)).status_code == 400
    assert not ReplayView.objects.exists()


def test_a_view_is_its_sender_s_whatever_they_say(ann, ben, finished):
    sent = {"match": finished, "user": str(ben.user.pk), "file": SimpleUploadedFile("view.gz", VIEW)}
    response = ann.post("matches:replay-views-list", sent, content_type=MULTIPART_CONTENT)

    assert (response.status_code, ReplayView.objects.get().user) == (201, ann.user)
    assert _refusal(upload(ann, finished)) == (409, "already_uploaded")


def test_not_before_the_match_ended_for_them_nor_without_a_replay(ann, ben, play):
    match = ann.report(**result(ann, ben)).json()["id"]

    assert _refusal(upload(ben, match)) == (400, "not_reported")
    assert _refusal(upload(play("mallory"), match)) == (400, "not_reported")
    assert _refusal(upload(ann, match)) == (409, "no_replay")


def test_it_is_checked_like_a_replay(ann, finished, monkeypatch):
    for content in (
        b"CWVIEW",
        gzip.compress(b"GENREP"),
        view_of(0, b"CWVIEW\x02\x3c"),
        view_of(0, b"CWVIEW\x01\x01"),
        VIEW + b"x",
    ):
        assert upload(ann, finished, content).status_code == 400
    monkeypatch.setattr(replay_files, "MAX_SIZE", len(VIEW) - 1)
    assert upload(ann, finished).status_code == 400


def test_it_goes_with_the_replay_file_and_all(ann, finished):
    upload(ann, finished)
    name = ReplayView.objects.get().file.name
    assert default_storage.exists(name)
    Replay.objects.all().delete()

    assert not ReplayView.objects.exists()
    assert not default_storage.exists(name)
