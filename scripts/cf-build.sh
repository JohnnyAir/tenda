#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

# Run database migrations and RLS sync only on production (`main`) builds
# so PR preview builds never mutate the production database.
if [ "${WORKERS_CI_BRANCH:-}" = "main" ]; then
  if [ -z "${DATABASE_OWNER_URL:-}" ]; then
    echo "Error: DATABASE_OWNER_URL is not set for the production build." >&2
    exit 1
  fi
  echo "Running production database migrations..."
  pnpm db:migrate
  echo "Syncing Postgres RLS policies..."
  pnpm db:rls
else
  echo "Skipping DB migrations for non-production branch '${WORKERS_CI_BRANCH:-unknown}'."
fi

echo "Building production bundle..."
pnpm build
