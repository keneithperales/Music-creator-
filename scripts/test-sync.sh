#!/usr/bin/env bash
# Runs the core tests, including the two-device sync tests, against the local
# Supabase stack (start it with `npm run db:start`). Keys come from the running stack.
set -euo pipefail
eval "$(npx supabase status -o env 2>/dev/null | grep -E '^(API_URL|PUBLISHABLE_KEY|SECRET_KEY)=')"
if [ -z "${API_URL:-}" ]; then
  echo "Local Supabase isn't running. Start it with: npm run db:start" >&2
  exit 1
fi
SUPABASE_TEST_URL="$API_URL" SUPABASE_TEST_PUBLISHABLE_KEY="$PUBLISHABLE_KEY" SUPABASE_TEST_SECRET_KEY="$SECRET_KEY" npm test
