# Tenda

Personal finance, trading PnL, portfolio tracking, financial news/research, and self-directed finance education platform.

Built personal-first, designed from day one to support **multi-user isolation** and future **multi-workspace / shared workspaces**.

## Architecture (Phase 1 MVP)

- **`apps/web`** — Unified Cloudflare Worker (`@cloudflare/vite-plugin`):
  - `src/client/` — Vite + React 19 installable Web PWA (Tailwind CSS v4, Recharts)
  - `src/worker/` — Hono API, Better Auth (Email/Password + optional Google OAuth + `bearer` plugin), and Drizzle ORM queries
- **`packages/core`** — Shared Zod schemas, `decimal.js` exact PnL & analytics math, and `AIProvider` interface
- **`packages/db`** — Drizzle ORM schema (Better Auth, `workspaces`/`workspace_members`, `accounts`, `trades`, `capital_flows`, `todos`), Drizzle Kit migrations, and Postgres RLS policies (`sql/rls.sql`)

## Local Development

### 1. Install dependencies
```bash
pnpm install
```

### 2. Configure database (local Docker Postgres **or** Neon dev branch)

**Option A — Local Docker Postgres (one-command setup):**
```bash
pnpm setup:docker
```
This script checks Docker, creates `.env` and `apps/web/.dev.vars` (generating `BETTER_AUTH_SECRET`), starts Postgres 16 via `docker compose`, waits until healthy, runs Drizzle migrations, and applies `packages/db/sql/rls.sql`.

*(Stop/start later with `pnpm db:down` / `pnpm db:up`.)*

**Option B — Neon dev branch:**
- Copy `.env.example` to `.env` (for Drizzle migrations) and `apps/web/.dev.vars` (for local Cloudflare Worker runtime).
- Run migrations and apply RLS policies (as DB owner):
  ```bash
  pnpm db:migrate
  psql "$DATABASE_OWNER_URL" -f packages/db/sql/rls.sql
  ```

### 3. Run dev server
```bash
pnpm dev
```
Open `http://localhost:5173`.

### 4. Checks
```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## Documentation

All architectural decisions, research briefs, and feature specs live in `/docs`:

- [`docs/ROADMAP.md`](docs/ROADMAP.md) — Phased delivery plan and milestones.
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — Automatic CI/CD (Cloudflare Workers Builds + GitHub Actions CI).
- `docs/research/` — [`01-distribution.md`](docs/research/01-distribution.md), [`02-database-and-auth.md`](docs/research/02-database-and-auth.md), [`03-design-system-and-theme.md`](docs/research/03-design-system-and-theme.md)
- `docs/adr/` — [`000-template.md`](docs/adr/000-template.md), [`001-distribution-and-hosting.md`](docs/adr/001-distribution-and-hosting.md), [`002-database-auth-and-tenancy.md`](docs/adr/002-database-auth-and-tenancy.md), [`003-monorepo-structure.md`](docs/adr/003-monorepo-structure.md), [`004-design-system-and-theme.md`](docs/adr/004-design-system-and-theme.md)
- `docs/prd/` — [`01-pnl-tracker.md`](docs/prd/01-pnl-tracker.md), [`02-todo.md`](docs/prd/02-todo.md)
