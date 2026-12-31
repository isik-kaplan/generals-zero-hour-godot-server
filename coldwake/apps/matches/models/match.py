from django.db import models
from django.db.models import F, Q
from django.db.models.functions import Lower
from django.utils.translation import gettext_lazy as _

from apps.common.models.base import BaseModel


class Match(BaseModel):
    """A match as its players' games reported it. Only what every signed-in player's game agrees on counts."""

    class Status(models.TextChoices):
        WAITING = "waiting", "Waiting for reports"
        CONFIRMED = "confirmed", "Confirmed"
        DISPUTED = "disputed", "Disputed"

    key = models.UUIDField(
        verbose_name=_("key"),
        help_text=_("The number the game gave this match, the same for everybody in it."),
        db_comment="Made by the hosting game. Not unique alone: see participants.",
    )
    participants = models.CharField(
        max_length=64,
        verbose_name=_("participants"),
        help_text=_("Stands for the set of signed-in players this match names."),
        db_comment="SHA-256 of their sorted ids. With key it is unique, so nobody can touch a match not naming them.",
    )
    status = models.CharField(
        max_length=16,
        choices=Status.choices,
        default=Status.WAITING,
        verbose_name=_("status"),
        help_text=_("Whether the players' reports agree. Only a confirmed match counts."),
        db_comment="waiting until every signed-in player has reported, then confirmed or disputed for good.",
    )
    map = models.CharField(
        max_length=100,
        verbose_name=_("map"),
        help_text=_("The map's name."),
        db_comment="As the first report says; the others agree unless disputed.",
    )
    rules = models.CharField(
        max_length=200,
        blank=True,
        verbose_name=_("rules"),
        help_text=_("The match's rules in the game's words, such as the starting money."),
        db_comment="As the first report says. Free text from the game, never read by code.",
    )
    turns = models.PositiveIntegerField(
        verbose_name=_("turns"),
        help_text=_("How long it went, in turns of a thirtieth of a second."),
        db_comment="The longest report's: a player who leaves early has seen fewer.",
    )
    winning_team = models.PositiveSmallIntegerField(
        null=True,
        blank=True,
        verbose_name=_("winning team"),
        help_text=_("The team that won, or empty for no winner or a disputed match."),
        db_comment="A matches_match_player.team. Null until confirmed.",
    )
    format = models.CharField(
        max_length=24,
        verbose_name=_("format"),
        help_text=_("How many stood against how many: 1v1, 1v2, or ffa4 for four each on their own."),
        db_comment="Worked out from the seats' teams when the match is kept (formats.py).",
    )
    with_computers = models.BooleanField(
        default=False,
        verbose_name=_("with computers"),
        help_text=_("Whether a computer played in it."),
        db_comment="True if any of its seats is a computer's.",
    )
    quick = models.BooleanField(
        default=False,
        verbose_name=_("quick match"),
        help_text=_("Whether the game's own search brought the players together, and nobody hosted it."),
        db_comment="As the reports say; they agree on it unless disputed. Only these can be rated.",
    )
    rated = models.BooleanField(
        default=False,
        verbose_name=_("rated"),
        help_text=_("Whether it changed its players' ratings."),
        db_comment="Settled once, by apps.matches.reporting, which says what it takes.",
    )

    class Meta:
        db_table = "matches_match"
        verbose_name = _("match")
        verbose_name_plural = _("matches")
        constraints = [
            models.UniqueConstraint(fields=["key", "participants"], name="matches_match_key_participants_once")
        ]
        # Everything that lists matches leaves out the waiting ones and shows the newest first.
        indexes = [
            models.Index(fields=["-created_at"], name="matches_match_newest", condition=~Q(status="waiting")),
            models.Index(fields=["format", "-created_at"], name="matches_match_format", condition=~Q(status="waiting")),
            models.Index(
                Lower("map"), F("created_at").desc(), name="matches_match_map", condition=~Q(status="waiting")
            ),
        ]
