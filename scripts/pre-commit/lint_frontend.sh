#!/usr/bin/env bash
set -euo pipefail

# The workspace root, not apps/web, so packages/* are linted too.
cd coldwake-frontend
exec npm run lint
