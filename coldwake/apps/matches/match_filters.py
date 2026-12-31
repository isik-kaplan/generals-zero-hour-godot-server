"""What a list of matches can be narrowed by."""

from django.contrib.auth import get_user_model
from django.db import models
from django.db.models import Exists, OuterRef, Q
from django.db.models.functions import Lower
from django.forms import MultipleChoiceField
from django_filters import rest_framework as filters
from isik.django.drf.filters import match_mode_filters

from apps.common.api.days import day_filters
from apps.matches.models import Match, MatchPlayer
from apps.matches.sides import Side, fights_for
from apps.matches.watching import may_watch, playable


TURNS_A_MINUTE = 30 * 60


class Length(models.TextChoices):
    UNDER_10 = "under_10", "Under 10 minutes"
    FROM_10 = "from_10", "10 to 20 minutes"
    FROM_20 = "from_20", "20 to 40 minutes"
    FROM_40 = "from_40", "40 minutes and more"


# From this minute on, up to the next one's.
MINUTES = {Length.UNDER_10: 0, Length.FROM_10: 10, Length.FROM_20: 20, Length.FROM_40: 40}


def lasting(length):
    """The condition on a match's length."""
    since = MINUTES[length]
    until = min((minute for minute in MINUTES.values() if minute > since), default=None)
    lasted = Q(turns__gte=since * TURNS_A_MINUTE)
    return lasted if until is None else lasted & Q(turns__lt=until * TURNS_A_MINUTE)


class Result(models.TextChoices):
    DECIDED = "decided", "Somebody won"
    UNDECIDED = "undecided", "Nobody won"
    DISPUTED = "disputed", "Disputed"
    WON = "won", "Won by the players asked for"
    LOST = "lost", "Lost by the players asked for"


class AnyWordsField(MultipleChoiceField):
    """Several words, whichever: what there is to choose from changes with every match."""

    def valid_value(self, value):
        return True


class SeveralFilter(filters.MultipleChoiceFilter):
    """Any of the words asked for, whatever their capitals."""

    field_class = AnyWordsField

    def filter(self, matches, words):
        return self.narrow(matches, [word.lower() for word in words]) if words else matches

    def narrow(self, matches, words):
        return matches.filter(**{f"{self.field_name}__in": words})


class MapFilter(SeveralFilter):
    def narrow(self, matches, words):
        return matches.alias(map_name=Lower("map")).filter(map_name__in=words)


class SideFilter(filters.ChoiceFilter):
    def filter(self, matches, side):
        if not side:
            return matches
        return matches.filter(Exists(MatchPlayer.objects.filter(fights_for(side), match=OuterRef("pk"))))


class LengthFilter(filters.ChoiceFilter):
    def filter(self, matches, length):
        return matches.filter(lasting(length)) if length else matches


class ResultFilter(filters.ChoiceFilter):
    def filter(self, matches, result):
        if not result:
            return matches
        if result == Result.DISPUTED:
            return matches.filter(status=Match.Status.DISPUTED)
        if result in (Result.DECIDED, Result.UNDECIDED):
            return matches.filter(status=Match.Status.CONFIRMED, winning_team__isnull=result == Result.UNDECIDED)
        on_the_team = Q(team=OuterRef("winning_team"))
        players = MatchPlayer.objects.filter(
            on_the_team if result == Result.WON else ~on_the_team,
            match=OuterRef("pk"),
            user__in=self.parent.form.cleaned_data["player"],
        )
        return matches.filter(Exists(players), winning_team__isnull=False)


class WatchableFilter(filters.BooleanFilter):
    def filter(self, matches, wanted):
        if wanted is None:
            return matches
        theirs = playable(matches) if may_watch(self.parent.request.user) else matches.none()
        return theirs if wanted else matches.exclude(pk__in=theirs.values("pk"))


MATCH_FILTERS = {
    **match_mode_filters(
        "player",
        field_name="players__user",
        queryset=get_user_model().objects.all(),
        help_text="Only matches these players were in.",
    ),
    "map": MapFilter(help_text="Only matches on these maps, by name, whatever its capitals."),
    # Not `format`, which the API reads as the kind of answer wanted.
    "formats": SeveralFilter(
        field_name="format", help_text="Only matches like these: 1v1, 1v2, 2v2v2, or ffa4 for four each on their own."
    ),
    "side": SideFilter(choices=Side.choices, help_text="Only matches somebody played this side in."),
    "result": ResultFilter(
        choices=Result.choices,
        help_text="How it ended. won and lost are the players' asked for with `player`, so without one there are none.",
    ),
    "length": LengthFilter(choices=Length.choices, help_text="How long it went."),
    "quick": filters.BooleanFilter(help_text="Only quick matches, or only those somebody hosted."),
    "rated": filters.BooleanFilter(help_text="Only matches that changed ratings, or only the others."),
    "with_computers": filters.BooleanFilter(help_text="Only matches a computer played in, or only those among people."),
    "watchable": WatchableFilter(help_text="Only the matches you can watch here, or only the others."),
    **day_filters("created_at"),
}
