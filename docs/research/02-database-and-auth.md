# Research 02: Database, ORM, Auth & Local Dev

**Status:** Completed (Decisions recorded in [ADR-002](../adr/002-database-auth-and-tenancy.md))
**Goal:** Recommend a zero-cost, secure database and authentication stack that fits financial data, enforces strict per-user isolation, and scales cleanly to multi-workspace / shared workspaces.

---

## 1. Database Options Comparison

Financial apps need **exact decimal precision** (`NUMERIC(18,8)`), **ACID transactions**, **relational joins** (workspaces → accounts → trades/capital), and **analytical SQL queries** (`GROUP BY` date/week/month/YTD for heatmaps and equity curves).

| Option | Type | Free Tier | Auth Included? | Pros | Cons |
|---|---|---|---|---|---|
| **Neon + Better Auth** | Serverless Postgres | 512 MB DB, 100 CU-hrs/mo | No (pair with Better Auth inside Hono + Drizzle) | **No 7-day pause**; native HTTP/WS serverless driver for Cloudflare Workers; instant dev branching; pure Postgres; full auth portability (cookies + bearer tokens). | Must run Better Auth inside your API and wire a free email provider (e.g., Resend) later if password reset/verification emails are needed. |
| **Supabase** | Managed Postgres | 500 MB DB, 50k MAU, 5 GB egress | Yes (Supabase Auth + RLS) | Full Postgres; built-in Auth, emails, OAuth, Storage, and local Docker CLI. | Free project pauses after **7 days of inactivity**; Drizzle on Cloudflare Workers requires transaction pooler / Hyperdrive. |
| **Convex** | Document DB + BaaS | 0.5 GB DB, 1M calls/mo, 1 GB DB I/O/mo | Built-in (`@convex-dev/auth` / Better Auth) | Great realtime sync DX; no 7-day pause; all-in-one backend + crons. | No SQL `GROUP BY` aggregations (manual rollups or heavy JS scans against 1 GB I/O cap); no native `NUMERIC(18,8)` (only Float64/Int64); overlaps with ADR-001's Cloudflare Worker API; no Postgres RLS. |
| **Firebase (Firestore)** | NoSQL Document DB | 1 GiB storage, 50k reads/day | Yes (Firebase Auth) | Great mobile SDKs & realtime sync. | Poor fit for financial aggregations (`GROUP BY`, YTD sums, multi-account joins); vendor lock-in; easy to rack up read costs on analytics dashboards. |
| **Turso / SQLite** | Distributed SQLite | 5 GB storage, 500 DBs | No | Very fast reads, huge free storage, simple local file. | No native `NUMERIC` decimal type (must store integer cents/satoshis); no native Postgres RLS; less mature ecosystem for complex reporting. |
| **Plain Self-Hosted Postgres** | Relational DB | \$0 only if you already own a server | No | Full control, zero vendor lock-in. | Requires managing backups, SSL, upgrades, and auth yourself. |

### Recommendation
- **Primary pick: Neon PostgreSQL + Better Auth** — pairs cleanly with [ADR-001](../adr/001-distribution-and-hosting.md)'s unified Cloudflare Worker (Hono + Drizzle) backend, avoids Supabase's 7-day inactivity pause, supports both Web cookies and Phase 2 Tauri bearer tokens, and keeps both DB and Auth 100% portable.
- **Runner-up: Supabase (Postgres + Auth)** — best if you didn't have a custom Worker API and wanted turnkey hosted auth emails without managing auth tables.

---

## 2. ORM: Use One or Overkill?

**Verdict: Use Drizzle ORM (not overkill).**

| Approach | Pros | Cons |
|---|---|---|
| **Drizzle ORM** *(Recommended)* | Tiny runtime, SQL-like syntax (great for PnL aggregations), strict TypeScript types, declarative schema migrations, zero vendor lock-in (works with Supabase, Neon, or plain Postgres). | Slightly more manual than Prisma for nested relations. |
| **Prisma** | Great DX, visual studio, easy relations. | Heavier binary/bundle, slower cold starts on serverless, awkward for complex SQL aggregations. |
| **Raw SQL / Supabase JS Client only** | Zero extra dependency. | Easy to drift types from schema; harder to manage repeatable migrations cleanly. |

---

## 3. Auth & Security

- **Do NOT roll your own password/session cryptography.** Use **Supabase Auth** (or **Better Auth** if on Neon).
- **MVP Auth Scope:** Email + Password and/or Magic Link (plus Google OAuth as an easy toggle).
- **Defense in Depth (RLS):** Enable Postgres Row-Level Security on every table. Even if an API route forgets a `WHERE workspace_id = ...` filter, Postgres refuses to return another user's rows.

---

## 4. Multi-Workspace Data Model (Future-Proofing)

To avoid a painful migration later, include workspace tenancy from day 1:
- `workspaces` (`id`, `name`, `created_by`, `created_at`)
- `workspace_members` (`workspace_id`, `user_id`, `role`: `'owner' | 'editor' | 'viewer'`)
- On user signup, a trigger or onboarding hook automatically creates a default **"Personal"** workspace and adds the user as `owner`.
- Every domain table (`accounts`, `trades`, `capital_flows`, `todos`, `notes`) includes `workspace_id` (indexed) and an RLS policy checking membership in `workspace_members`.

---

## 5. Local Development (Neon Branch + Optional Docker)

- **Production:** Managed Neon PostgreSQL + Cloudflare Worker.
- **Local Development:** Support **both** a **Neon dev branch** (zero-setup daily dev) and a local **Docker Postgres** container (`docker-compose.yml`) for offline work and automated migration/RLS testing.
