from django.db import models
from django.utils.translation import gettext_lazy as _

from apps.common.models.base import BaseModel


class MatchCourse(BaseModel):
    """What everybody had, all along a match: its replay played again by a game of ours, not what a player says."""

    replay = models.OneToOneField(
        "matches.Replay",
        on_delete=models.CASCADE,
        related_name="course",
        related_query_name="course",
        verbose_name=_("replay"),
        help_text=_("The replay it was worked out from."),
        db_comment="The replay; its course goes with it.",
    )
    steps = models.PositiveIntegerField(
        verbose_name=_("steps"),
        help_text=_("How long that replay was, in steps of the game."),
        db_comment="Other than the replay's own once a longer one took its place: the course is then out of date.",
    )
    content = models.JSONField(
        verbose_name=_("content"),
        help_text=_("Each seat's money, army, units and so on, every few seconds."),
        db_comment="As apps.matches.api.serializers.course checked it.",
    )

    class Meta:
        db_table = "matches_match_course"
        verbose_name = _("course of a match")
        verbose_name_plural = _("courses of matches")
