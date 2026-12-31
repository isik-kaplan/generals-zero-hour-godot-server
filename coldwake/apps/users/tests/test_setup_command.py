from io import StringIO

import pytest
from allauth.account.models import EmailAddress
from django.core.management import call_command

from apps.users.models.site_settings import SiteSettings
from apps.users.models.user import User
from apps.users.names import NameRequirement

from coldwake.config import CONFIG as config


def _setup_output():
    out = StringIO()
    call_command("setup", stdout=out)
    return out.getvalue().splitlines()


@pytest.mark.django_db
def test_setup_creates_a_superuser_when_none_exists():
    assert not User.objects.filter(is_superuser=True).exists()
    call_command("setup")
    assert User.objects.filter(is_superuser=True).exists()


@pytest.mark.django_db
@pytest.mark.parametrize("requirement", NameRequirement)
def test_setup_gives_the_superuser_a_handle_only_where_one_is_asked_for(settings, requirement):
    settings.NAME_REQUIREMENT = requirement
    call_command("setup")

    handle = config.SETUP.SUPERUSER.USERNAME if "username" in requirement.offered else None
    assert User.objects.get(is_superuser=True).username == handle


@pytest.mark.django_db
def test_setup_creates_a_superuser_with_the_configured_credentials():
    call_command("setup")

    user = User.objects.get(is_superuser=True)
    assert user.email == config.SETUP.SUPERUSER.EMAIL
    assert user.check_password(config.SETUP.SUPERUSER.PASSWORD)


@pytest.mark.django_db
def test_setup_confirms_the_configured_address_so_the_superuser_can_sign_in_to_the_app():
    call_command("setup")

    address = EmailAddress.objects.get(user__is_superuser=True)
    assert address.email == config.SETUP.SUPERUSER.EMAIL
    assert address.verified
    assert address.primary


@pytest.mark.django_db
def test_setup_prints_a_success_message_naming_the_address():
    assert _setup_output()[-1] == f"Created superuser '{config.SETUP.SUPERUSER.EMAIL}'."


@pytest.mark.django_db
def test_setup_is_a_noop_when_a_superuser_already_exists():
    User.objects.create_superuser(username="existing", email="existing@example.test", password="x")
    call_command("setup")
    assert User.objects.filter(is_superuser=True).count() == 1


@pytest.mark.django_db
def test_setup_prints_a_skip_message_when_a_superuser_already_exists():
    User.objects.create_superuser(username="existing", email="existing@example.test", password="x")
    assert _setup_output()[-1] == "A superuser already exists, skipping."


@pytest.mark.django_db
def test_setup_closes_signup_at_the_first_start_alone(monkeypatch):
    call_command("setup")
    assert SiteSettings.current().signup_policy == SiteSettings.SignupPolicy.OPEN

    User.objects.all().delete()
    monkeypatch.setattr(config.SETUP, "SIGNUP_OPEN", False)
    call_command("setup")
    assert SiteSettings.current().signup_policy == SiteSettings.SignupPolicy.CLOSED

    # Whoever opened it in the admin keeps it open, whatever starts again.
    SiteSettings.objects.update(signup_policy=SiteSettings.SignupPolicy.OPEN)
    User.objects.all().delete()
    call_command("setup")
    assert SiteSettings.current().signup_policy == SiteSettings.SignupPolicy.OPEN
