"""With and without a mail server: what a new account may do, and that nothing takes its address for proved."""

import pytest
from allauth.account.models import EmailAddress
from django.core import mail

from apps.users.models.user import User
from apps.users.site_decides import delete_inactive
from apps.users.tasks.unverified import never_verified
from apps.users.tests.conftest import PASSWORD, signup_names


NEW = {"email": "new@example.test", "password": PASSWORD}


@pytest.fixture
def no_mail(settings):
    settings.EMAIL_ENABLED = False
    settings.ACCOUNT_EMAIL_VERIFICATION = "none"
    settings.MFA_ALLOW_UNVERIFIED_EMAIL = True


def _signed_up(headless):
    return headless.call("POST", "account:signup", {**NEW, **signup_names("newcomer")})


@pytest.mark.django_db
def test_with_mail_an_account_waits_for_its_address(headless):
    assert _signed_up(headless).status_code == 401
    assert headless.call("GET", "account:current_session").status_code == 401


@pytest.mark.django_db
@pytest.mark.usefixtures("no_mail")
def test_without_mail_an_account_opens_at_once_and_its_address_stays_unproved(headless):
    assert _signed_up(headless).status_code == 200
    assert headless.call("GET", "account:current_session").status_code == 200

    assert not EmailAddress.objects.get(email=NEW["email"]).verified
    # Nor is it swept away as a signup nobody finished.
    assert not never_verified().exists()
    assert mail.outbox == []


@pytest.mark.django_db
@pytest.mark.usefixtures("no_mail")
def test_an_unproved_address_opens_nobody_else_s_account(headless):
    _signed_up(headless)
    headless.call("DELETE", "account:current_session")
    again = headless.call(
        "POST", "account:signup", {**NEW, "password": "a-different-password-1", **signup_names("thief")}
    )
    assert again.status_code == 400
    person = User.objects.get()
    assert (person.is_staff, person.is_superuser, person.check_password(PASSWORD)) == (False, False, True)


@pytest.mark.django_db
def test_once_mail_is_on_the_address_has_to_be_proved(headless, settings):
    settings.EMAIL_ENABLED, settings.ACCOUNT_EMAIL_VERIFICATION = False, "none"
    _signed_up(headless)
    headless.call("DELETE", "account:current_session")

    settings.EMAIL_ENABLED, settings.ACCOUNT_EMAIL_VERIFICATION = True, "mandatory"
    assert headless.call("POST", "account:login", {"email": NEW["email"], "password": PASSWORD}).status_code == 401


@pytest.mark.django_db
@pytest.mark.usefixtures("no_mail")
def test_what_would_send_mail_answers_without_one(headless, alice):
    assert headless.call("POST", "account:request_password_reset", {"email": alice.email}).status_code == 200
    assert mail.outbox == []


@pytest.mark.django_db
@pytest.mark.parametrize("on", [True, False])
def test_the_apps_are_told_whether_there_is_mail(headless, settings, on):
    settings.EMAIL_ENABLED = on
    assert headless.call("GET", "config").json()["data"]["account"]["sends_mail"] is on


@pytest.mark.django_db
@pytest.mark.usefixtures("no_mail")
def test_nobody_adds_an_address_they_cannot_prove(headless, signed_in):
    headless.prove()
    answer = headless.call("POST", "account:manage_email", {"email": "other@example.test"})
    assert (answer.status_code, answer.json()["errors"][0]["code"]) == (400, "no_mail")
    assert not EmailAddress.objects.filter(email="other@example.test").exists()


@pytest.mark.django_db
@pytest.mark.parametrize(("on", "offered"), [(True, ["set_password_by_email"]), (False, [])])
def test_a_password_by_mail_proves_nobody_without_mail(client, signed_in, settings, on, offered):
    settings.EMAIL_ENABLED = on
    signed_in.set_unusable_password()
    signed_in.save(update_fields=["password"])
    client.force_login(signed_in)
    assert [flow["id"] for flow in client.get("/v0/users/me/reauthentication/").json()] == offered


@pytest.mark.parametrize("on", [True, False])
def test_unused_accounts_go_only_where_their_people_can_be_warned(settings, on):
    settings.DELETE_INACTIVE, settings.EMAIL_ENABLED = True, on
    assert delete_inactive() is on
