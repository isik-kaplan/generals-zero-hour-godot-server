# Rate limits

Three layers, all counting against the same client, and all switched off together by
`COLDWAKE__RATE_LIMITS__ENABLED=false` (the e2e stack does):

- **nginx** refuses a flood before it reaches anything: `COLDWAKE__RATE_LIMITS__REQUESTS_PER_SECOND` per
  client (20 unless set), ten seconds' worth at once. The API's refusal is JSON in the throttles' own
  shape, with the CORS headers that let the page read it; a page's is a page. Static files are never
  counted.
- **allauth** limits signing in, signing up, password resets and the like, with its own defaults
  (`ACCOUNT_RATE_LIMITS`).
- **The API** (DRF) limits everyone signed out per address (`COLDWAKE__RATE_LIMITS__ANONYMOUS`,
  `120/minute`) and everyone signed in per account (`COLDWAKE__RATE_LIMITS__USER`, `600/minute`). A view
  that has to be stricter names a rate in `REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]` and says
  `throttle_scope = "<that name>"`, as entering a device's code does (`device_codes`). A refusal is a
  429 with `Retry-After` and `"code": "throttled"`.

**Who the client is** is worked out once, by nginx, and passed to the backend as `X-Client-Ip`
(`apps/common/client_ip.py`), which every limit and the request log read: the address
`COLDWAKE__TRUSTED_PROXY_COUNT` entries from the right of `X-Forwarded-For`. A page the frontend renders
fetches from the API as well, from the frontend's own address - so the frontend names the visitor it
renders for (`lib/visitor.ts`), and nginx believes it only alongside `COLDWAKE__FRONTEND_KEY`, a secret
the two share. nginx refuses to start without one. The frontend's own fetches are not counted by
nginx again, since the page load that made them already was. IPv6 addresses are counted per `/64`,
which one subscriber is handed whole.

**The counts** live in the default cache, which every process and container shares -
`COLDWAKE__CACHE__BACKEND` says which. `redis` is the `cache` service (the `redis` compose profile)
or a Redis elsewhere at `CACHE__HOST`; nothing in it outlives a restart that matters, counts start again.
`database` is a table in Postgres (`createcachetable`, run by `entrypoint.sh`): nothing more to run, but a
query per counted request, so a busy site wants Redis. Switching needs only the variable and the profile. A cache of
each process's own would let a caller make the limit's worth of requests to every uwsgi process in turn. The backend tests run on a cache of each process's own instead, which they clear
between tests; `apps/common/tests/test_cache.py` checks the configured one is shared.

**In the frontend**, a refused form says how long to wait. A page whose render the API refused goes to
`/too-many-requests`, which offers it again (`lib/tooManyRequests.ts`), rather than rendering what it
was refused as empty.

## A stricter limit for one view

Name the rate in `REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]` in `settings.py`, then the name on the view:

```python
class ReportViewSet(BaseModelViewSet):
    model = Report
    endpoint = "reports"
    throttle_scope = "reports"  # "reports": "10/minute" in settings.py
```

## Watching replays

The game's files have limits of their own, so a viewing never uses up what the rest of the site allows, nor the other way
round. A viewing takes 200 to 600 files at first and few the next time; a whole one with four jumps was measured at 306,
at most 87 in a second.

- nginx: 30 files a second for each client, 600 at once, 16 connections, 2 MB a second on each.
- The API: 6000 files and 200 passes an hour (`game_files`, `watch_passes`), for an account or, signed out, an address.
- Refused, the page asks again after `Retry-After`, up to its patience, then says so and plays on without the file.

nginx counts in memory alone. The API counts in the cache, by address for whoever is signed out, for an hour at most.

## Watch out for

- `COLDWAKE__TRUSTED_PROXY_COUNT` too low puts every visitor in one bucket. Too high lets a client pick its own address.
