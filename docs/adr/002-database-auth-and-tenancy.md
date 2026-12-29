# ADR-002: Database, ORM, Auth & Workspace Tenancy

- **Status:** Accepted
- **Date:** 2026-12-27
- **Related Research:** [02-database-and-auth.md](../research/02-database-and-auth.md)

## Context
Tenda stores sensitive financial data (trades, realized PnL, capital flows, notes, and encrypted BYOK API keys) and must protect each user's data strictly. While Phase 1 is personal-first, the schema must easily support multiple users, multiple workspaces per user, and shared workspaces in the future — at \$0/month cost, with no 7-day inactivity pauses, and cleanly compatible with the **Cloudflare Workers + Hono API** runtime decided in [ADR-001](001-distribution-and-hosting.md).

## Decision
1. **Database:** Use **Neon PostgreSQL** (512 MB free tier, 100 CU-hrs/month, no 7-day inactivity pause, instant DB branches, and `@neondatabase/serverless` driver compatible with Cloudflare Workers).
2. **Authentication:** Use **Better Auth** running natively inside the Cloudflare Worker Hono API with the Drizzle adapter.
   - **Phase 1 sign-in methods:** Email + Password and Google OAuth.
   - **Cross-platform sessions:** `HttpOnly` secure cookies for the same-origin Web PWA, plus Better Auth's `bearer` plugin ready for Phase 2 Tauri Desktop.
3. **ORM & Migrations:** Use **Drizzle ORM** with versioned **Drizzle Kit** SQL migrations committed in `packages/db` for typed schema definitions, SQL-friendly financial aggregations, and full Postgres portability.
4. **Workspace Tenancy & Defense-in-Depth Isolation:**
   - Define lean custom `workspaces` and `workspace_members` (`role: 'owner' | 'editor' | 'viewer'`) tables in Drizzle (avoiding plugin schema coupling).
   - Auto-provision a default `"Personal"` workspace via Better Auth's `databaseHooks.user.create.after` hook on signup.
   - Scope every domain table with an indexed `workspace_id`.
   - Enforce **two-layer tenant isolation**: Hono workspace membership middleware + typed Drizzle scoping, **plus** Postgres **Row-Level Security (RLS)** enforced via a restricted non-owner DB role and `SET LOCAL app.current_user_id` inside transactions (while migrations run as the DB owner role).
5. **Money Precision & Date/Timezone Standards:**
   - Store all monetary amounts (`realized_pnl`, `buy_amount`, `sell_amount`, `fees`, `amount`) using PostgreSQL `NUMERIC(18, 8)` (never floating-point `FLOAT`/`DOUBLE`).
   - Serialize monetary values as **decimal strings** across API JSON and TypeScript, performing exact arithmetic with `decimal.js` (never JS `number` for money math; convert only at the chart-rendering edge if a charting library requires numeric coordinates).
   - Store trading and capital calendar dates (`closed_at`, `opened_at`, `flow_date`) as Postgres **`DATE`** (`YYYY-MM-DD`) so daily PnL heatmap buckets never shift across timezones; store audit timestamps (`created_at`, `updated_at`) as **`TIMESTAMPTZ`**.
6. **Local Development:** Support **both** a Neon dev branch (zero-setup everyday development) and local **Docker Postgres** (offline development and automated migration/RLS testing).

## Consequences
### Positive
- No 7-day inactivity pause; Neon's serverless driver pairs cleanly with Cloudflare Workers without TCP pooler friction.
- True defense in depth via Postgres RLS + application-layer workspace middleware — even a missing `WHERE` clause cannot leak cross-tenant financial data.
- Exact decimal math (`NUMERIC(18, 8)` + `decimal.js`) and timezone-safe `DATE` buckets prevent rounding drift and heatmap day-shifting bugs.
- Full portability: standard Postgres + Drizzle + self-hosted Better Auth means zero lock-in to any single BaaS vendor.
- Multi-workspace and shared-workspace support requires no schema rewrite later.

### Trade-offs / Risks
- Self-hosting Better Auth inside the Worker means owning auth schema migrations and wiring a transactional email provider (e.g., Resend free tier) if/when password reset or email verification is enabled.
- Enforcing Postgres RLS with `SET LOCAL` requires wrapping authenticated DB operations in transactions and maintaining two DB roles (owner for migrations, restricted role for runtime queries).
- Neon free tier caps storage at 512 MB and compute at 100 CU-hrs/month (ample for personal/small-group financial records, with brief scale-to-zero cold starts after idle periods).

### Reversibility
Very high. Standard PostgreSQL + Drizzle migrations + Better Auth can move cleanly to Supabase, RDS, Fly Postgres, or a self-hosted Postgres instance by changing only the connection string and driver.
