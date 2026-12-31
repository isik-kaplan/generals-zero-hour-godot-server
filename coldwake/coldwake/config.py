from dotenv import load_dotenv
from isik.common.config import boolean, comma_separated_list, config, integer, string

from apps.common.set_variables import SetVariables


load_dotenv(verbose=True, override=False)

CONFIG = config(
    {
        "DEBUG": boolean(),
        "SECRET_KEY": string(),
        "CREDENTIAL_KEY": string(missing_default=""),
        # What people are shown the product is called: mails, the authenticator app, the API docs.
        "NAME": string(missing_default="Coldwake"),
        "DOMAIN": string(),
        # The ports browsers use, which docker-compose.yml publishes: links keep them when they are not 80 and 443.
        "HTTP_PORT": string(missing_default="80"),
        "HTTPS_PORT": string(missing_default="443"),
        # The commit the image was built from, a build argument: many commits share a version.
        "BUILD": string(missing_default="dev"),
        "DB": {
            "NAME": string(),
            "USER": string(),
            "PASSWORD": string(),
            "HOST": string(),
            "PORT": string(),
        },
        "BROKER": {
            "USER": string(),
            "PASSWORD": string(),
            "HOST": string(),
            "PORT": string(),
        },
        "WORKER": {
            # Tasks at once, each in a process of its own; 0 is one per CPU core.
            "CONCURRENCY": integer(missing_default=2),
        },
        "CACHE": {
            # redis or database: where rate limits count.
            "BACKEND": string(missing_default="database"),
            "HOST": string(missing_default=""),
            "PORT": string(missing_default="6379"),
            "PASSWORD": string(missing_default=""),
        },
        "STORAGE": {
            # disk (the media volume) or s3 (a bucket: the bundled Garage's, or a provider's).
            "BACKEND": string(missing_default="disk"),
            "BUCKET_NAME": string(missing_default=""),
            "ENDPOINT_URL": string(missing_default=""),
            "ACCESS_KEY_ID": string(missing_default=""),
            "SECRET_ACCESS_KEY": string(missing_default=""),
            "REGION_NAME": string(missing_default=""),
            # The provider's answer: Garage takes only "path", AWS is moving new buckets to "virtual".
            "ADDRESSING_STYLE": string(missing_default="path"),
        },
        "SETUP": {
            "SUPERUSER": {
                # Empty for no handle.
                "USERNAME": string(missing_default=""),
                "EMAIL": string(),
                "PASSWORD": string(),
            },
            # Whether a new site takes signups from its first start; after it, the admin's site settings say.
            "SIGNUP_OPEN": boolean(missing_default=True),
        },
        "RATE_LIMITS": {
            # Off only in e2e, which acts far faster than any person.
            "ENABLED": boolean(missing_default=True),
            # DRF rates: signed out per address, signed in per account.
            "ANONYMOUS": string(missing_default="240/minute"),
            "USER": string(missing_default="600/minute"),
            # Besides, whatever changes something: per account, or per address signed out.
            "WRITES": string(missing_default="30/minute"),
        },
        "LEGAL_DOCUMENTS": {
            # Off shows and asks agreement to no document; the versions written stay. The frontend reads it too.
            "ENABLED": boolean(missing_default=False),
        },
        "ATTACHMENTS": {
            # Off uploads, lists and serves nothing, and keeps every file. Legal documents on need it on.
            "ENABLED": boolean(missing_default=False),
        },
        "TOKENS": {
            # What every token handed out starts with, before what sort it is: acme in acme_pat_v1_...
            "PREFIX": string(missing_default="coldwake"),
        },
        "OAUTH_PROVIDER": {
            # off, approval (a superuser approves each app), auto, or site (the admin's site settings decide).
            "MODE": string(missing_default="approval"),
            # RSA private key as PEM; a literal \n stands for a line break.
            "SIGNING_KEY": string(missing_default=""),
            "APPLICATIONS_PER_USER": integer(missing_default=10),
        },
        "MATCHES": {
            # The Ed25519 private key that signs the match server's tickets: 32 bytes in base64. Empty issues none.
            "TICKET_KEY": string(missing_default=""),
            # Its public half, for the match server. Read by docker-compose.yml; empty, it knows only guests.
            "TICKET_PUBLIC_KEY": string(missing_default=""),
            # The match server's port, read by docker-compose.yml.
            "UDP_PORT": string(missing_default="8089"),
            # The server's folder with the game's own files, for watching replays in the browser. Read by
            # docker-compose.yml; empty, nobody can watch.
            "GAME_FILES": string(missing_default=""),
            # The rules numbers there is a browser player for in that folder, under player/<number>/.
            "PLAYER_RULES": comma_separated_list(missing_default=["11"]),
            # The maps whose files lie in it, by the names matches carry.
            "PLAYER_MAPS": comma_separated_list(missing_default=[]),
            # Whether everybody may watch replays here. Off, only accounts staff gave the feature.
            "WATCHING_OPEN": boolean(missing_default=True),
            # Whether replays and players' views are offered for download. Off until the game checks what it opens.
            "REPLAY_DOWNLOADS": boolean(missing_default=False),
            # Days a match that changed no rating is kept, with its replay; 0 keeps it for good. Or site.
            "KEEP_UNRATED_DAYS": string(missing_default="site"),
        },
        "SOCIAL_LOGIN": {
            # Off, no provider is offered or accepted, as if PROVIDERS were empty. The frontend reads it too.
            "ENABLED": boolean(missing_default=False),
            # The frontend reads the same variable. Credentials are OAUTH__<ID>__*.
            "PROVIDERS": comma_separated_list(missing_default=[]),
            # Nobody signs in with a password but a superuser, in the admin. The frontend reads it too.
            "ONLY": boolean(missing_default=False),
        },
        "APP_LINKS": {
            # The mobile app's Android signing certificates, comma-separated SHA-256 fingerprints: its passkeys are
            # accepted only from these. The website reads the same value for assetlinks.json.
            "ANDROID_CERT_SHA256": string(missing_default=""),
        },
        "MFA": {
            # Off hides two-factor and stops asking for it at sign-in; nobody's factors are deleted. The frontend
            # reads it too.
            "ENABLED": boolean(missing_default=True),
            # Who must have a second factor: off, superusers, staff, everyone, a dotted path to a rule of your own, or
            # site, which hands it, REQUIRED_FROM and PAUSE_TOKENS to the admin's site settings.
            "REQUIRED": string(missing_default="staff"),
            # YYYY-MM-DD: before it, people REQUIRED covers are reminded; from it, they must have one. Empty: now.
            "REQUIRED_FROM": string(missing_default=""),
            # On, the tokens of somebody who must have a second factor and has none answer 403 until they set one up.
            "PAUSE_TOKENS": boolean(missing_default=False),
        },
        "ACCOUNTS": {
            # erase or anonymize: what deleting an account does once its grace period is over.
            "DELETION": string(missing_default="anonymize"),
            # How long a person has to change their mind, by signing back in.
            "DELETION_AFTER_DAYS": integer(missing_default=14),
            # false, nobody deletes their own account; staff holding users:delete:user still can. site, the admin's
            # site settings decide it and the days above. The clients ask the API.
            "SELF_DELETION": string(missing_default="true"),
            # Days the mobile app stays signed in unused, renewed as it is used; 0 keeps it until they sign out. site,
            # the admin's site settings decide. A browser's session keeps Django's two weeks.
            "APP_SESSION_DAYS": string(missing_default="90"),
            "INACTIVE": {
                # Whether an account nobody has used for AFTER_DAYS is deleted: on, off, or site, which hands the days
                # over too. Its person is warned by mail WARNING_DAYS before, and using it calls the deletion off.
                "DELETE": string(missing_default="off"),
                "AFTER_DAYS": integer(missing_default=730),
                "WARNING_DAYS": integer(missing_default=30),
            },
            # The youngest somebody may be to have an account, by the birth date they give; 0 asks nobody. Or site.
            "MINIMUM_AGE": string(missing_default="0"),
            # Whether the mobile app asks its store for the person's age group where the law requires it: on, off, site.
            "STORE_AGE_CHECK": string(missing_default="off"),
            # Countries it asks in where the store can't say itself that a law applies. A lawyer's list, not ours.
            "STORE_AGE_REGIONS": comma_separated_list(missing_default=[]),
            # Whether an address on a domain staff list as temporary makes no account: on, off, or site.
            "REFUSE_TEMPORARY_EMAILS": string(missing_default="off"),
            # What a signup asks somebody to be called: one of apps/users/names.py's NameRequirement.
            "NAME_REQUIREMENT": string(missing_default="username_only"),
        },
        "LANGUAGES": {
            # Empty: every language this build ships. Else the codes people may see and pick, the default among them;
            # site, the admin's site settings pick them. The catalogs stay whole either way.
            "OFFERED": string(missing_default=""),
        },
        "DATA_EXPORT": {
            # Whether people may download their own data: on, off, or site, which hands the days over too.
            "ENABLED": string(missing_default="on"),
            # Days between one export and the next somebody may ask for, and days a finished one can be downloaded.
            "EVERY_DAYS": integer(missing_default=1),
            "KEEP_DAYS": integer(missing_default=7),
        },
        "SENTRY": {
            "DSN": string(missing_default=None),
            "TRACES_SAMPLE_RATE": string(missing_default="0"),
        },
        "LOGGING": {
            "FORMAT": string(missing_default="console"),
            # "non-2xx", "all" or "none".
            "REQUESTS": string(missing_default="non-2xx"),
            # A slow request is logged whatever it answered. Zero turns that off.
            "SLOW_REQUEST_MS": integer(missing_default=1000),
        },
        "EMAIL": {
            # Off while there is no mail server: nothing is sent, and an address is taken without being proved.
            "ENABLED": boolean(missing_default=True),
            # Only e2e sets it, forcing the provider despite DEBUG.
            "BACKEND": string(missing_default=""),
            "SMTP": {
                "HOST": string(),
                "PORT": string(),
                # Blank for a server that asks for neither.
                "USER": string(missing_default=""),
                "PASSWORD": string(missing_default=""),
                "USE_TLS": boolean(missing_default=True),
            },
            "DEFAULT_FROM": string(),
            # Emails refused without a clear reason before our notices skip the address; or site.
            "UNCLEAR_BOUNCES": string(missing_default="site"),
            # Who reports mail that came back later: an adapter isik has, or the path of the project's own.
            "BOUNCE_ADAPTER": string(missing_default="stalwart"),
            "BOUNCE_WEBHOOK_KEY": string(missing_default=""),
        },
        # Push is off until a service has credentials: see .env.example.
        "PUSH": {
            "APNS": {
                "TEAM_ID": string(missing_default=""),
                "KEY_ID": string(missing_default=""),
                "KEY": string(missing_default=""),
                "KEYS": {
                    environment: {"KEY_ID": string(missing_default=""), "KEY": string(missing_default="")}
                    for environment in ("SANDBOX", "PRODUCTION")
                },
                "TOPIC": string(missing_default="com.isikkaplan.personal.coldwake.mobile"),
            },
            "FCM": {
                "CREDENTIALS": string(missing_default=""),
            },
            "WEB": {
                "VAPID_KEY": string(missing_default=""),
                "SUBJECT": string(missing_default="https://coldwake.personal.isik-kaplan.com"),
            },
        },
    },
    prefix="COLDWAKE",
    environ=SetVariables(),
)
