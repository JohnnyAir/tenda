# Deployment & CI/CD

Tenda deploys as a **Unified Cloudflare Worker with Static Assets** (`apps/web/wrangler.jsonc`) backed by **Neon PostgreSQL**, using **Cloudflare Workers Builds** (Git integration) for automatic production deployments and **GitHub Actions CI** for pull request checks.

No secrets are required in GitHub Actions.

---

## 1. Automated Pipeline Overview

| System | Trigger | What Runs |
|---|---|---|
| [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) | Pull requests & pushes to `main` | `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` |
| **Cloudflare Workers Builds** | Pushes to `main` | `pnpm build:cf` (`pnpm db:migrate` → `pnpm db:rls` → `pnpm build`) → `pnpm --filter @tenda/web deploy` |

---

## 2. One-Time Setup Checklist

### A. Neon PostgreSQL
1. Create a Neon project and select a production database branch.
2. **Leave Neon Auth disabled** — Tenda runs Better Auth directly inside the Cloudflare Worker (see [ADR-002](adr/002-database-auth-and-tenancy.md)).
3. Prepare two connection strings:
   - Owner connection string (direct / non-pooled) for migrations (`DATABASE_OWNER_URL`).
   - Restricted runtime connection string (pooled) for the Worker (`DATABASE_URL` — see `packages/db/sql/rls.sql`).

### B. Connect Repository in Cloudflare Workers Builds
In **Cloudflare Dashboard → Workers & Pages → Create → Import a repository**:
1. Select the repository and set the production branch to `main`.
2. Configure build settings:
   - **Build command:** `pnpm build:cf`
   - **Deploy command:** `pnpm --filter @tenda/web deploy`
3. Add build secret:

| Name | Purpose |
|---|---|
| `DATABASE_OWNER_URL` | Used by `scripts/cf-build.sh` to run `pnpm db:migrate` and `pnpm db:rls` on `main` |

### C. Cloudflare Worker Runtime Variables & Secrets
Under **Workers & Pages → `tenda` → Settings → Variables and Secrets**:

| Name | Purpose | Required |
|---|---|---|
| `DATABASE_URL` | Runtime Postgres connection string | Yes |
| `BETTER_AUTH_SECRET` | Session signing secret | Yes |
| `BETTER_AUTH_URL` | Public origin URL of the deployed app | Yes |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | Optional |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret | Optional |
| `CORS_ORIGIN` | Extra allowed origin (e.g., Phase 2 Tauri webview) | Optional |

---

## 3. Day-to-Day Workflow

1. Make code or schema changes on a branch.
2. If you modified Drizzle schemas in `packages/db/src/schema/`, generate a new migration file and commit it:
   ```bash
   pnpm db:generate
   ```
3. Open a pull request — GitHub Actions runs `ci.yml`.
4. Merge to `main` — Cloudflare automatically applies pending migrations, syncs RLS policies, builds, and deploys to production.

---

## 4. Useful Commands

```bash
pnpm db:generate   # Generate a new Drizzle SQL migration file
pnpm db:migrate    # Apply pending migrations using DATABASE_OWNER_URL / DATABASE_URL
pnpm db:rls        # Apply idempotent RLS policies from packages/db/sql/rls.sql
pnpm build:cf      # Cloudflare build entrypoint (migrates DB on main, then builds)
```
