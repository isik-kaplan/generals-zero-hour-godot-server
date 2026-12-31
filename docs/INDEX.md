# How this project works

A page for each part of it: what it does for people, how it is switched, how to extend it, and what to watch out for.
Only what this project was generated with is here. [README.md](../README.md) starts it; [SETUP.md](../SETUP.md) is the
checklist before launch.

## Working on it

- [Developing](development.md): the conventions, the tests, and what the build refuses
- [Pages and screens](frontend.md): what the web app's pages are made of, and adding one
- [Settings](settings.md): every setting, its default, and which ones staff can change
- [The project's command](command-line.md)
- [Background jobs and scheduled tasks](background-jobs.md)
- [Languages](languages.md): translating, and choosing which are offered
- [Taking a newer template release](upgrading.md)

## Running it

- [TLS and proxies](tls.md)
- [Rate limits](rate-limits.md)
- [File storage](storage.md)
- [Backups](backups.md)
- [Logs, errors and health](observability.md)

## Signing in

- [Sensitive actions and locking sign-in down](sensitive-actions.md)
- [Two-factor authentication](two-factor.md)
- [Social login](social-login.md)
- [Signing in to other apps with this one](oauth-provider.md)

## Matches

- [Matches, ratings and replays](matches.md): what the game sends, what counts, and the match server

## Accounts

- [Downloading your data](data-export.md)
- [Deleting an account](account-deletion.md)
- [Unused accounts](inactive-accounts.md)
- [Minimum age](minimum-age.md): asking for a birth date
- [Temporary email addresses](temporary-emails.md): refusing them at signup
- [Notifications](notifications.md): the inbox, email and push
- [Activity log](activity-log.md): what happened to an account, and adding a part to it
- [Email that comes back](bounced-email.md): when notices stop going to an address
- [Features and settings](features.md): what people are granted, and what they choose

## The admin

- [The admin](admin.md)
- [Permissions](permissions.md)
- [Site settings](site-settings.md)
- [Bulk actions](bulk-actions.md)

## Content

- [Attachments and the rich text editor](attachments.md)
- [References in a text](references.md)
- [Legal documents](legal-documents.md)
- [Cookies, analytics and consent](cookies.md)

## Adding a page

Write `docs/<name>.md` in the same four parts, and add its line above. Short sentences, one real example, and nothing the
code doesn't have.
