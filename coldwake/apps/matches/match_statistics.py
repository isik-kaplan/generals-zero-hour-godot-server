"""What all matches together say. Worked out over every one of them, so kept for a while, not anew at each visit."""

from collections import Counter, defaultdict
from datetime import timedelta
from hashlib import sha256

from django.core.cache import cache
from django.db.models import Aggregate, Count, F, FloatField, Max, Q
from django.db.models.functions import Least, Lower, TruncDate, TruncWeek
from django.utils import timezone

from apps.matches.match_filters import Length, lasting
from apps.matches.models import Match, MatchPlayer
from apps.matches.sides import Side, side_of


KEPT_FOR = timedelta(minutes=10)
# Raised with every change to what is kept, so a new version never reads what an older one left behind.
SHAPE = 3
DAYS = 90
# Whole weeks, this one among them, as many as the days fill.
WEEKS = 13
# How far apart two bars of the lengths are, in turns: five minutes. The last bar holds all that lasted longer.
STEP = 5 * 60 * 30
STEPS = 13
# The most of each that is named, however many there are: a map's or a faction's name is a game's own word.
MOST = 200
BEST = 5


class Median(Aggregate):
    function = "PERCENTILE_CONT"
    template = "%(function)s(0.5) WITHIN GROUP (ORDER BY %(expressions)s)"
    output_field = FloatField()


def _kept(key, work_out):
    # A map's name may hold what a cache's key may not.
    return cache.get_or_set(
        f"matches:{sha256(f'{SHAPE}:{key}'.encode()).hexdigest()}", work_out, KEPT_FOR.total_seconds()
    )


def _shown():
    return Match.objects.exclude(status=Match.Status.WAITING).order_by()


def _decided_seats():
    """The seats people held, guests too, in matches somebody won: what a win rate is worked out from."""
    return MatchPlayer.objects.order_by().filter(
        computer=False, match__status=Match.Status.CONFIRMED, match__winning_team__isnull=False
    )


def _records(seats, *columns):
    return seats.values(*columns).annotate(played=Count("pk"), won=Count("pk", filter=Q(match__winning_team=F("team"))))


def _by_side(factions):
    played, won = Counter(), Counter()
    for row in factions:
        played[side_of(row["faction"])] += row["played"]
        won[side_of(row["faction"])] += row["won"]
    return [{"side": side.value, "played": played[side], "won": won[side]} for side in Side]


def _last_weeks():
    now = timezone.now()
    this = now.date() - timedelta(days=now.weekday())
    return [this - timedelta(weeks=ago) for ago in reversed(range(WEEKS))]


def matches_a_week(matches):
    """How many of these there were in each of the last weeks, by its Monday."""
    weeks = _last_weeks()
    rows = matches.filter(created_at__date__gte=weeks[0]).annotate(week=TruncWeek("created_at"))
    counted = {week.date(): count for week, count in rows.values_list("week").annotate(rows=Count("pk")).order_by()}
    return [{"week": week, "matches": counted.get(week, 0)} for week in weeks]


def _by_week():
    weeks = _last_weeks()
    rows = defaultdict(list)
    seats = _decided_seats().filter(match__created_at__date__gte=weeks[0])
    for row in _records(seats.annotate(week=TruncWeek("match__created_at")), "week", "faction"):
        rows[row["week"].date()].append(row)
    return [{"week": week, "sides": _by_side(rows[week])} for week in weeks]


def _by_minutes(shown):
    steps = dict(
        shown.annotate(step=Least(F("turns") / STEP, STEPS - 1)).values_list("step").annotate(rows=Count("pk"))
    )
    return [{"minutes": step * 5, "matches": steps.get(step, 0)} for step in range(STEPS)]


def _maps_played():
    # A match has a key of its own, so the map's can't be asked for by that name.
    rows = _shown().values(map_key=Lower("map")).annotate(name=Max("map"), matches=Count("pk"))
    return [
        {"key": row["map_key"], "name": row["name"], "matches": row["matches"]}
        for row in rows.order_by("-matches", "map_key")[:MOST]
    ]


def maps_played():
    """Every map with a match on it, the most played first."""
    return _kept("maps", _maps_played)


def statistics():
    return _kept("statistics", _statistics)


def _statistics():
    shown = _shown()
    since = timezone.now().date() - timedelta(days=DAYS - 1)
    a_day = dict(
        shown.filter(created_at__date__gte=since)
        .annotate(day=TruncDate("created_at"))
        .values_list("day")
        .annotate(rows=Count("pk"))
    )
    lengths = shown.aggregate(**{length.value: Count("pk", filter=lasting(length)) for length in Length})
    played = _records(_decided_seats(), "faction").order_by("-played", "faction")
    factions = [row for row in played if side_of(row["faction"])]
    return {
        **shown.aggregate(matches=Count("pk"), with_computers=Count("pk", filter=Q(with_computers=True))),
        "days": [
            {"day": day, "matches": a_day.get(day, 0)} for day in (since + timedelta(days=n) for n in range(DAYS))
        ],
        "formats": list(shown.values("format").annotate(matches=Count("pk")).order_by("-matches", "format")[:MOST]),
        "lengths": [{"length": length, "matches": matches} for length, matches in lengths.items()],
        "spread": _by_minutes(shown),
        "weeks": _by_week(),
        "sides": _by_side(factions),
        "factions": factions[:MOST],
    }


def map_statistics(key):
    """One map's, or None where nobody has played."""
    return _kept(f"map:{key}", lambda: _map_statistics(key))


def _map_statistics(key):
    on_it = {"map_name": key}
    matches = _shown().alias(map_name=Lower("map")).filter(**on_it)
    told = matches.aggregate(name=Max("map"), matches=Count("pk"), turns=Median("turns"))
    if not told["matches"]:
        return None
    seats = _decided_seats().alias(map_name=Lower("match__map")).filter(**on_it)
    people = seats.filter(user__is_active=True, user__username__isnull=False)
    return {
        **told,
        "key": key,
        "most_players": matches.annotate(seats=Count("players")).aggregate(most=Max("seats"))["most"],
        "sides": _by_side(_records(seats, "faction")),
        "weeks": matches_a_week(matches),
        "spread": _by_minutes(matches),
        "best": [
            {"id": row["user"], "username": row["user__username"], "played": row["played"], "won": row["won"]}
            for row in _records(people, "user", "user__username").order_by("-won", "played", "user__username")[:BEST]
        ],
    }
