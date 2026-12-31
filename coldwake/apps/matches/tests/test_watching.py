import gzip
import time
from datetime import datetime

import pytest
from django.contrib.auth.models import AnonymousUser
from django.core import signing
from django.core.files.base import ContentFile
from django.utils.module_loading import import_string
from isik.django.apps.features.operations import grant, revoke
from rest_framework.throttling import SimpleRateThrottle
from rest_framework.views import APIView

from apps.common.api.throttling import ScopedRateThrottle
from apps.common.client_ip import CLIENT_IP_HEADER
from apps.common.links import api_path
from apps.features.declarations import WATCH_REPLAYS
from apps.matches.api.viewsets.game_file import GameFileViewSet
from apps.matches.models import Match, Replay
from apps.matches.tests.conftest import END_BLOCK, replay_of_ours, result
from apps.matches.watching import SALT, issue_watch_pass
from apps.users.models.user import User

from coldwake.settings import THROTTLE_CLASSES


pytestmark = pytest.mark.django_db
PASSES = api_path("matches:watch-passes-list")


def ask(client, match):
    return client.post(PASSES, {"match": str(match)}, content_type="application/json")


@pytest.fixture
def replay(ann, ben):
    """Of a match Ann and Ben played, with Ben's view."""
    said = result(ann, ben)
    ann.report(**said)
    match = Match.objects.get(pk=ben.report(**said).json()["id"])
    replay = Replay.objects.create(
        match=match,
        uploader=ann.user,
        file=ContentFile(gzip.compress(replay_of_ours()), "replays/r"),
        size=6,
        steps=9000,
        rules=11,
    )
    replay.views.create(user=ben.user, file=ContentFile(b"view", "replays/v"), size=4)
    return replay


@pytest.fixture
def watcher(client):
    user = User.objects.create_user(username="eve", email="eve@example.test")
    grant(user, WATCH_REPLAYS, source="staff")
    client.force_login(user)
    return user


def test_whoever_staff_let_watch_reads_the_files_without_being_signed_in(client, watcher, replay):
    given = ask(client, replay.match_id)
    assert given.status_code == 201
    left = datetime.fromisoformat(given.json()["expires_at"]).timestamp() - time.time()
    assert 590 < left <= 600

    client.logout()
    sent = client.get(given.json()["address"] + "maps/desert.pack")

    assert (sent.status_code, sent["X-Accel-Redirect"]) == (200, "/internal/game/maps/desert.pack")
    assert sent["Cache-Control"] == "private, no-store"


@pytest.fixture
def closed(settings):
    """Watching is for holders of the feature alone."""
    settings.MATCH_WATCHING_OPEN = False


def test_anybody_watches_without_an_account_and_their_pass_says_nothing_of_them(client, replay):
    given = ask(client, replay.match_id)
    assert given.status_code == 201
    token = given.json()["address"].split("/")[-2]
    assert signing.loads(token, salt=SALT) == ""

    for address in (given.json()["address"] + "maps/desert.pack", given.json()["replay"]):
        assert client.get(address).status_code == 200


@pytest.mark.usefixtures("closed")
def test_closing_it_ends_a_visitor_s_pass_already_out(client, settings, replay):
    settings.MATCH_WATCHING_OPEN = True
    token = issue_watch_pass(AnonymousUser())
    assert _file(client, token).status_code == 200
    settings.MATCH_WATCHING_OPEN = False
    assert _file(client, token).status_code == 403


@pytest.mark.usefixtures("closed")
def test_nobody_else_gets_a_pass(client, replay):
    assert ask(client, replay.match_id).status_code == 403
    client.force_login(User.objects.create_user(username="mallory", email="mallory@example.test"))
    refused = ask(client, replay.match_id)
    assert (refused.status_code, refused.json()["code"]) == (403, "feature_missing")


@pytest.mark.usefixtures("closed")
def test_a_pass_brings_the_match_s_files_though_downloads_are_off(client, watcher, replay):
    given = ask(client, replay.match_id).json()
    assert given["rules"] == 11
    client.logout()

    address = given["replay"]
    sent = client.get(address)
    # Ben's view is in it, before the last block.
    assert (sent.status_code, sent.content) == (200, replay_of_ours()[:-7] + b"\x28\x05\x05\x01view" + END_BLOCK)
    assert sent["Content-Disposition"].startswith("attachment")
    for other in (str(replay.match_id), "nonsense"):
        assert client.get(address.replace(str(replay.pk), other)).status_code == 404

    revoke(watcher, WATCH_REPLAYS)
    assert client.get(address).status_code == 403


def test_a_replay_of_the_original_game_is_no_player_s(client, watcher, replay):
    address = ask(client, replay.match_id).json()["replay"]
    Replay.objects.update(rules=None)
    assert client.get(address).status_code == 404


@pytest.mark.usefixtures("watcher")
def test_a_match_nobody_may_see_or_without_a_replay_gives_no_pass(client, replay):
    waiting = Match.objects.get(pk=replay.match_id)
    Match.objects.filter(pk=waiting.pk).update(status="waiting")
    given = ask(client, waiting.pk)
    assert given.status_code == 400
    Match.objects.filter(pk=waiting.pk).update(status="confirmed")
    assert ask(client, waiting.pk).status_code == 201

    replay.delete()
    assert ask(client, waiting.pk).status_code == 400


def test_a_waiting_match_s_files_stay_closed_to_a_pass(client, watcher, replay):
    given = ask(client, replay.match_id).json()
    Match.objects.filter(pk=replay.match_id).update(status="waiting")

    assert client.get(given["replay"]).status_code == 404


@pytest.mark.usefixtures("closed")
def test_a_match_says_whether_this_person_may_watch_it(client, watcher, replay, settings):
    settings.MATCH_PLAYER_RULES = [11]
    settings.MATCH_PLAYER_MAPS = ["tournament desert"]

    def shown():
        return client.get(api_path("matches:matches-detail", replay.match_id)).json()["watchable"]

    assert shown() == "yes"
    for rules in (12, None):
        Replay.objects.filter(pk=replay.pk).update(rules=rules)
        assert shown() == "other_rules"
    Replay.objects.filter(pk=replay.pk).update(rules=11)
    settings.MATCH_PLAYER_MAPS = ["tournament"]
    assert shown() == "other_map"
    client.logout()
    assert shown() == "closed"
    settings.MATCH_WATCHING_OPEN = True
    assert shown() == "other_map"
    settings.MATCH_WATCHING_OPEN = False
    client.force_login(watcher)
    revoke(watcher, WATCH_REPLAYS)
    assert shown() == "closed"


def test_the_list_is_narrowed_to_what_can_be_watched_here(client, replay, settings):
    settings.MATCH_PLAYER_RULES = [11]
    settings.MATCH_PLAYER_MAPS = ["tournament desert"]

    def listed(watchable):
        answer = client.get(api_path("matches:matches-list"), {"watchable": watchable})
        return [match["id"] for match in answer.json()["results"]]

    match = str(replay.match_id)
    assert (listed("true"), listed("false")) == ([match], [])
    for setting, value in (
        ("MATCH_WATCHING_OPEN", False),
        ("MATCH_PLAYER_RULES", [12]),
        ("MATCH_PLAYER_MAPS", ["another"]),
    ):
        before = getattr(settings, setting)
        setattr(settings, setting, value)
        assert (listed("true"), listed("false")) == ([], [match]), setting
        setattr(settings, setting, before)
    replay.delete()
    assert (listed("true"), listed("false")) == ([], [match])


def test_a_match_without_a_replay_cannot_be_watched(client, watcher, replay):
    replay.delete()
    assert client.get(api_path("matches:matches-detail", replay.match_id)).json()["watchable"] == "no"


@pytest.mark.parametrize(
    ("name", "kind"),
    [
        ("player/index.html", "text/html; charset=utf-8"),
        ("player/a.mjs", "text/javascript"),
        ("player/a.wasm", "application/wasm"),
        ("player/a.data", "application/octet-stream"),
        ("game/b", "application/octet-stream"),
    ],
)
def test_a_browser_runs_the_player_and_takes_the_rest_as_data(client, watcher, name, kind):
    assert _file(client, issue_watch_pass(watcher), name)["Content-Type"] == kind


def _file(client, token, name="a.pack"):
    return client.get(api_path("matches:game-files", token, name))


@pytest.mark.usefixtures("closed")
def test_a_pass_ends_with_its_time_the_feature_or_the_account(client, watcher, monkeypatch):
    token = issue_watch_pass(watcher)
    assert _file(client, token).status_code == 200

    now = time.time()
    monkeypatch.setattr(signing.time, "time", lambda: now + 601)
    assert _file(client, token).status_code == 403
    monkeypatch.undo()

    User.objects.filter(pk=watcher.pk).update(is_active=False)
    assert _file(client, token).status_code == 403
    User.objects.filter(pk=watcher.pk).update(is_active=True)

    assert _file(client, token).status_code == 200
    revoke(watcher, WATCH_REPLAYS)
    assert _file(client, token).status_code == 403


@pytest.fixture
def limits(monkeypatch):
    """The site's own limits, which tests run without; `limits(scope="2/hour")` lowers one."""
    monkeypatch.setattr(APIView, "throttle_classes", [import_string(name) for name in THROTTLE_CLASSES])

    def lower(**rates):
        for scope, rate in rates.items():
            monkeypatch.setitem(SimpleRateThrottle.THROTTLE_RATES, scope, rate)

    return lower


def test_a_whole_viewing_stays_under_the_limits_and_one_past_them_comes_back(client, replay, limits, monkeypatch):
    limits(anon="5/minute", writes="1/minute", game_files="600/hour")
    now = time.time()
    monkeypatch.setattr(SimpleRateThrottle, "timer", lambda self: now)
    # The first viewing with every jump, the most files measured, and a pass anew each eight minutes.
    token = ask(client, replay.match_id).json()["address"].split("/")[-2]
    assert {ask(client, replay.match_id).status_code for _ in range(4)} == {201}
    assert {_file(client, token).status_code for _ in range(600)} == {200}

    refused = _file(client, token)
    assert (refused.status_code, refused["Retry-After"]) == (429, "3600")
    # Nor does watching use up what reading pages may.
    assert client.get(api_path("matches:matches-list")).status_code == 200

    now += 3601
    monkeypatch.setattr(signing.time, "time", lambda: now)
    assert _file(client, issue_watch_pass(AnonymousUser())).status_code == 200


def test_addresses_are_counted_apart_and_a_forged_one_is_not_believed(client, replay, limits):
    limits(game_files="1/hour")
    token = issue_watch_pass(AnonymousUser())

    def read(address, **forged):
        path = api_path("matches:game-files", token, "a.pack")
        return client.get(path, headers={CLIENT_IP_HEADER: address, **forged}).status_code

    assert read("203.0.113.7") == 200
    assert read("203.0.113.7", **{"X-Forwarded-For": "198.51.100.1", "X-Real-IP": "198.51.100.1"}) == 429
    assert read("203.0.113.8") == 200


def test_one_account_reads_so_much_an_hour_however_many_passes_it_takes(client, watcher, monkeypatch):
    monkeypatch.setattr(GameFileViewSet, "throttle_classes", [ScopedRateThrottle])
    monkeypatch.setitem(SimpleRateThrottle.THROTTLE_RATES, "game_files", "2/hour")

    answers = [_file(client, issue_watch_pass(watcher)).status_code for _ in range(3)]
    assert answers == [200, 200, 429]


@pytest.mark.usefixtures("watcher")
def test_a_made_up_pass_opens_nothing_whoever_is_signed_in(client):
    for token in ("x", signing.dumps("x", salt="another")):
        assert _file(client, token).status_code == 403


@pytest.mark.parametrize("name", ["../secret", "a/../../secret", ".env", "a/.env", "a//b", "a%2f..%2fb", "a\\b", "a/"])
def test_no_name_leads_out_of_the_folder(client, watcher, name):
    address = api_path("matches:game-files", issue_watch_pass(watcher), "a").removesuffix("a")

    assert client.get(address + name).status_code == 404


def test_nothing_is_offered_without_the_game_files(client, replay, settings):
    settings.MATCH_PLAYER_RULES = []
    settings.MATCH_PLAYER_MAPS = ["tournament desert"]
    assert client.get(api_path("matches:matches-detail", replay.match_id)).json()["watchable"] == "no"
