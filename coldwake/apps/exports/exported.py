"""What a person's export holds, model by model (ISIK["DJANGO"]["EXPORTS"]["EXPORTED"]).

Fields are named, not left out, so one added later is in no export until somebody puts it here. Nobody else is ever
named: a row about two people says only what this one did. isik registers its own tables, and `manage.py check` refuses
a model with a key to the user that is registered nowhere.
"""

from allauth.mfa.models import Authenticator
from django.db.models import FileField
from django.db.models.fields.files import FieldFile
from django.utils.translation import gettext_lazy as _
from isik.django.apps.exports.registry import exported

from apps.attachments.models import Attachment
from apps.users.models.user import AGE_FIELDS, User


def factor(authenticator):
    """What it is called and when it was used. `data` holds the secret, but for a passkey's own name."""
    return {
        "type": authenticator.type,
        "name": authenticator.data.get("name") if authenticator.type == Authenticator.Type.WEBAUTHN else None,
        "created_at": authenticator.created_at,
        "last_used_at": authenticator.last_used_at,
    }


def access(token):
    return {
        "application": token.application.name,
        "scopes": token.scope.split(),
        "created_at": token.created,
        "expires_at": token.expires,
    }


def lasting_access(token):
    return {"application": token.application.name, "created_at": token.created, "revoked_at": token.revoked}


def acceptance(row):
    version = row.text.version
    return {
        "document": version.document.key,
        "version": version.label,
        "language": row.text.language,
        "accepted_at": row.accepted_at,
    }


def uploaded_by(person):
    """Only its history says who uploaded a file."""
    uploads = Attachment.pgh_event_model.objects.filter(pgh_label="insert", pgh_context__metadata__user=str(person.pk))
    return Attachment.objects.filter(pk__in=uploads.values("pgh_obj"))


def attachment_file(attachment):
    """Opened only as it is written, so many files are never open at once."""
    return [FieldFile(attachment, FileField(name="file", storage=attachment.file_storage), attachment.path)]


ACCOUNT = [
    "email",
    "username",
    "first_name",
    "last_name",
    "language",
    "is_active",
    "is_staff",
    "is_superuser",
]

exported(
    User,
    label=_("Your account"),
    fields=["id", *ACCOUNT, "created_at", "last_login", "last_used_on", "time_zone", "deletes_at", *AGE_FIELDS],
)
exported(
    User.pgh_event_model,
    via="pgh_obj",
    label=_("Your account's history"),
    fields=["pgh_created_at", "pgh_label", *ACCOUNT],
)
exported(
    "users.UserGroup",
    label=_("Your groups"),
    serialize=lambda row: {"group": row.group.name, "since": row.created_at},
)
exported(
    "users.UserPermission",
    label=_("Your permissions"),
    serialize=lambda row: {"permission": row.permission.codename, "since": row.created_at},
)
exported(
    "users.UserLabel",
    via="user",
    label=_("Labels on your account"),
    serialize=lambda row: {"label": row.label.name, "reason": row.label.reason, "since": row.created_at},
)

# What staff wrote to others, not about them.
exported("notifications.OneOffNotice", nothing=True)
exported("notifications.OneOffReceipt", label=_("What you were told once"), fields=["key", "created_at"])

exported("account.EmailAddress", label=_("Your email addresses"), fields=["email", "verified", "primary"])
exported(
    "socialaccount.SocialAccount",
    label=_("Accounts you sign in with"),
    fields=["provider", "uid", "date_joined", "last_login"],
)
exported("mfa.Authenticator", label=_("Your two-factor methods"), serialize=factor)
exported(
    "usersessions.UserSession",
    label=_("Where you are signed in"),
    fields=["ip", "user_agent", "created_at", "last_seen_at"],
)
exported("oauth2_provider.AccessToken", label=_("Applications using your account"), serialize=access)
exported("oauth2_provider.RefreshToken", label=_("Applications you let in"), serialize=lasting_access)
exported(
    "oauth_provider.Application",
    label=_("Applications you registered"),
    fields=[
        "name",
        "description",
        "client_id",
        "client_type",
        "authorization_grant_type",
        "redirect_uris",
        "approval",
        "created",
    ],
)
# Codes on their way to becoming one of the tokens above, gone within minutes, and what a token said of its person.
for model in ("Grant", "DeviceGrant", "IDToken"):
    exported(f"oauth2_provider.{model}", nothing=True)

exported("documents.Acceptance", label=_("Documents you agreed to"), serialize=acceptance)
exported(
    Attachment,
    rows=uploaded_by,
    label=_("Files you uploaded"),
    fields=["name", "alt", "content_type", "size", "created_at"],
    files=attachment_file,
)

exported(
    "matches.MatchPlayer",
    label=_("Matches you played"),
    serialize=lambda row: {
        "map": row.match.map,
        "status": row.match.status,
        "faction": row.faction,
        "team": row.team,
        "winning_team": row.match.winning_team,
        "rating_before": row.rating_before,
        "rating_after": row.rating_after,
        "reported_at": row.match.created_at,
    },
)
# The matches above say it; a report's claim also names the others.
exported("matches.MatchReport", nothing=True)
exported("matches.Rating", label=_("Your ratings"), fields=["season", "points", "wins", "losses"])
# The files name the other players too, and anybody can download them from the match's page.
exported("matches.Replay", label=_("Replays you uploaded"), fields=["size", "created_at"], files=lambda row: [])
exported("matches.ReplayView", label=_("How you saw your matches"), fields=["size", "created_at"])

# That a request was already answered, kept so that a retry isn't done twice.
exported("common.IdempotencyClaim", nothing=True)
