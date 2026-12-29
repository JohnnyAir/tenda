#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

# 1. Check Docker & Docker Compose availability
if ! command -v docker >/dev/null 2>&1; then
  echo "Error: docker is not installed. Please install Docker Desktop (or OrbStack/Colima) and try again." >&2
  exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "Error: 'docker compose' is not available. Please install Docker Compose v2 and try again." >&2
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo "Error: Docker daemon is not running. Start Docker Desktop (or your container runtime) and try again." >&2
  exit 1
fi

# 2. Ensure .env exists with a generated BETTER_AUTH_SECRET
if [ ! -f ".env" ]; then
  echo "Creating .env from .env.example..."
  cp .env.example .env
  SECRET="$(openssl rand -base64 32 | tr -d '\n')"
  # Portable in-place replacement (macOS BSD sed & GNU sed)
  node -e '
    const fs = require("node:fs");
    const secret = process.argv[1];
    const content = fs.readFileSync(".env", "utf8");
    fs.writeFileSync(".env", content.replace("replace-with-a-long-random-secret", secret));
  ' "$SECRET"
else
  echo ".env already exists, keeping existing values."
fi

# 3. Ensure apps/web/.dev.vars exists for local Cloudflare Worker dev
if [ ! -f "apps/web/.dev.vars" ]; then
  echo "Creating apps/web/.dev.vars from .env..."
  cp .env apps/web/.dev.vars
else
  echo "apps/web/.dev.vars already exists, keeping existing values."
fi

# 4. Start Postgres container
echo "Starting local Postgres via Docker Compose..."
docker compose up -d

# 5. Wait for Postgres to become healthy (up to 30s)
echo "Waiting for Postgres to be ready..."
READY=0
for _ in $(seq 1 30); do
  if docker compose exec -T postgres pg_isready -U postgres -d tenda >/dev/null 2>&1; then
    READY=1
    break
  fi
  sleep 1
done

if [ "$READY" -ne 1 ]; then
  echo "Error: Postgres did not become ready within 30 seconds." >&2
  docker compose logs --tail=20 postgres >&2 || true
  exit 1
fi

# 6. Load DATABASE_OWNER_URL / DATABASE_URL from .env and run migrations
set -a
# shellcheck disable=SC1091
source .env
set +a

echo "Running Drizzle migrations..."
pnpm db:migrate

# 7. Apply RLS policies directly inside the container (no host psql needed)
echo "Applying Postgres RLS policies..."
docker compose exec -T postgres psql -U postgres -d tenda -v ON_ERROR_STOP=1 < packages/db/sql/rls.sql

echo ""
echo "Docker Postgres setup complete!"
echo "Start the app with: pnpm dev"
echo "Open: http://localhost:5173"
