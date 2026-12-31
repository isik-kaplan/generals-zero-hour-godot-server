"""Every on/off switch a deployment sets in its environment, drawn on and off: off, its routes are not found and
nothing it does happens; on, they answer."""

import pytest
from django.core.exceptions import ImproperlyConfigured
from django.db import transaction
from django.test import override_settings
from hypothesis import given
from hypothesis import strategies as st

from apps.common.links import api_path
from apps.users.models.user import User
from apps.users.social_login import social_login_only
from apps.users.tests.conftest import PASSWORD, Headless


def _staff(client, **fields):
    user = User.objects.create_user(
        username="staffer", email="staffer@example.test", password=PASSWORD, is_staff=True, is_superuser=True, **fields
    )
    client.force_login(user)
    return user


@pytest.mark.django_db
@given(on=st.booleans(), number=st.integers(min_value=1, max_value=3))
def test_the_legal_documents_answer_and_are_accepted_only_while_on(client, on, number):
    from apps.documents.acceptances import accept_documents_in_force
    from apps.documents.tests.conftest import published

    with transaction.atomic(), override_settings(LEGAL_DOCUMENTS_ENABLED=on):
        published(text="Kept.")
        person = User.objects.create_user(username="reader", email="reader@example.test")
        accept_documents_in_force(person)

        current = client.get(api_path("documents:documents-detail", "terms-of-service"))
        version = client.get(api_path("documents:documents-version", "terms-of-service", number))

        assert (current.status_code == 404) is not on
        assert version.status_code == (200 if on and number == 1 else 404)
        assert person.acceptances.count() == int(on)
        transaction.set_rollback(True)


@pytest.mark.django_db
@given(on=st.booleans(), only=st.booleans())
def test_signing_in_only_through_providers_needs_social_login_on(client, on, only):
    try:
        social_login_only(only, ["github"], False, enabled=on)
        started = True
    except ImproperlyConfigured:
        started = False
    assert started is (on or not only)
    with transaction.atomic(), override_settings(SOCIAL_LOGIN_ENABLED=on):
        _staff(client)
        assert (Headless(client).call("GET", "socialaccount:manage_providers").status_code == 404) is not on
        client.logout()
        transaction.set_rollback(True)
