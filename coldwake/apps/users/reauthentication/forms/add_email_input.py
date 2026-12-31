from allauth.headless.account.inputs import AddEmailInput as _AddEmailInput
from django.conf import settings
from django.core.exceptions import ValidationError
from django.utils.translation import gettext_lazy as _

from apps.users.temporary_emails import TEMPORARY_EMAIL, is_refused


NO_MAIL = ValidationError(
    _("This site can't send email yet, so an address can't be confirmed and none can be added."), code="no_mail"
)


class AddEmailInput(_AddEmailInput):
    def clean_email(self):
        if not settings.EMAIL_ENABLED:
            raise NO_MAIL
        if is_refused(self.cleaned_data["email"]):
            raise TEMPORARY_EMAIL
        return super().clean_email()
