from django.conf import settings
from django.db import models
from django.utils.translation import gettext_lazy as _

from apps.common.models.base import BaseModel


class MatchReport(BaseModel):
    """What one signed-in player's game said about a match. Kept as it came, so a dispute can be looked into."""

    match = models.ForeignKey(
        "matches.Match",
        on_delete=models.CASCADE,
        related_name="reports",
        related_query_name="reports",
        verbose_name=_("match"),
        help_text=_("The match reported."),
        db_comment="The match; its reports go with it.",
    )
    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="+",
        verbose_name=_("reporter"),
        help_text=_("Whose game sent it."),
        db_comment="A player of the match; one report each.",
    )
    claim = models.JSONField(
        verbose_name=_("claim"),
        help_text=_("The map, rules, players and winning team it named."),
        db_comment="Compared whole with the other reports of the match.",
    )
    turns = models.PositiveIntegerField(
        verbose_name=_("turns"),
        help_text=_("How many turns this game ran."),
        db_comment="May differ between reports: somebody who gives up sees fewer.",
    )
    decided_turn = models.PositiveIntegerField(
        null=True,
        blank=True,
        verbose_name=_("decided turn"),
        help_text=_("The turn the match was decided at for this game, or empty if it saw no end."),
        db_comment="Its last enemy gone or its own player leaving. May differ a little between reports.",
    )
    checksum = models.PositiveBigIntegerField(
        verbose_name=_("checksum"),
        help_text=_("The game state's checksum at its last turn."),
        db_comment="32 bits. Reports with the same turns must have the same one.",
    )
    statistics = models.JSONField(
        default=list,
        blank=True,
        verbose_name=_("statistics"),
        help_text=_("What each seat did: promotions, builders killed, income by the minute."),
        db_comment="As this game counted it. Shown and never compared or rated; empty if the game sent none.",
    )

    class Meta:
        db_table = "matches_match_report"
        verbose_name = _("match report")
        verbose_name_plural = _("match reports")
        constraints = [models.UniqueConstraint(fields=["match", "reporter"], name="matches_match_report_once")]
