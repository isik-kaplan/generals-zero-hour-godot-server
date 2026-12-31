"""Watching a replay in the browser needs the game's own files, which are not ours to publish. They stay in a folder on
the server that only nginx reads, and go to whoever may watch, under an address that works for minutes: another site
that links to them has a dead link soon. Who may is everybody, or holders of the feature (MATCHES__WATCHING_OPEN)."""

from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import AnonymousUser
from django.core import signing
from django.db import models
from django.db.models.functions import Lower
from isik.django.apps.features.resolution import has_feature

from apps.features.declarations import WATCH_REPLAYS


SALT = "matches.watch_pass"
# A replay is watched for longer than this: the page asks for another as this one runs out.
LIFETIME = timedelta(minutes=10)
# In a visitor's pass, where an account's holds its key: nothing of who it is.
VISITOR = ""


class Watchable(models.TextChoices):
    """Whether somebody may watch a match's replay here."""

    YES = "yes"
    OTHER_RULES = "other_rules"
    OTHER_MAP = "other_map"
    CLOSED = "closed"
    NO = "no"


def may_watch(user):
    return settings.MATCH_WATCHING_OPEN or (user.is_authenticated and has_feature(user, WATCH_REPLAYS))


def playable(matches):
    """Those whose replay there is a player and a map for."""
    return matches.alias(map_name=Lower("map")).filter(
        replay__rules__in=settings.MATCH_PLAYER_RULES, map_name__in=settings.MATCH_PLAYER_MAPS
    )


def issue_watch_pass(user):
    return signing.dumps(str(user.pk) if user.is_authenticated else VISITOR, salt=SALT)


def holder_of_pass(token):
    """Whose pass this is, or None for one that is made up, too old, or of a closed account."""
    try:
        user_id = signing.loads(token, salt=SALT, max_age=LIFETIME)
    except signing.BadSignature:
        return None
    if user_id == VISITOR:
        return AnonymousUser()
    return get_user_model().objects.filter(pk=user_id, is_active=True).first()
