import posixpath

from allauth.account.adapter import DefaultAccountAdapter
from allauth.account.internal.stagekit import clear_login
from allauth.core import context as allauth_context
from django.conf import settings
from django.core.exceptions import PermissionDenied
from django.utils import translation
from isik.django.apps.notifications.kinds import raise_notice

from apps.common.client_ip import client_ip
from apps.common.email import mjml_template, text_template
from apps.common.language import saved_language
from apps.common.time_zones import written_in
from apps.documents.acceptances import accept_once_saved
from apps.notifications.kinds import ACCOUNT_CHANGED
from apps.users.age import remember_checked
from apps.users.login_policy import admits, admits_signing_in
from apps.users.models.site_settings import SiteSettings
from apps.users.reauthentication.proof import has_proven_who_they_are
from apps.users.tasks.account_mail import send_account_mail


class AccountAdapter(DefaultAccountAdapter):
    """Signup policy plus MJML-rendered account emails."""

    # Callers already pass the full "account/email/<flow>" prefix. A str, not a Path: the template
    # loader's cache misses on a Path.
    email_folder = ""

    def get_client_ip(self, request):
        """nginx's answer, not allauth's X-Forwarded-For reading, which would see the frontend's address."""
        ip = client_ip(request)
        if not ip:
            raise PermissionDenied("Unable to determine client IP address")
        return ip

    def authenticate(self, request, **credentials):
        # allauth returns a user its backend refused (to explain inactivity), which would bypass the policy.
        user = super().authenticate(request, **credentials)
        return user if user is None or admits(user, SiteSettings.current().login_policy) else None

    def pre_login(self, request, user, **kwargs):
        """Every way in passes here, a passkey too, which no backend's `authenticate` ever sees."""
        if user.is_active and not admits_signing_in(user):
            clear_login(request)
            return self.respond_user_inactive(request, user)
        return super().pre_login(request, user, **kwargs)

    def is_open_for_signup(self, request):
        """The site settings' answer. The social adapter asks this one too, so a provider can't open what this
        closes."""
        policy = SiteSettings.cached().signup_policy
        return policy == SiteSettings.SignupPolicy.OPEN

    def is_reauthentication_required(self, *, app, **kwargs):
        """Our proof answers allauth's own check, which counts no provider's proof and so would turn it away."""
        return super().is_reauthentication_required(app=app) and not has_proven_who_they_are(allauth_context.request)

    def populate_username(self, request, user):
        """Never invent a handle out of the name and the address: having none is allowed."""

    def save_user(self, request, user, form, commit=True):
        # A provider's signup comes through here too.
        checked_against = form.cleaned_data.get("age_checked_against")
        if checked_against:
            remember_checked(user, checked_against)
        user = super().save_user(request, user, form, commit=commit)
        accept_once_saved(user)
        return user

    # send_mail() gets no request; allauth's request ContextVar is the only way to reach it.
    def send_notification_mail(self, template_prefix, user, context=None, email=None):
        """allauth's own names nobody to send_mail, which needs them: for their language, their time and their inbox."""
        super().send_notification_mail(template_prefix, user, {**(context or {}), "user": user}, email)

    def send_mail(self, template_prefix, email, context):
        if settings.EMAIL_ENABLED:
            self.write_mail(template_prefix, email, context)
        user = context.get("user")
        variant = posixpath.basename(template_prefix)
        if user is not None and user.pk and variant in ACCOUNT_CHANGED.variants:
            raise_notice(ACCOUNT_CHANGED, variant=variant, snapshot={"user": str(user.pk)})

    def write_mail(self, template_prefix, email, context):
        request = allauth_context.request
        context = {**context, "email": email}
        prefix = f"{self.email_folder}{template_prefix}"
        # The active language is whoever triggered the send, not necessarily the recipient.
        with translation.override(saved_language(context.get("user")) or translation.get_language()):
            if "timestamp" in context:
                zone = getattr(context.get("user"), "time_zone", None)
                context["timestamp"] = written_in(zone, context["timestamp"])
            html_content = mjml_template(f"{prefix}/message.html", context, request)
            text_content = text_template(f"{prefix}/message.txt", context, request)
            subject = text_template(f"{prefix}/subject.txt", context, request).strip()
        user = context.get("user")
        # Rendered here, where the request is; sent by the worker so a hung SMTP host can't block the request.
        send_account_mail.delay(
            subject, text_content, html_content, email, prefix, str(user.pk) if user and user.pk else None
        )
