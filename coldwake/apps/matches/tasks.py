from datetime import timedelta

from celery import shared_task
from django.utils import timezone
from isik.django.apps.tasks.declarations import NOTHING_DONE

from apps.common.logging import OLD_MATCHES_REMOVED, log
from apps.matches.models import Match
from apps.users.site_decides import keep_unrated_matches_days

from coldwake.celery_task import OnCommitTask


# A run deletes this many at most, each with its files; the next run goes on.
BATCH = 5000


@shared_task(name="remove_old_matches", base=OnCommitTask)
def remove_old_matches():
    """Matches that changed no rating, once they are old: rated ones are what the leaderboard rests on and stay."""
    days = keep_unrated_matches_days()
    if not days:
        return NOTHING_DONE
    old = Match.objects.filter(rated=False, created_at__lt=timezone.now() - timedelta(days=days))
    doomed = list(old.order_by("created_at").values_list("pk", flat=True)[:BATCH])
    Match.objects.filter(pk__in=doomed).delete()
    log(OLD_MATCHES_REMOVED, removed=len(doomed))
    return len(doomed) or NOTHING_DONE
