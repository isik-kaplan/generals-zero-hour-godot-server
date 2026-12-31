# Setting up Coldwake

Everything to do after generating this project, in order. [docs/INDEX.md](docs/INDEX.md) explains how the pieces work;
this is the checklist.

- [ ] [Reach the app on its domain](#1-reach-the-app-on-its-domain)
- [ ] [Write `.env`](#2-write-env)
- [ ] [Sign in as the first superuser](#3-sign-in-as-the-first-superuser)
- [ ] [DNS and TLS](#4-dns-and-tls)
- [ ] [Social login providers](#5-social-login-providers) (optional)
- [ ] [Email, storage and error reporting](#6-email-storage-and-error-reporting)
- [ ] [Legal documents](#7-legal-documents)
- [ ] [Cookies and consent](#8-cookies-and-consent)

## 1. Reach the app on its domain

Session and CSRF cookies are shared across the app, `api.`, `admin.` and `auth.coldwake.personal.isik-kaplan.com`, so it needs a
real registrable domain and is never served at plain `localhost`. Locally, add to `/etc/hosts`:

```
127.0.0.1 coldwake.personal.isik-kaplan.com api.coldwake.personal.isik-kaplan.com admin.coldwake.personal.isik-kaplan.com auth.coldwake.personal.isik-kaplan.com
```

Then `docker compose build && docker compose up -d`, and open
`http://coldwake.personal.isik-kaplan.com`.

## 2. Write `.env`

Generation already ran `scripts/setup.sh` once. Without a terminal it copied `.env.example`, whose values work for
local development as they are. Rerun it whenever the checkout's purpose changes:

```
bash scripts/setup.sh
```

- **Local development** keeps `.env.example`'s values.
- **A real deployment** generates strong secrets (`SECRET_KEY`, `CREDENTIAL_KEY`, `FRONTEND_KEY`, the
  database, broker, cache and superuser
  passwords) and asks for the domain, SMTP, object storage, social login credentials and Sentry.

Every variable is described in [docs/settings.md](docs/settings.md). Keep `.env` out of version control.

## 3. Sign in as the first superuser

Every backend start runs `manage.py setup`, which creates a superuser from
`COLDWAKE__SETUP__SUPERUSER__*` when none exists yet. Locally that is `admin` /
`admin-change-me`; a deployment's `setup.sh` run prints a generated password once. Sign in at
`https://admin.coldwake.personal.isik-kaplan.com/` (or `http://` locally) and change the password straight away. Another one
can be made by hand with:

```
docker compose run --rm backend python manage.py createsuperuser
```

To make two-factor authentication required, for staff, everyone or a rule of your own, set
`COLDWAKE__MFA__REQUIRED` and, to give people time,
`COLDWAKE__MFA__REQUIRED_FROM` (see [two-factor authentication](docs/two-factor.md)). Set up your own
authenticator app or passkey first if the rule covers you.

## 4. DNS and TLS

`setup.sh` asks who terminates TLS (`COMPOSE_FILE`; [TLS and proxies](docs/tls.md) explains both).

**nginx terminates it.** Through the `certbot` service. Before the first `docker compose up -d` on a
server, point `coldwake.personal.isik-kaplan.com`, `api.`, `admin.` and `auth.coldwake.personal.isik-kaplan.com` at its public IP: Let's Encrypt's HTTP-01
challenge needs them resolving, and until it succeeds nginx serves a throwaway self-signed certificate. Ports `80` and
`443` must reach the host directly. `COLDWAKE__TLS__ACME_EMAIL` receives Let's Encrypt's expiry notices.

**A load balancer terminates it.** nginx serves plain HTTP behind it. Point the
four names (`coldwake.personal.isik-kaplan.com`, `api.`, `admin.`, `auth.`) at that proxy, have it forward to the `server` container
with `X-Forwarded-Proto` and `X-Forwarded-Host` set, and append to `X-Forwarded-For` rather than replace it.
`COLDWAKE__TRUSTED_PROXY_COUNT` counts the proxies (2 behind one load balancer, which
`setup.sh` writes). [TLS and proxies](docs/tls.md) explains why each of these matters, and how to get local HTTPS for
passkeys with `scripts/dev-tls.sh`.

## 5. Social login providers

Optional: with none configured, sign-in is email and password only. To offer some, list their allauth
provider ids in `COLDWAKE__SOCIAL_LOGIN__PROVIDERS`, e.g. `google,github`. The backend and the web
frontend both read it at startup, so adding one later is a change to `.env` and a restart, not to the
code. Startup refuses an id allauth doesn't ship.

Then register an OAuth application with each provider and put its credentials in `.env` (`setup.sh`
asks for both). A provider without credentials still shows its button, but its flow cannot complete.

- **Most providers**: `COLDWAKE__OAUTH__<ID>__CLIENT_ID` and `..._CLIENT_SECRET`, `<ID>` being the
  provider id upper-cased. Redirect URI: `https://auth.coldwake.personal.isik-kaplan.com/v0/provider-callback/<id>/login/callback/`.
- **OpenID Connect** (your own identity provider, or several): list each issuer as `openid_connect:<issuer>`,
  e.g. `openid_connect:corp`, lowercase. Its variables are named for the issuer, `..._OAUTH__CORP__CLIENT_ID`,
  `..._CLIENT_SECRET` and `..._SERVER_URL` (the issuer's URL), and `..._NAME` names its button. Redirect URI:
  `https://auth.coldwake.personal.isik-kaplan.com/v0/provider-callback/oidc/<issuer>/login/callback/`. The frontend has
  no brand icon for one;
  `COLDWAKE__SOCIAL_LOGIN__ICONS=corp=<url or path>` gives it one.

`COLDWAKE__SOCIAL_LOGIN__ADMIN_ONLY`
lists those whose button shows only on the admin's sign-in page, such as a company's own identity provider
beside the ones customers use. It decides where the button shows, nothing more: anybody with an account
connected to that provider still signs in through it.

`COLDWAKE__SOCIAL_LOGIN__ONLY=true` turns passwords off: no password login, signup, reset or
change, on the web or in the app (whose build reads `EXPO_PUBLIC_SOCIAL_LOGIN_ONLY`). Proving it is you before a
sensitive act takes a code emailed to a verified address instead. A superuser still signs in to the admin with a
password, and only there, so a provider outage never locks the deployment out. Turning it on later, an existing
account signs in only through a provider it already connected (Profile, Connections): an address match alone
connects nothing, by allauth's default.

Use `http://` in the redirect URI for a local stack without TLS. A first sign-in through a provider lands on a
"finish signing up" page, where the person gives the names this project asks for and sees the legal documents
they agree to.

### Other apps signing in with this one

The other direction, also optional: this project as an OAuth 2.0 / OpenID Connect provider, so other apps offer
"Sign in with Coldwake". Anybody signed in registers their own app, up to
`..._APPLICATIONS_PER_USER` (10), and `COLDWAKE__OAUTH_PROVIDER__MODE` decides what happens next
(this project was generated starting at **approval**):

- **off**: nothing of it is served.
- **approval**: a new app waits until a superuser approves it, in the admin's App approvals, and with it which of the
  permissions it asked for it may ask people for.
- **auto**: a new app is approved for everything it asks for the moment it is registered.

Any mode but off needs `COLDWAKE__OAUTH_PROVIDER__SIGNING_KEY`, the RSA key id_tokens are signed with
(`setup.sh` generates one). An app is pointed at the discovery document,
`https://auth.coldwake.personal.isik-kaplan.com/o/.well-known/openid-configuration`, and uses the authorization code flow with PKCE -
or, registered as a device, shows people a code to enter at `https://coldwake.personal.isik-kaplan.com/device`, the way a command
line signs in. Every person is asked once, on this project's own page, before an app sees anything, and can take that
back from their profile.

## 6. Email, storage and error reporting

- **Email.** With `DEBUG=true` mail is printed to the backend's log. A deployment needs
  `COLDWAKE__EMAIL__SMTP__*`, or verification and password reset links go nowhere. Without a mail server set
  `COLDWAKE__EMAIL__ENABLED=false`: accounts then open unproved, and a superuser makes links for a new password.
- **Object storage.** `setup.sh` asks where uploads go and sets `COLDWAKE__STORAGE__*` and
  `COMPOSE_PROFILES` to match. On disk, back up the `media` volume; in the bundled Garage, the
  `storage_data` volume; with a provider, create the bucket yourself.
- **Backups.** On from the first boot with `DEBUG` off, into this host's `backups` volume. `setup.sh` asks
  for a remote, which keeps a copy if the host is lost, and generates its passphrase: keep that passphrase
  somewhere besides this host, since the remote copy can't be read without it. See [backups](docs/backups.md).
- **Error reporting.** `COLDWAKE__SENTRY__DSN` (backend) and `NEXT_PUBLIC_SENTRY_DSN`
  (browser, read at build time) switch Sentry on; GlitchTip, or anything else that speaks Sentry's protocol, works the
  same. Neither sets a cookie.

## 7. Legal documents

Each legal document is served at `https://coldwake.personal.isik-kaplan.com/docs/legal/<slug>`. Every page's footer links them,
and every signup, by password or social login, is told that continuing means agreeing to them. No legal text ships:
you write it in the admin, at `https://admin.coldwake.personal.isik-kaplan.com/documents`.

**Which documents.** `coldwake/apps/documents/declarations.py` declares them, from the bake's
answer: one `LegalDocument` each, with its slug and its title. It is the one list the pages, the footer, the signup line
and the admin read, through the API. A document added there gets its row and its place in the admin after the next
`migrate`; one taken out loses its page, and its versions and who agreed to them stay.

**Writing and publishing.** Each document has numbered versions. A version is a draft until it is published, and can't
change after, so what somebody agreed to stays what they read. Start a draft (from a copy of the last published version,
if there is one), write its text in the editor for each language, or paste Markdown into the box under it, then publish.
An optional "in force from" date publishes a version ahead of when it applies. Writing them takes the
`documents:manage:legal` permission; staff can read every version. Until a version is published, a document's page says
it has not been added yet rather than failing.

Every published version can be downloaded from its page, as Markdown or plain text. Images go in from the editor's
toolbar; each is stored once, and a daily task deletes the ones no document shows any more.

Don't list the cookies in the privacy policy: link `/docs/storage`, which lists what the site really stores (see
the next step). Have every document reviewed by someone qualified before launch.

**What a signup records.** Each new account records which version of each document was in force, in which language,
and when: the person's page in the admin lists them. Accounts created while nothing is published record nothing, since
there was nothing to agree to.

## 8. Cookies and consent

What the site stores in a browser is listed at `/docs/storage`, which the footer links. Without Google Analytics, all
of it is needed for signing in or remembers a choice the visitor made, so there is no banner. With it, visitors are
asked first.

- To count visits, set `COLDWAKE__ANALYTICS__TOOL` and `COLDWAKE__ANALYTICS__SITE`, and
  `COLDWAKE__ANALYTICS__HOST` if you host the tool yourself.
- Name the tool, and Sentry if you use it, in your privacy policy, and check what your country asks for.
- With Google, turn off "Page changes based on browser history events" in the stream's enhanced measurement.

The e2e suite fails on a cookie or storage key the page leaves out. [Cookies, analytics and
consent](docs/cookies.md) says how it works, and what to do before adding anything else that needs consent.
