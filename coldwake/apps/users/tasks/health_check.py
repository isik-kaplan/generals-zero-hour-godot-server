from celery import shared_task

from coldwake.celery_task import OnCommitTask


@shared_task(name="ping", base=OnCommitTask)
def ping():
    """Proves the Celery pipeline works end to end."""
    return "pong"
