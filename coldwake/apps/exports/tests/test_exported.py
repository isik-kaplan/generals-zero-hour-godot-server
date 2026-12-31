"""What a copy holds of a person, topic by topic, and what it must never hold: a secret, or somebody else."""

import json
from datetime import timedelta
from types import SimpleNamespace

import pytest
from allauth.mfa.models import Authenticator
from allauth.socialaccount.models import SocialAccount
from allauth.usersessions.models import UserSession
from django.contrib.auth.models import Permission as PermissionRow
from django.core.files.base import ContentFile
from django.core.files.storage import InMemoryStorage, default_storage
from django.core.serializers.json import DjangoJSONEncoder
from django.utils import timezone
from isik.django.apps.exports import registry
from isik.django.apps.exports.checks import export_problems
from isik.django.apps.exports.exporting import build_export, request_export
from oauth2_provider.models import (
    get_access_token_model,
    get_application_model,
    get_device_grant_model,
    get_grant_model,
    get_id_token_model,
    get_refresh_token_model,
)

from apps.attachments.models import Attachment
from apps.documents.models import Acceptance
from apps.documents.tests.conftest import published
from apps.exports.exported import attachment_file
from apps.exports.tests.conftest import read
from apps.users.models.group import Group
from apps.users.permissions import Permission


def copy_of(person):
    """The zip as they would download it."""
    return read(build_export(request_export(person).pk))


def moment(value):
    """As the copy writes a time."""
    return json.loads(json.dumps(value, cls=DjangoJSONEncoder))


def test_every_model_with_a_key_to_a_person_is_decided_on_and_no_secret_unseen():
    assert export_problems() == []


def test_what_holds_nothing_of_theirs_is_said_to():
    nothing = {label for label, registered in registry.exports.items() if registered.nothing}

    assert nothing == {
        "common.IdempotencyClaim",
        "exports.DataExport",
        "matches.MatchReport",
        "notifications.OneOffNotice",
        "oauth2_provider.DeviceGrant",
        "oauth2_provider.Grant",
        "oauth2_provider.IDToken",
        "references.ReferenceUse",
    }


def test_each_topic_has_a_heading_of_its_own_in_plain_words():
    said = {name: str(each.heading) for name, each in registry.exports.items() if name.split(".")[0] != "features"}
    projects = {name: said[name] for name in said if registry.exports[name].label and not name.startswith("notif")}

    assert projects == {
        "users.User": "Your account",
        "users.UserEvent": "Your account's history",
        "users.UserGroup": "Your groups",
        "users.UserPermission": "Your permissions",
        "users.UserLabel": "Labels on your account",
        "account.EmailAddress": "Your email addresses",
        "socialaccount.SocialAccount": "Accounts you sign in with",
        "mfa.Authenticator": "Your two-factor methods",
        "usersessions.UserSession": "Where you are signed in",
        "oauth2_provider.AccessToken": "Applications using your account",
        "oauth2_provider.RefreshToken": "Applications you let in",
        "oauth_provider.Application": "Applications you registered",
        "documents.Acceptance": "Documents you agreed to",
        "attachments.Attachment": "Files you uploaded",
        "matches.MatchPlayer": "Matches you played",
        "matches.Rating": "Your ratings",
        "matches.Replay": "Replays you uploaded",
        "matches.ReplayView": "How you saw your matches",
    }


@pytest.mark.django_db
def test_their_account_its_history_and_their_rights(alice, bob):
    alice.first_name = "Alice"
    alice.save()
    editors = Group.objects.create(name="Editors")
    alice.groups.add(editors)
    alice.user_permissions.add(PermissionRow.objects.get(codename=Permission.USERS_MANAGE_USER))
    bob.groups.add(editors)
    alice.refresh_from_db()

    names, topics, everything = copy_of(alice)

    account = {
        "email": "alice@example.test",
        "username": "alice",
        "first_name": "Alice",
        "last_name": "",
        "language": "",
        "is_active": True,
        "is_staff": False,
        "is_superuser": False,
    }
    assert topics["users.user"] == [
        {
            "id": str(alice.pk),
            **account,
            "created_at": moment(alice.created_at),
            "last_login": None,
            "last_used_on": alice.last_used_on.isoformat(),
            "time_zone": "",
            "deletes_at": None,
            "age_checked_on": None,
            "age_checked_against": None,
            "age_asked_from": None,
        }
    ]
    history = topics["users.userevent"]
    assert {event["pgh_label"] for event in history} == {"insert", "update"}
    # Not by their times: a test's own transaction gives every event the same one.
    assert account in [{key: event[key] for key in account} for event in history if event["pgh_label"] == "update"]
    assert all(set(event) == {"pgh_created_at", "pgh_label", *account} for event in history)
    membership = alice.groups.through.objects.get(user=alice)
    assert topics["users.usergroup"] == [{"group": "Editors", "since": moment(membership.created_at)}]
    (right,) = topics["users.userpermission"]
    assert (right["permission"], set(right)) == ("users:manage:user", {"permission", "since"})
    assert topics["account.emailaddress"] == [{"email": "alice@example.test", "verified": True, "primary": True}]
    assert "index.html" in names
    assert alice.password.encode() not in everything
    assert str(alice.session_epoch).encode() not in everything
    assert b"bob" not in everything


@pytest.mark.django_db
def test_how_they_sign_in_without_what_would_sign_somebody_in(alice):
    now = timezone.now()
    linked = SocialAccount.objects.create(
        user=alice, provider="google", uid="g-1", extra_data={"access_token": "S3CRET"}
    )
    app = Authenticator.objects.create(user=alice, type="totp", data={"secret": "S3CRET"}, last_used_at=now)
    key = Authenticator.objects.create(user=alice, type="webauthn", data={"name": "Phone", "credential": "S3CRET"})
    codes = Authenticator.objects.create(user=alice, type="recovery_codes", data={"seed": "S3CRET", "name": "S3CRET"})
    here = UserSession.objects.create(
        user=alice, ip="192.0.2.1", user_agent="Firefox", session_key="S3CRET", last_seen_at=now
    )

    _, topics, everything = copy_of(alice)

    assert topics["socialaccount.socialaccount"] == [
        {
            "provider": "google",
            "uid": "g-1",
            "date_joined": moment(linked.date_joined),
            "last_login": moment(linked.last_login),
        }
    ]
    assert topics["mfa.authenticator"] == [
        {"type": "totp", "name": None, "created_at": moment(app.created_at), "last_used_at": moment(now)},
        {"type": "webauthn", "name": "Phone", "created_at": moment(key.created_at), "last_used_at": None},
        {"type": "recovery_codes", "name": None, "created_at": moment(codes.created_at), "last_used_at": None},
    ]
    assert topics["usersessions.usersession"] == [
        {
            "ip": "192.0.2.1",
            "user_agent": "Firefox",
            "created_at": moment(here.created_at),
            "last_seen_at": moment(here.last_seen_at),
        }
    ]
    assert b"S3CRET" not in everything


@pytest.mark.django_db
def test_the_applications_they_let_in_and_those_they_registered(alice, bob):
    fields = {"client_type": "confidential", "authorization_grant_type": "authorization-code"}
    make = get_application_model().objects.create
    registered = make(user=alice, name="Notes", description="Takes notes", redirect_uris="https://n.test/", **fields)
    other = make(user=bob, name="Calendar", **fields)
    later = timezone.now() + timedelta(hours=1)
    access = get_access_token_model().objects.create(
        user=alice, application=other, token="S3CRET-A", scope="read write", expires=later
    )
    refresh = get_refresh_token_model().objects.create(
        user=alice, application=other, token="S3CRET-R", access_token=access
    )
    get_grant_model().objects.create(user=alice, application=other, code="S3CRET-C", expires=later, scope="read")
    get_id_token_model().objects.create(user=alice, application=other, expires=later, scope="read")
    get_device_grant_model().objects.create(
        user=alice, device_code="S3CRET-D", user_code="S3CRET-U", client_id=other.client_id, expires=later
    )

    _, topics, everything = copy_of(alice)

    assert topics["oauth2_provider.accesstoken"] == [
        {
            "application": "Calendar",
            "scopes": ["read", "write"],
            "created_at": moment(access.created),
            "expires_at": moment(later),
        }
    ]
    assert topics["oauth2_provider.refreshtoken"] == [
        {"application": "Calendar", "created_at": moment(refresh.created), "revoked_at": None}
    ]
    assert topics["oauth_provider.application"] == [
        {
            "name": "Notes",
            "description": "Takes notes",
            "client_id": registered.client_id,
            "client_type": "confidential",
            "authorization_grant_type": "authorization-code",
            "redirect_uris": "https://n.test/",
            "approval": "pending",
            "created": moment(registered.created),
        }
    ]
    assert b"S3CRET" not in everything
    assert registered.client_secret.encode() not in everything


@pytest.mark.django_db
def test_what_they_agreed_to_and_when(alice, bob):
    text = published(key="terms-of-service", label="7").texts.get()
    agreed = Acceptance.objects.create(user=alice, text=text)
    Acceptance.objects.create(user=bob, text=text)

    _, topics, _ = copy_of(alice)

    assert topics["documents.acceptance"] == [
        {
            "document": "terms-of-service",
            "version": "7",
            "language": "en",
            "accepted_at": moment(agreed.accepted_at),
        }
    ]


def test_an_uploads_file_is_read_from_where_that_one_is_kept():
    kept = InMemoryStorage()
    upload = SimpleNamespace(file_storage=kept, path="attachments/a.png")

    (file,) = attachment_file(upload)

    assert (file.instance, file.storage, file.name) == (upload, kept, "attachments/a.png")


@pytest.mark.django_db
def test_the_files_they_uploaded_and_nobody_elses(alice, bob):
    import pghistory

    def upload(name, **context):
        with pghistory.context(**context):
            path = default_storage.save(f"attachments/{name}", ContentFile(name.encode()))
            return Attachment.objects.create(
                name=name, alt="A dot", storage="default", path=path, content_type="image/png", size=len(name)
            )

    own = upload("own.png", user=str(alice.pk))
    upload("bobs.png", user=str(bob.pk))
    # Renaming somebody else's file makes it nobody's upload.
    renamed = upload("other.png", user=str(bob.pk))
    with pghistory.context(user=str(alice.pk)):
        renamed.name = "renamed.png"
        renamed.save()

    names, topics, everything = copy_of(alice)

    assert topics["attachments.attachment"] == [
        {
            "name": "own.png",
            "alt": "A dot",
            "content_type": "image/png",
            "size": 7,
            "created_at": moment(own.created_at),
        }
    ]
    assert [name for name in names if name.startswith("files/")] == [
        f"files/attachments.attachment/{own.pk}/file/own.png"
    ]
    assert b"bobs.png" not in everything
