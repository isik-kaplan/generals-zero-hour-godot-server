"""Deleting somebody takes their feature grants and settings with them, in the same transaction."""

import pytest
from isik.django.apps.features.operations import set_setting

from apps.features.models import UserOverrides
from apps.users.models.user import User


@pytest.mark.django_db
def test_deleting_a_person_erases_what_they_were_granted_and_set():
    user = User.objects.create_user(username="bob", email="bob@example.test")
    kept = User.objects.create_user(username="carol", email="carol@example.test")
    for holder in (user, kept):
        set_setting(holder, "two_factor_required", True)

    user.delete()

    assert not User.objects.filter(pk=user.pk).exists()
    assert list(UserOverrides.objects.values_list("holder", flat=True)) == [kept.pk]
