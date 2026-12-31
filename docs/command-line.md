# The project's command

`bin/coldwake-server` runs the stack, the backend and the frontend from one name:
`bin/coldwake-server up`, `bin/coldwake-server migrate`, `bin/coldwake-server test web`,
`bin/coldwake-server restore --to "2026-12-20 14:05:00+00"`. `bin/coldwake-server help` lists every command;
any other word is a management command, run in the backend container. `bin/coldwake-server setup` offers
to link it into `~/.local/bin`, after which it is just `coldwake-server`.

| Command | What it does |
|---|---|
| `setup` | Writes `.env`, and offers to put the command on your `PATH` |
| `up`, `down`, `logs`, `status` | The stack; `down` keeps the data |
| `dev-tls` | [Local HTTPS](tls.md#local-https) |
| `migrate`, `shell`, `superuser` | Django's `migrate`, `shell` and `createsuperuser` |
| `db shell` | `psql` on the database |
| `backup now`, `backup list`, `restore` | [Backups](backups.md) |
| `web dev` | The web app's dev server |
| `version`, `version X.Y.Z` | Checks that every package carries one version, or releases a new one |
| `test backend`, `test web`, `test e2e` | The suites, as CI runs them |
| `lint` | The frontend's linters |

`DRY_RUN=1` before any of them prints what it would run and runs nothing.

## Adding a command

A command that belongs to the backend is a Django management command, in an app's `management/commands/`, and is there at
once under its own name. For anything else, add a case to `bin/coldwake-server`, and a line to its `usage`:

```bash
  psql-size) compose exec -T database sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "\l+"' ;;
```

Use `compose`, `in_dir` and `run`, as the others do, so `DRY_RUN` holds.

## Watch out for

- A word it doesn't know goes to `manage.py` in the running backend container, so a typo answers with Django's error.
- `restore` replaces the database, and asks first.
