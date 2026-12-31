from uuid import uuid4

from django.conf import settings
from django.db import models
from django.utils.translation import gettext_lazy as _

from apps.common.models.base import BaseModel


class ReplayView(BaseModel):
    """What one player saw and did: their camera, mouse and clicks, uploaded by their own game. Untrusted, like the
    replay it belongs to."""

    replay = models.ForeignKey(
        "matches.Replay",
        on_delete=models.CASCADE,
        related_name="views",
        related_query_name="views",
        verbose_name=_("replay"),
        help_text=_("The replay it is watched with."),
        db_comment="The replay; its views go with it.",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="+",
        verbose_name=_("player"),
        help_text=_("Whose view it is."),
        db_comment="Always the uploader: nobody else's game may send it.",
    )
    file = models.FileField(
        upload_to="replays/",
        max_length=100,
        verbose_name=_("file"),
        help_text=_("The view, packed with gzip."),
        db_comment="A name of our own making in the default storage; the uploaded name is never used.",
    )
    size = models.PositiveIntegerField(
        verbose_name=_("size"),
        help_text=_("Its size in bytes, packed."),
        db_comment="Counted from the upload, not taken from the client.",
    )

    class Meta:
        db_table = "matches_replay_view"
        verbose_name = _("player's view")
        verbose_name_plural = _("players' views")
        constraints = [models.UniqueConstraint(fields=["replay", "user"], name="matches_replay_view_once")]

    @staticmethod
    def new_name():
        return uuid4().hex
