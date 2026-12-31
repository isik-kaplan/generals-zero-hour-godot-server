# Coldwake

The website of Coldwake, an unofficial GPL engine for Command & Conquer Generals: Zero Hour: accounts, match results,
ratings and replays.

**EA has not endorsed and does not support this product.** Command & Conquer, Generals and Zero Hour are trademarks of
Electronic Arts Inc. No file, picture or sound of the game is in this project; whoever plays needs their own copy of it.
A site that shows the game's pictures or plays replays in the browser takes them from a folder its owner provides
([matches](docs/matches.md)).

The code is free software under the [GNU General Public License, version 3](LICENSE). Copyright (c) 2026 Isik Kaplan.

A Django API and its jobs, a Next.js web app with an admin, and the Docker Compose stack that runs them.

- **[SETUP.md](SETUP.md)**: everything to do before launch, in order.
- **[docs/INDEX.md](docs/INDEX.md)**: a page for each part, from [settings](docs/settings.md) to
  [notifications](docs/notifications.md).
- **[docs/development.md](docs/development.md)**: writing code here, and what the build holds it to.

## Start it

It is **not servable at plain `localhost`**: the session and CSRF cookies are shared across the app and its `api.`,
`admin.` and `auth.` subdomains, so they need a real registrable domain. Add to `/etc/hosts`:

```
127.0.0.1 coldwake.personal.isik-kaplan.com api.coldwake.personal.isik-kaplan.com admin.coldwake.personal.isik-kaplan.com auth.coldwake.personal.isik-kaplan.com
```

or point real DNS at these names if deploying instead. Then:

```
docker compose build
docker compose up -d
```

Two commands rather than `up -d --build`: `worker` and `scheduler` run `backend`'s image, and started before it is
built, compose may try to pull it instead.

Open `http://coldwake.personal.isik-kaplan.com`, and the admin at `http://admin.coldwake.personal.isik-kaplan.com`. For development the first superuser is
`admin` / `admin-change-me`, from `.env`.

To look at it on one computer without any DNS, set `COLDWAKE__DOMAIN=coldwake.localhost` and a free `COLDWAKE__HTTP_PORT` in
`.env`: every browser finds `*.localhost` by itself.

Generating the project wrote `.env` from `.env.example`, whose values work for local development. `bash scripts/setup.sh`
writes it again, for a real deployment too: it makes strong secrets and asks for the domain, mail, storage and the rest.

Nothing reloads code on its own: after changing the backend, run `docker compose restart backend worker scheduler`.

The stack is `database`, `backup`, `broker` (RabbitMQ), `backend`, `worker`, `scheduler`, `frontend` and `server`, the nginx in front of them.
Every request comes in through `server`.

The match server is not among them. It can run by itself, from the game's repository, or here: add `match-server` to
`COMPOSE_PROFILES` in `.env`, which opens UDP 8089.

## Deploy it

[SETUP.md](SETUP.md) is the general list; this project also needs:

- `bash scripts/setup.sh` for a new `.env`: its own secrets, the ticket key among them. With
  `COLDWAKE__DEBUG=false` the backend refuses to start on a secret of `.env.example`; with `true` it does not look.
- The four names of the domain, for http, behind the load balancer. For a match server in this stack, **UDP 8089** open in
  the firewall as well, since no load balancer passes it on.
- `coldwake/` beside `docker-compose.yml` while it runs: the backend's containers mount it.
- A real SMTP server: people confirm their address before they play. Without one, set `COLDWAKE__EMAIL__ENABLED=false`.
- Disk: about 80 KB a replay and less for a view. 1,000 people playing at once, two a match of 20 minutes, make
  1,500 matches an hour: about 120 MB of replays an hour, 2.9 GB a day. Unrated ones go after 90 days, rated ones stay.
- A backup of the uploads beside the one of the database, and the legal pages written before people sign up.
- After the first start, `manage.py match_ticket_public_key`: its answer is what the match server checks tickets with,
  `COLDWAKE__MATCHES__TICKET_PUBLIC_KEY` for one in this stack.

What the game sends and what counts is in [Matches, ratings and replays](docs/matches.md).

## Test it

```
docker compose up -d --wait database storage
bin/coldwake-server test backend
cd coldwake-frontend && npm install && npm run lint && npm run test
```

The frontend needs Node 24 (`nvm use` reads `.nvmrc`). The end-to-end suite and everything else are in
[development.md](docs/development.md#testing).

## The command

`bin/coldwake-server` runs the stack, the backend and the frontend from one name: `bin/coldwake-server up`,
`bin/coldwake-server migrate`, `bin/coldwake-server test web`. `bin/coldwake-server help` lists every
command, and any other word is a management command. See [the project's command](docs/command-line.md).

## Where things are

| Path | What it is |
|---|---|
| `coldwake/` | The backend: Django, one folder per app in `apps/`, `config.py` and `settings.py` in `coldwake/coldwake/` |
| `coldwake/properties/` | The backend's property tests |
| `coldwake-frontend/apps/web/` | The web app and the admin |
| `coldwake-frontend/packages/` | The API clients, generated and typed, and `brand`: the name and the icon |
| `coldwake-server/` | nginx |
| `e2e/` | The end-to-end suites and the stack they run against |
| `docs/`, `scripts/`, `bin/` | These pages, the project's scripts and its command |
| `.env.example` | Every setting, described; [docs/settings.md](docs/settings.md) is made from it |

## Keeping up with the template

`.template-version` says which release of the template this project came from. [Taking a newer one](docs/upgrading.md) is a
script and a merge.
