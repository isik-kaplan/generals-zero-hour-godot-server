# Social login

People sign up and in with Google, GitHub, Apple or any other provider allauth ships, or with a company's own identity
provider over OpenID Connect. They connect and disconnect providers on the profile's Connections tab.

## Switching it

`COLDWAKE__SOCIAL_LOGIN__ENABLED`, off by default, and
`COLDWAKE__SOCIAL_LOGIN__PROVIDERS`, the providers offered. Each needs its credentials:

```
COLDWAKE__SOCIAL_LOGIN__PROVIDERS=google,openid_connect:corp
COLDWAKE__OAUTH__GOOGLE__CLIENT_ID=...
COLDWAKE__OAUTH__GOOGLE__CLIENT_SECRET=...
COLDWAKE__OAUTH__CORP__CLIENT_ID=...
COLDWAKE__OAUTH__CORP__CLIENT_SECRET=...
COLDWAKE__OAUTH__CORP__SERVER_URL=https://id.example.com
COLDWAKE__OAUTH__CORP__NAME=Example
```

[SETUP.md](../SETUP.md#5-social-login-providers) has the redirect address to register with each. The rest is in
[settings](settings.md#social_login): `ONLY` turns passwords off, `ADMIN_ONLY` keeps a provider's button to the admin's
sign-in page, and `ICONS` gives a button its picture.

## A button's picture

Google, Apple, GitHub, Microsoft, Facebook, Slack, X and LinkedIn have theirs, in
`apps/web/src/components/app-auth/icons/brands.tsx`. For another, name a file or a URL:

```
COLDWAKE__SOCIAL_LOGIN__ICONS=corp=/icons/corp.svg
```

`/icons/corp.svg` is a file in `coldwake-frontend/apps/web/public/`.

## Watch out for

- A provider whose address matches an existing account doesn't sign in to it. The person signs in their usual way and
  connects it, so nobody takes an account over by an address.
- With `ONLY` on, a superuser still signs in to the admin with a password, so an outage at the provider locks nobody
  out for good.
- A first sign-in lands on a page asking for the names this project wants and showing the legal documents.
- Signing in again at a provider proves who somebody is only where it reports when it last asked them: see
  [sensitive actions](sensitive-actions.md).
