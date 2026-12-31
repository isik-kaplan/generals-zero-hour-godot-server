from django.conf import settings
from django.db import models
from django.utils.translation import gettext_lazy as _

from apps.common.models.base import BaseModel
from apps.matches.elo import START


class Rating(BaseModel):
    """A player's rating in one kind of match, in a season or over all of them."""

    class Kind(models.TextChoices):
        QUICK_1V1 = "quick_1v1", "Quick match, one against one"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="ratings",
        related_query_name="ratings",
        verbose_name=_("player"),
        help_text=_("Whose rating it is."),
        db_comment="The account rated.",
    )
    kind = models.CharField(
        max_length=24,
        choices=Kind.choices,
        default=Kind.QUICK_1V1,
        verbose_name=_("kind"),
        help_text=_("The kind of match it is worked out from."),
        db_comment="Ratings of different kinds have nothing to do with each other.",
    )
    season = models.CharField(
        max_length=7,
        blank=True,
        verbose_name=_("season"),
        help_text=_("The quarter it counts for, such as 2027-Q1, or empty for the overall rating."),
        db_comment="Empty is the rating over all seasons.",
    )
    points = models.IntegerField(
        default=START,
        verbose_name=_("points"),
        help_text=_("The Elo rating."),
        db_comment="Moved only by apps.matches.reporting, for a confirmed rated match.",
    )
    wins = models.PositiveIntegerField(
        default=0,
        verbose_name=_("wins"),
        help_text=_("Rated matches won."),
        db_comment="Counted with points.",
    )
    losses = models.PositiveIntegerField(
        default=0,
        verbose_name=_("losses"),
        help_text=_("Rated matches lost."),
        db_comment="Counted with points.",
    )

    class Meta:
        db_table = "matches_rating"
        verbose_name = _("rating")
        verbose_name_plural = _("ratings")
        constraints = [models.UniqueConstraint(fields=["user", "kind", "season"], name="matches_rating_once")]
        indexes = [models.Index(fields=["kind", "season", "-points"], name="matches_rating_leaders")]
