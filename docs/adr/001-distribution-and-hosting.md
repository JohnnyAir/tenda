# ADR-001: Distribution, Hosting, Backend Runtime & AI Execution

- **Status:** Accepted
- **Date:** 2026-12-27
- **Related Research:** [01-distribution.md](../research/01-distribution.md)

## Context
Tenda needs to:
1. Work on desktop (charts, research, journaling) and mobile (quick PnL logging and on-the-go reporting).
2. Support multi-user accounts safely at \$0/month hosting cost with commercial-friendly terms.
3. Provide a lightweight server-side runtime for Drizzle ORM queries (see [ADR-002](002-database-auth-and-tenancy.md)), BYOK AI proxying, and future scheduled jobs without coupling the frontend to Supabase-specific client APIs.
4. Run AI features (Phase 2/3) primarily via **local terminal CLI AI tools** (no separate API subscription), while **also supporting BYOK (Bring Your Own API Key)** for hosted web/mobile users.

## Decision
1. **Distribution (Option B — Tauri Desktop + Shared Web PWA):**
   - **Phase 1:** Build the frontend as a **Vite + React SPA** deployed as an **installable, online-first Web PWA** (web app manifest, app icons, mobile-responsive UI; no offline write-sync engine).
   - **Phase 2:** Wrap the exact same frontend in a **Tauri Desktop shell** for native terminal/shell access, connecting to the hosted Worker API with CORS enabled for the Tauri webview origin and bearer token auth.
2. **Hosting & Backend Runtime (Unified Cloudflare Worker):**
   - Deploy on **Cloudflare Workers with Static Assets** alongside a lightweight **Hono API** and **Cron Triggers** (free tier: 100,000 req/day, 10 ms CPU/req, up to 3 cron triggers, unlimited static asset bandwidth, commercial use allowed).
   - Use this single Worker as the sole backend for CRUD (running **Drizzle ORM** server-side against cloud Postgres), BYOK AI proxying, and future scheduled tasks — giving one deploy, same-origin web requests (no CORS), and zero frontend lock-in to Supabase PostgREST.
3. **AI Execution (Phase 2+):** Introduce a pluggable **`AIProvider`** abstraction:
   - **`TauriCliProvider` (Desktop default):** Supports built-in presets (`claude`, `gemini`, `codex`) plus a user-configurable custom CLI command template. Streams stdout/stderr to the UI via Tauri events, handles login-shell `PATH` resolution, and persists finished outputs to cloud Postgres via the Worker API so mobile/web can read them.
   - **`ByokApiProvider` (Web / Mobile / Multi-user):** User-supplied API keys are stored **encrypted at rest in Postgres** (AES-256-GCM via Web Crypto using a Worker secret master key; never logged or returned to the client in plaintext) and decrypted per request inside the Worker proxy so keys sync automatically across desktop and mobile without browser CORS restrictions.
   - **Graceful fallback:** Without desktop CLI or an API key, AI *generation* degrades gracefully, while **reading** previously generated research, news digests, and courses works on all devices.
4. **Notifications:** **On hold / Deferred** until concrete notification use cases are defined. Cloudflare Worker Cron Triggers + Telegram Bot API and/or PWA Web Push remain the leading candidates when ready.
5. **Future Social/News Ingestion (Phase 2+):** **Left open for Phase 2 research.** The architecture preserves clean extension points: the Cloudflare Worker for public RSS/API feeds, and either the Tauri desktop runtime or a browser extension (evolving `whatishappening-extension`) for authenticated/social sources.

## Consequences
### Positive
- Zero AI API subscription required on desktop — reuses existing terminal AI tools directly with streaming UX and zero manual daemon/bridge friction.
- Single unified Cloudflare Worker deployment covers static PWA hosting, Drizzle API, BYOK proxy, and future Cron Triggers at \$0/month under commercial-friendly terms.
- Encrypted BYOK keys in Postgres give seamless desktop-to-mobile sync for non-Tauri or on-the-go users.
- Vite + React SPA avoids SSR/server-component lock-in and packages cleanly into Tauri.
- Keeping all DB access behind the Worker API decouples the frontend from Supabase PostgREST and preserves portability.

### Trade-offs / Risks
- Cloudflare Workers free tier enforces **10 ms CPU time per request** (fine for I/O-bound DB/API/LLM proxy calls, but rules out CPU-heavy server work), 50 subrequests/request, and V8 isolate (`nodejs_compat`) constraints.
- Storing encrypted user BYOK keys in Postgres introduces secret-management responsibility (Worker master key hygiene, rotation, and strict non-logging).
- Adding Tauri in Phase 2 introduces Rust build/packaging tooling and OS-specific shell `PATH` handling.
- Desktop-only CLI generation means mobile users without a BYOK API key can only *view* AI outputs, not trigger new runs remotely.

### Reversibility
High. Because the frontend is a standard Vite + React SPA and the backend is a portable Hono + Drizzle API behind a clean `AIProvider` interface, moving the API to Fly.io, a VPS, or another serverless host — or swapping desktop wrappers — requires no product rewrite.
