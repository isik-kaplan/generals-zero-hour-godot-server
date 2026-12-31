from uuid import uuid4

from django.conf import settings
from django.db import models
from django.utils.translation import gettext_lazy as _

from apps.common.models.base import BaseModel


class Replay(BaseModel):
    """The replay of a match, uploaded by a player's game. Untrusted: only its size, packed and not, and its first bytes
    are ever looked at here."""

    match = models.OneToOneField(
        "matches.Match",
        on_delete=models.CASCADE,
        related_name="replay",
        related_query_name="replay",
        verbose_name=_("match"),
        help_text=_("The match it shows."),
        db_comment="The match, which has one replay; it goes with it.",
    )
    uploader = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="+",
        verbose_name=_("uploader"),
        help_text=_("Whose game recorded it."),
        db_comment="A player who reported the match. For a day, a longer one of another player takes its place.",
    )
    file = models.FileField(
        upload_to="replays/",
        max_length=100,
        verbose_name=_("file"),
        help_text=_("The replay, packed with gzip."),
        db_comment="A name of our own making in the default storage; the uploaded name is never used.",
    )
    size = models.PositiveIntegerField(
        verbose_name=_("size"),
        help_text=_("Its size in bytes, packed."),
        db_comment="Counted from the upload, not taken from the client.",
    )

    steps = models.PositiveIntegerField(
        verbose_name=_("steps"),
        help_text=_("How long it is, in steps of the game."),
        db_comment="The file's own word. Whoever left first recorded less.",
    )
    rules = models.PositiveIntegerField(
        null=True,
        blank=True,
        verbose_name=_("rules"),
        help_text=_("The number of the game rules it was recorded with. Only a game with the same ones can play it."),
        db_comment="Null for the original game's format, which doesn't say.",
    )

    class Meta:
        db_table = "matches_replay"
        verbose_name = _("replay")
        verbose_name_plural = _("replays")

    @staticmethod
    def new_name():
        return uuid4().hex
