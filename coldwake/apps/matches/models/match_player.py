from django.conf import settings
from django.db import models
from django.utils.translation import gettext_lazy as _

from apps.common.models.base import BaseModel
from apps.matches.printable import validate_printable


class MatchPlayer(BaseModel):
    """One seat of a match: somebody signed in, a guest, or the computer."""

    match = models.ForeignKey(
        "matches.Match",
        on_delete=models.CASCADE,
        related_name="players",
        related_query_name="players",
        verbose_name=_("match"),
        help_text=_("The match."),
        db_comment="The match; its seats go with it.",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="+",
        verbose_name=_("player"),
        help_text=_("The signed-in player, or empty for a guest or the computer."),
        db_comment="Null for a guest or the computer. An anonymized account stays here, nameless.",
    )
    name = models.CharField(
        max_length=40,
        blank=True,
        validators=[validate_printable],
        verbose_name=_("name"),
        help_text=_("What a guest or a computer player was called. Proves nothing about who it was."),
        db_comment="Empty for a signed-in player, whose account has the name.",
    )
    computer = models.BooleanField(
        default=False,
        verbose_name=_("computer"),
        help_text=_("Whether the computer played this seat."),
        db_comment="Never true with a user.",
    )
    seat = models.PositiveSmallIntegerField(
        verbose_name=_("seat"),
        help_text=_("The place in the lobby, from 0."),
        db_comment="0 to 7, unique in the match.",
    )
    team = models.PositiveSmallIntegerField(
        verbose_name=_("team"),
        help_text=_("Players with the same number played together."),
        db_comment="0 to 7. Somebody without a team has a number of their own.",
    )
    faction = models.CharField(
        max_length=40,
        validators=[validate_printable],
        verbose_name=_("faction"),
        help_text=_("What they played, in the game's words."),
        db_comment="Free text from the game, never read by code.",
    )
    rating_before = models.IntegerField(
        null=True,
        blank=True,
        verbose_name=_("rating before"),
        help_text=_("Their overall rating before a rated match."),
        db_comment="Null unless the match is rated.",
    )
    rating_after = models.IntegerField(
        null=True,
        blank=True,
        verbose_name=_("rating after"),
        help_text=_("Their overall rating after a rated match."),
        db_comment="Null unless the match is rated.",
    )

    class Meta:
        db_table = "matches_match_player"
        verbose_name = _("match player")
        verbose_name_plural = _("match players")
        constraints = [
            models.UniqueConstraint(fields=["match", "seat"], name="matches_match_player_seat_once"),
            models.UniqueConstraint(fields=["match", "user"], name="matches_match_player_user_once"),
        ]
