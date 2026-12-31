from django.db import transaction
from django.db.models.signals import post_delete
from django.dispatch import receiver

from apps.matches.models import Replay, ReplayView


@receiver(post_delete, sender=Replay)
@receiver(post_delete, sender=ReplayView)
def delete_the_file(sender, instance, **kwargs):
    """Django leaves a deleted row's file behind."""
    storage, name = instance.file.storage, instance.file.name
    transaction.on_commit(lambda: storage.delete(name))
