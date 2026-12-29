# ADR-003: Monorepo Structure & Workspace Tooling

- **Status:** Accepted
- **Date:** 2026-12-27

## Context
Tenda will span multiple surfaces over time that share types, exact financial calculation logic, database schemas, and AI provider interfaces:
- A **Unified Cloudflare Worker** (`@cloudflare/vite-plugin`) hosting the **Vite + React Web PWA** (`src/client/`) and the **Hono API / Better Auth / Cron Triggers** (`src/worker/`) (see [ADR-001](001-distribution-and-hosting.md) and [ADR-002](002-database-auth-and-tenancy.md))
- A **Tauri Desktop wrapper** for local terminal AI execution (Phase 2)
- Potentially a **browser extension** for social/news ingestion (Phase 2+)
- Shared **database schema / Drizzle migrations / RLS policies** and **domain logic**

Keeping these in separate repositories would cause type drift and slow iteration.

## Decision
1. **Repository Layout & Task Runner:** Organize the project as a **monorepo** using **pnpm workspaces** + **Turborepo** (`turbo.json`) for task orchestration and build/test/typecheck caching.
2. **Planned Directory Structure:**
   ```text
   tenda/
   ├── apps/
   │   ├── web/                 # Unified Cloudflare Worker (@cloudflare/vite-plugin)
   │   │   ├── src/client/      # Vite + React SPA (Web PWA + Tauri frontend)
   │   │   ├── src/worker/      # Hono API, Better Auth, BYOK proxy, Cron Triggers
   │   │   └── wrangler.jsonc   # Cloudflare Worker + Static Assets config
   │   ├── desktop/             # (Phase 2) Tauri Rust shell bundling apps/web/dist/client
   │   └── extension/           # (Phase 2+, optional) Browser extension for news/X
   ├── packages/
   │   ├── core/                # Shared domain types, Zod schemas, decimal.js PnL math, AIProvider interface
   │   └── db/                  # Drizzle schema (auth, tenancy, domain), Drizzle Kit migrations, RLS policies
   ├── docs/                    # Research briefs, ADRs, PRDs, UX sketches
   ├── docker-compose.yml       # Optional local Postgres for offline dev & RLS/migration tests
   ├── biome.json               # Repo-wide lint & formatting
   ├── turbo.json               # Turborepo pipeline & caching config
   ├── tsconfig.base.json       # Shared strict TypeScript config
   ├── package.json
   └── pnpm-workspace.yaml
   ```
3. **Start Lean:** Only create `apps/` and `packages/` directories as each phase needs them. Phase 1 starts with `apps/web`, `packages/core`, `packages/db`, and the root config files (`turbo.json`, `biome.json`, `tsconfig.base.json`, `docker-compose.yml`).
4. **Client / Worker Boundary:** Inside `apps/web`, `src/client/` imports only browser-safe code and `packages/core` (never `packages/db` or server secrets); `src/worker/` imports `packages/db` and `packages/core`.
5. **Repo-Wide Tooling:**
   - **Biome** for unified, fast linting and formatting across all workspaces.
   - **Vitest** for unit tests (`packages/core` `decimal.js` PnL math), Worker API route tests, and Postgres RLS integration tests.

## Consequences
### Positive
- Single source of truth for TypeScript types, `decimal.js` PnL calculation logic, Zod schemas, and Drizzle schemas across Web, Worker API, Tauri Desktop, and any future Extension.
- Unified `apps/web` with `@cloudflare/vite-plugin` gives one `pnpm dev` server and one `wrangler deploy`, while Phase 2 Tauri cleanly bundles `apps/web/dist/client`.
- Turborepo caches `build`, `typecheck`, `lint`, and `test` across workspaces as the monorepo grows.
- Atomic commits across schema changes, docs/ADRs, Worker API, and UI updates.

### Trade-offs / Risks
- Slightly more initial config (`pnpm-workspace.yaml`, `turbo.json`, `biome.json`, `tsconfig.base.json`) than a single-package repo.
- Keeping client and worker code inside `apps/web` requires discipline (enforced via separate `tsconfig` targets) so server-only modules never leak into the browser bundle.

### Reversibility
High. Standard pnpm workspace packages can be split into separate apps (e.g., extracting `apps/api`) or separate repos later if ever needed.
