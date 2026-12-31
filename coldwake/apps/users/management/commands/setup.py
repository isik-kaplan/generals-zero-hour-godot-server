from allauth.account.models import EmailAddress
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.users.models.site_settings import SiteSettings
from apps.users.models.user import User
from apps.users.names import NameRequirement

from coldwake.config import CONFIG as config


class Command(BaseCommand):
    help = "Creates the first superuser from SETUP__SUPERUSER__* if none exists, and closes signup where SETUP says so."

    def handle(self, *args, **options):
        if User.objects.filter(is_superuser=True).exists():
            self.stdout.write("A superuser already exists, skipping.")
            return
        # Only where a handle is asked for at all, so the superuser looks like everybody else.
        asks_for_a_handle = "username" in NameRequirement.current().offered
        with transaction.atomic():
            user = User.objects.create_superuser(
                email=config.SETUP.SUPERUSER.EMAIL,
                password=config.SETUP.SUPERUSER.PASSWORD,
                username=(config.SETUP.SUPERUSER.USERNAME or None) if asks_for_a_handle else None,
            )
            # Without a verified address allauth would hold the sign-in for a confirmation mail first.
            EmailAddress.objects.create(user=user, email=user.email, verified=True, primary=True)
            if not config.SETUP.SIGNUP_OPEN and not SiteSettings.objects.exists():
                SiteSettings(signup_policy=SiteSettings.SignupPolicy.CLOSED).save()
        self.stdout.write(self.style.SUCCESS(f"Created superuser '{config.SETUP.SUPERUSER.EMAIL}'."))
