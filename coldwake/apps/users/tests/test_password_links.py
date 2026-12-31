"""A superuser makes somebody a link that sets a new password, after proving who they are."""

import pytest

from apps.users.models.user import User
from apps.users.tests.conftest import PASSWORD


NEW = "another-horse-battery-staple"


def _url(person):
    return f"/v0/users/{person.pk}/password-link/"


@pytest.fixture
def superuser(signed_in):
    User.objects.filter(pk=signed_in.pk).update(is_superuser=True)
    return signed_in


@pytest.fixture
def bob(db):
    return User.objects.create_user(username="bob", email="bob@example.test", password=PASSWORD)


@pytest.mark.django_db
def test_the_link_sets_a_new_password_once_and_is_audited(client, superuser, headless, bob, audited):
    headless.prove()
    made = client.post(_url(bob))
    assert made.status_code == 200
    key = made.json()["url"].rsplit("/", 1)[1]
    assert ("password.link_made", str(bob.pk), str(superuser.pk)) in [
        (line["event"], line.get("user"), line.get("staff")) for line in audited
    ]
    bob.refresh_from_db()
    assert bob.check_password(PASSWORD)

    client.logout()
    for password, status in ((NEW, 401), (PASSWORD, 400)):
        answer = headless.call("POST", "account:reset_password", {"key": key, "password": password})
        assert answer.status_code == status
    bob.refresh_from_db()
    assert bob.check_password(NEW)


@pytest.mark.django_db
def test_making_one_asks_for_proof_first(client, superuser, bob):
    refused = client.post(_url(bob))
    assert (refused.status_code, refused["X-Reauthentication-Required"]) == (403, "1")


@pytest.mark.django_db
def test_only_a_superuser_makes_one_and_never_for_themselves(client, signed_in, headless, bob):
    User.objects.filter(pk=signed_in.pk).update(is_staff=True)
    headless.prove()
    assert client.post(_url(bob)).status_code == 403
    User.objects.filter(pk=signed_in.pk).update(is_superuser=True)
    own = client.post(_url(signed_in))
    assert (own.status_code, "url" in own.json()) == (400, False)
