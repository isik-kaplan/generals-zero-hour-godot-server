import gzip
import io
import random
from datetime import timedelta

import pytest
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test.client import MULTIPART_CONTENT

from apps.common.links import api_path
from apps.matches import replay_files
from apps.matches.api.viewsets import replay as replay_viewset
from apps.matches.models import Match, Replay
from apps.matches.tests.conftest import END_BLOCK, OPTIONS, block, replay_header, replay_of_ours, result


pytestmark = [pytest.mark.django_db, pytest.mark.usefixtures("offered")]
CONTENT = gzip.compress(replay_header() + b"orders")


def upload(player, match, content=CONTENT):
    file = SimpleUploadedFile("../../etc/passwd.html", content, content_type="text/html")
    sent = {"match": str(match), "file": file}
    return player.post("matches:replays-list", sent, content_type=MULTIPART_CONTENT)


@pytest.fixture
def finished(ann, ben):
    said = result(ann, ben)
    ann.report(**said)
    return ben.report(**said).json()["id"]


def test_a_file_is_kept_under_a_name_of_ours_and_sent_as_a_download(client, ann, finished):
    response = upload(ann, finished)
    replay = Replay.objects.get()

    assert (response.status_code, replay.size, replay.uploader) == (201, replay.file.size, ann.user)
    assert "file" not in response.json()
    assert replay.file.name.startswith("replays/") and "passwd" not in replay.file.name
    with default_storage.open(replay.file.name) as kept:
        assert gzip.decompress(kept.read()) == gzip.decompress(CONTENT)

    sent = client.get(api_path("matches:replays-download", replay.pk))
    assert sent.status_code == 200
    assert sent["Content-Disposition"] == f'attachment; filename="coldwake-{replay.pk}.rep.gz"'
    shown = client.get(api_path("matches:matches-detail", finished)).json()["replay"]
    assert shown["id"] == str(replay.pk)


@pytest.mark.parametrize(
    "content",
    [
        b"<html>",
        b"GENREP-content",
        gzip.compress(b"GENRE"),
        gzip.compress(b"GENREP and nothing the game wrote"),
        gzip.compress(b"CWREPLAY\x03"),
        gzip.compress(b"<html>" + replay_header()),
        CONTENT[:-1],
        CONTENT + b"x",
        CONTENT + CONTENT,
        # The unpacked bytes no longer match their checksum.
        CONTENT[:-8] + bytes(4) + CONTENT[-4:],
    ],
)
def test_what_is_no_packed_replay_is_refused(ann, finished, content):
    response = upload(ann, finished, content)

    assert (response.status_code, Replay.objects.exists()) == (400, False)


@pytest.mark.parametrize("limit", ["MAX_SIZE", "MAX_UNPACKED"])
def test_a_large_one_is_refused_packed_or_not(ann, finished, monkeypatch, limit):
    """Zeros pack a thousand times smaller, so the packed size alone would let anything in."""
    content = gzip.compress(replay_header() + bytes(300_000))
    size = {"MAX_SIZE": len(content), "MAX_UNPACKED": len(replay_header()) + 300_000}[limit]

    monkeypatch.setattr(replay_files, limit, size - 1)
    assert upload(ann, finished, content).status_code == 400
    monkeypatch.setattr(replay_files, limit, size)
    assert upload(ann, finished, content).status_code == 201


def test_one_that_comes_in_many_pieces_is_read_to_its_end(ann, finished):
    noise = replay_header() + random.Random(1).randbytes(3 * replay_files.PIECE)

    assert upload(ann, finished, gzip.compress(noise)).status_code == 201


@pytest.mark.parametrize("content", [replay_header(signature=b"GX60Z4"), replay_of_ours()])
def test_every_kind_of_replay_the_game_writes_is_kept(ann, finished, content):
    assert upload(ann, finished, gzip.compress(content)).status_code == 201


def test_no_address_and_no_name_of_a_file_is_kept(ann, finished):
    """Every player's internet address stands in a replay, and the file's own name can hold somebody's too."""
    told = OPTIONS.replace(b"HAnn,1,0", b"HAnn,C0A80102,8088").replace(b"HBen,2,0", b"HBen,5BC7D41F,64999")
    orders = random.Random(1).randbytes(3 * replay_files.PIECE)
    file = io.BytesIO()
    with gzip.GzipFile("Annas-computer.rep", "wb", fileobj=file) as packed:
        packed.write(replay_header(options=told) + orders)

    assert upload(ann, finished, file.getvalue()).status_code == 201
    with default_storage.open(Replay.objects.get().file.name) as kept:
        content = kept.read()
    assert gzip.decompress(content) == replay_header() + orders
    assert b"Annas" in file.getvalue() and b"Annas" not in content


def test_one_that_would_overflow_the_game_is_never_offered(ann, finished):
    """The game up to 0.3.1 writes past its buffer on such a text."""
    response = upload(ann, finished, gzip.compress(replay_header(options=b"M=03" + b"a" * 1100)))

    assert (response.status_code, response.json()[0]["code"]) == (400, "not_a_replay")
    assert not Replay.objects.exists()


def test_only_whoever_reported_the_match_uploads(ann, ben, play):
    waiting = ann.report(**result(ann, ben)).json()["id"]

    for stranger in (ben, play("mallory")):
        response = upload(stranger, waiting)
        assert (response.status_code, response.json()["code"]) == (400, "not_reported")
    assert not Replay.objects.exists()


def recorded(steps, rules=11):
    return gzip.compress(replay_of_ours(block(1, replay_header(steps=steps)), END_BLOCK, rules=rules))


def test_a_longer_one_of_another_player_takes_the_place_of_the_first(
    ann, ben, finished, django_capture_on_commit_callbacks
):
    upload(ann, finished, recorded(1592, rules=10))
    first = Replay.objects.get()
    view = first.views.create(user=ann.user, file=ContentFile(b"view", "v"), size=4)

    with django_capture_on_commit_callbacks(execute=True):
        assert upload(ben, finished, recorded(2196)).status_code == 201

    kept = Replay.objects.get()
    assert (kept.pk, kept.uploader, kept.steps, kept.rules) == (first.pk, ben.user, 2196, 11)
    assert kept.size == kept.file.size and kept.views.get() == view
    assert not default_storage.exists(first.file.name)
    with default_storage.open(kept.file.name) as file:
        assert gzip.decompress(file.read()) == gzip.decompress(recorded(2196))


@pytest.mark.parametrize("steps", [1591, 1592])
def test_one_no_longer_does_not(ann, ben, finished, steps):
    upload(ann, finished, recorded(1592))
    second = upload(ben, finished, recorded(steps))

    assert (second.status_code, second.json()["code"]) == (409, "already_uploaded")
    assert Replay.objects.get().uploader == ann.user


def test_nor_does_a_player_s_own_second_one_or_a_broken_one(ann, ben, finished):
    upload(ann, finished, recorded(1592))

    assert upload(ann, finished, recorded(2196)).json()["code"] == "already_uploaded"
    assert upload(ben, finished, recorded(2196)[:-1]).status_code == 400
    kept = Replay.objects.get()
    assert (kept.steps, default_storage.exists(kept.file.name)) == (1592, True)


def test_after_a_day_the_replay_stays(ann, ben, finished, monkeypatch):
    upload(ann, finished, recorded(1592))

    monkeypatch.setattr(replay_viewset, "REPLACEABLE", timedelta(0))
    assert upload(ben, finished, recorded(2196)).json()["code"] == "already_uploaded"
    monkeypatch.setattr(replay_viewset, "REPLACEABLE", timedelta(days=1))
    assert upload(ben, finished, recorded(2196)).status_code == 201


def test_a_waiting_match_s_replay_is_not_served(client, ann, ben):
    upload(ann, ann.report(**result(ann, ben)).json()["id"])

    assert client.get(api_path("matches:replays-download", Replay.objects.get().pk)).status_code == 404


def test_the_file_goes_with_its_row(ann, finished):
    upload(ann, finished)
    name = Replay.objects.get().file.name
    assert default_storage.exists(name)
    Match.objects.all().delete()

    assert not default_storage.exists(name)


def test_nothing_is_offered_until_the_site_says_so(client, ann, finished, settings):
    """The game does not check the orders in a replay yet, so a crafted one is a danger to whoever opens it."""
    settings.MATCH_REPLAY_DOWNLOADS = False
    assert upload(ann, finished).status_code == 201
    view = SimpleUploadedFile("mine", gzip.compress(b"CWVIEW\x01\x3c\x00"))
    sent = ann.post("matches:replay-views-list", {"match": finished, "file": view}, content_type=MULTIPART_CONTENT)
    assert sent.status_code == 201

    address = api_path("matches:replays-download", Replay.objects.get().pk)
    assert client.get(address).status_code == 404
    match = client.get(api_path("matches:matches-detail", finished))
    assert (match.status_code, match.json()["replay"]) == (200, None)
    settings.MATCH_REPLAY_DOWNLOADS = True
    assert client.get(address).status_code == 200
