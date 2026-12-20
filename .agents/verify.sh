#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# Fast verification gate for the Ledger repo (~30s):
# Type-checks, builds every static route, and runs Playwright checks at 375 and 1440 px.
npm --prefix "$ROOT/dashboard" run build
npm --prefix "$ROOT/dashboard" run check
