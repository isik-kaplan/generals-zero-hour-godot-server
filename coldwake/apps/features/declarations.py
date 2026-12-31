"""Every feature a person can be granted, every setting they choose within them, and who may force one. Named by
ISIK["DJANGO"]["FEATURES"]["SETTINGS"], so a setting's columns on UserOverrides come from here."""

from django.db import models
from django.utils.translation import gettext_lazy as _
from isik.django.apps.common.forcing import declare_force_source
from isik.django.apps.features.declarations import declare_feature, declare_setting

from apps.common.api.request_policies import RecentlyProvedWhoTheyAre


# What it opens is the game's own files (apps.matches.watching). Counts only while MATCHES__WATCHING_OPEN is off.
WATCH_REPLAYS = declare_feature(
    "watch_replays",
    label=_("Watch replays in the browser"),
    description=_("Play a match's replay on its page, while the site doesn't let everybody."),
)

STAFF = declare_force_source("staff", label=_("Staff"), shows_reason_to_holder=True)


declare_setting(
    "two_factor_required",
    models.BooleanField(),
    default=False,
    label=_("Require two-factor sign-in"),
    # Also holds the second-factor gate for them, whatever MFA__REQUIRED says.
    description=_(
        "While on, you must have an authenticator app or a passkey to use your account, and the last one can't be "
        "removed."
    ),
    request_policies=(RecentlyProvedWhoTheyAre,),
)
