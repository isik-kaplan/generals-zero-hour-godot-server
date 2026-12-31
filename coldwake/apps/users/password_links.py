from allauth.account import app_settings
from allauth.account.adapter import get_adapter
from allauth.account.utils import user_pk_to_url_str

from apps.common.logging import PASSWORD_LINK_MADE, audit


def password_link(person, *, staff):
    """The link a reset mail would hold, made for `staff` to hand over: for somebody no mail reaches."""
    key = f"{user_pk_to_url_str(person)}-{app_settings.PASSWORD_RESET_TOKEN_GENERATOR().make_token(person)}"
    audit(PASSWORD_LINK_MADE, user=str(person.pk), staff=str(staff.pk))
    return get_adapter().get_reset_password_from_key_url(key)
