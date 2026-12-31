#!/usr/bin/env bash
# nginx's error log may name no visitor, and no address past its first word: mask_addresses.awk, against lines as nginx writes them.
set -euo pipefail
cd "$(dirname "$0")/../.."

masked="$(awk -f coldwake-server/mask_addresses.awk <<'LINES'
1 [error] openat() "/game-files/game/a.bin" failed (2: No such file or directory), client: 10.0.0.1, server: api.x, request: "GET /v0/game-files/SECRET:x/game/a.bin HTTP/1.1", upstream: "http://10.0.0.2:80/v0/game-files/SECRET:x/game/a.bin", host: "api.x"
2 [error] timed out, request: "GET /auth/reset/SECRET?next=https://x.test/SECRET HTTP/2.0", host: "x", referrer: "https://x.test/auth?key=SECRET"
3 [error] refused, request: "GET http://x.test/SECRETSECRETSECRETSECRETSECRET/a HTTP/1.1"
4 [info] client sent invalid request, client: 2001:db8::1, request: "GET /v0/a b/SECRET HTTP/1.1"
5 [notice] nothing to hide
LINES
)"
expected="$(cat <<'LINES'
1 [error] openat() "/game-files/game/a.bin" failed (2: No such file or directory), client: -, server: api.x, request: "GET /v0", upstream: "http://10.0.0.2:80/v0", host: "api.x"
2 [error] timed out, request: "GET /auth", host: "x", referrer: "https://x.test/auth"
3 [error] refused, request: "GET http://x.test/SECRETSECRETSECRETSECRET"
4 [info] client sent invalid request, client: -, request: "GET /v0"
5 [notice] nothing to hide
LINES
)"
if ! diff <(echo "$expected") <(echo "$masked"); then
    echo "error-log-check: mask_addresses.awk lets through what the log must not say." >&2
    exit 1
fi
