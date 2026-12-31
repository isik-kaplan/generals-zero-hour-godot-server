"""The players' games report each match. Only a match every signed-in player's game agrees on counts."""

import hashlib
from datetime import timedelta

from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from isik.django.drf.error_handling import refusal

from apps.matches.elo import points_won
from apps.matches.formats import format_of
from apps.matches.models import Match, MatchPlayer, MatchReport, Rating
from apps.matches.seasons import OVERALL, season_of


# After this a missing report no longer counts, so nobody settles an old match when it suits them.
OPEN_FOR = timedelta(hours=24)
# Whoever leaves before this turn, half a minute in, has not lost.
COUNTS_FROM = 30 * 30
# How many matches between the same two change their ratings within the time, so nobody climbs on one obliging friend.
SAME_TWO = 3
SAME_TWO_WITHIN = timedelta(hours=24)


def participants_of(user_ids):
    return hashlib.sha256(",".join(sorted(str(each) for each in user_ids)).encode()).hexdigest()


def agree(reports):
    """Whether these reports tell the same story. Lengths may differ, since who leaves sees less of the match, and two
    that ran equally long must have ended in the same state. Naming no winner is no objection to a longer report that
    names one: that game ended before it was decided."""
    checksums = {}
    for report in reports:
        if checksums.setdefault(report.turns, report.checksum) != report.checksum:
            return False
    if any({**report.claim, "winning_team": None} != {**reports[0].claim, "winning_team": None} for report in reports):
        return False
    deciding = [report for report in reports if report.claim["winning_team"] is not None]
    undecided = [report.turns for report in reports if report.claim["winning_team"] is None]
    if not deciding:
        return True
    named = {report.claim["winning_team"] for report in deciding}
    return len(named) == 1 and max(undecided, default=0) < min(report.turns for report in deciding)


def differences(reports):
    """In what reports that don't agree differ, by the names their claims use."""
    claims = [report.claim for report in reports]
    ended = {(report.turns, report.checksum) for report in reports}
    differing = [name for name in claims[0] if any(claim[name] != claims[0][name] for claim in claims)]
    return differing + ["checksum"] * (len({turns for turns, _ in ended}) < len(ended))


def lasted(reports):
    """Whether no report shows an end before a match counts. The earliest is taken: whoever stayed could name a later
    one."""
    decided = [report.decided_turn for report in reports if report.decided_turn is not None]
    return bool(decided) and min(*decided, *(report.turns for report in reports)) >= COUNTS_FROM


def winner_of(reports):
    """The team these reports, which agree, name as winner, or None."""
    return next((team for report in reports if (team := report.claim["winning_team"]) is not None), None)


@transaction.atomic
def report_match(
    reporter, *, key, map, rules, turns, checksum, winning_team, players, quick=False, decided_turn=None, statistics=()
):
    """Records `reporter`'s report, and settles the match once everybody it names has sent theirs. `players` are a
    MatchPlayer's fields, their users locked to accounts by the caller."""
    claim = {
        "map": map,
        "rules": rules,
        "winning_team": winning_team,
        "quick": quick,
        "players": [
            {**player, "user": str(player["user"].pk) if player["user"] else None}
            for player in sorted(players, key=lambda each: each["seat"])
        ],
    }
    user_ids = [player["user"].pk for player in players if player["user"]]
    match, made = Match.objects.get_or_create(
        key=key,
        participants=participants_of(user_ids),
        defaults={
            "map": map,
            "rules": rules,
            "turns": turns,
            "format": format_of(player["team"] for player in players),
            "quick": quick,
            "with_computers": any(player.get("computer") for player in players),
        },
    )
    if made:
        MatchPlayer.objects.bulk_create([MatchPlayer(match=match, **player) for player in players])
    # Two last reports at once would each miss the other's: one waits here for the other.
    match = Match.objects.select_for_update().get(pk=match.pk)

    earlier = match.reports.filter(reporter=reporter).first()
    if earlier is not None:
        if (earlier.claim, earlier.turns, earlier.checksum, earlier.decided_turn) == (
            claim,
            turns,
            checksum,
            decided_turn,
        ):
            return match
        raise refusal(_("You have already reported this match differently."), code="already_reported", status=409)
    if timezone.now() - match.created_at > OPEN_FOR:
        raise refusal(_("This match can no longer be reported."), code="too_late", status=409)
    MatchReport.objects.create(
        match=match,
        reporter=reporter,
        claim=claim,
        turns=turns,
        checksum=checksum,
        decided_turn=decided_turn,
        statistics=list(statistics),
    )

    reports = list(match.reports.all())
    if len(reports) == len(user_ids):
        _settle(match, reports)
    return match


def _settle(match, reports):
    match.turns = max(report.turns for report in reports)
    if agree(reports):
        match.status = Match.Status.CONFIRMED
        match.winning_team = winner_of(reports)
        match.rated = match.quick and lasted(reports) and _rate(match)
    else:
        match.status = Match.Status.DISPUTED
    match.save()


def _rate(match):
    """One against one between two signed-in players, with a winner; anything else changes no rating."""
    players = list(match.players.all())
    if len(players) != 2 or any(player.user_id is None for player in players) or match.winning_team is None:
        return False
    winner, loser = sorted(players, key=lambda player: player.team != match.winning_team)
    # Locks both players' ratings, so two matches of theirs ending together are counted one after the other.
    _ratings(OVERALL, winner.user_id, loser.user_id)
    if _rated_lately(match, winner, loser) >= SAME_TWO:
        return False
    for season in (OVERALL, season_of(match.created_at)):
        won, lost = _ratings(season, winner.user_id, loser.user_id)
        points = points_won(won.points, lost.points)
        if season == OVERALL:
            winner.rating_before, winner.rating_after = won.points, won.points + points
            loser.rating_before, loser.rating_after = lost.points, lost.points - points
        won.points += points
        won.wins += 1
        lost.points -= points
        lost.losses += 1
        Rating.objects.bulk_update([won, lost], ["points", "wins", "losses"])
    MatchPlayer.objects.bulk_update([winner, loser], ["rating_before", "rating_after"])
    return True


def _rated_lately(match, *players):
    theirs = Match.objects.filter(rated=True, created_at__gt=match.created_at - SAME_TWO_WITHIN)
    for player in players:
        theirs = theirs.filter(players__user=player.user_id)
    return theirs.count()


def _ratings(season, *user_ids):
    """Locked in one order whoever won, so two matches ending together count one after the other."""
    ordered = sorted(user_ids)
    Rating.objects.bulk_create(
        [Rating(user_id=each, kind=Rating.Kind.QUICK_1V1, season=season) for each in ordered], ignore_conflicts=True
    )
    rows = (
        Rating.objects.select_for_update()
        .filter(kind=Rating.Kind.QUICK_1V1, season=season, user_id__in=ordered)
        .order_by("user_id")
    )
    found = {row.user_id: row for row in rows}
    return [found[each] for each in user_ids]
