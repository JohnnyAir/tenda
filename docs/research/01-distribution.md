# Research 01: Distribution, Hosting, AI Execution & Notifications

**Status:** Completed (Decisions recorded in [ADR-001](../adr/001-distribution-and-hosting.md))
**Goal:** Choose the distribution model, hosting platform, AI execution model, and initial notification channel for Tenda — optimizing for \$0/month cost, **local terminal-based AI execution** (no separate API subscription), optional **BYOK (Bring Your Own API Key)**, multi-user readiness, and mobile + desktop usability.

---

## 1. Key Constraint: Terminal-First AI + Optional BYOK

AI features (Phase 2 News synthesis, Phase 3 Research Q&A & Education course generation) will primarily invoke **local CLI AI tools via terminal** (e.g., `claude`, `gemini`, `codex`, `agy`) using existing desktop subscriptions rather than paying for cloud API billing.
- A hosted cloud web app **cannot** spawn local terminal processes on a user's machine.
- However, users should still be able to **add their own API key (BYOK)** to run AI features from hosted web/mobile, and **read** previously generated research/courses on mobile even without an API key.

---

## 2. Distribution Options

| Option | How AI Runs | Pros | Cons | Verdict |
|---|---|---|---|---|
| **A. Hybrid Web App (PWA) + Local Desktop Bridge** | Local `tenda-bridge` CLI on desktop spawns terminal AI tools; hosted web uses BYOK API key if provided. | Single web codebase; \$0 hosting; works on mobile & desktop; no desktop installer/signing needed; generated content syncs to cloud DB so mobile can read it. | User must run a tiny local bridge daemon (or run app locally) on desktop for terminal AI. | **Strong Option (Simplest)** |
| **B. Tauri Desktop App + Shared Web PWA** | Tauri desktop app spawns terminal AI commands directly (and can handle local browser/X scraping); same UI deployed as Web PWA for mobile/BYOK users. | Zero-friction native desktop UX (no manual bridge to start); direct OS/terminal access; still gives mobile on-the-go Web PWA + multi-user cloud sync. | Adds Tauri build/packaging step (though can be added in Phase 2 while sharing the Phase 1 web UI). | **Strong Option (Best Desktop UX)** |
| **C. Pure Hosted Web App (No Local Runner)** | API keys only. | Simplest deployment. | Violates core requirement (forces paid API subscription for AI). | Ruled out |
| **D. Desktop-Only (Local SQLite)** | Local terminal directly. | Simplest for solo offline use. | Breaks mobile on-the-go reporting, multi-user isolation, and future shared workspaces. | Ruled out |

### Recommended Path: Shared Web UI + Pluggable AI Runner (Start Web, Add Local Bridge or Tauri in Phase 2)
Because **Phase 1 (PnL Tracker + Todo) has no AI features**, Options A and B start identically:
1. Build a **standard responsive Web App (PWA)** backed by cloud Postgres (Supabase/Neon).
2. Design all Phase 2/3 AI features behind a single **`AIProvider` interface**:
   - **`LocalCliProvider` (Desktop):** Executes configured terminal AI CLI commands locally (via either a lightweight local bridge daemon or a **Tauri** desktop wrapper around the exact same web UI).
   - **`ByokApiProvider` (Web / Mobile / Multi-user):** Calls Gemini/OpenAI/Anthropic/OpenRouter directly using the user's stored API key (encrypted at rest or kept in browser storage).
   - **Graceful Fallback:** On web/mobile without an API key, AI *generation* actions show *"Requires Desktop CLI or API Key in Settings"*, while **viewing** previously generated news digests, research notes, and courses works seamlessly on all devices.

> **Bonus for Phase 2 (News/X):** If we wrap the web UI in **Tauri** (or run a local companion daemon), that same local runtime can also assist with browser/social news collection (evolving `whatishappening-extension`).

---

## 3. Hosting Platforms (Free Tier Comparison)

| Platform | Best For | Free Tier Highlights | Key Limits / Caveats |
|---|---|---|---|
| **Cloudflare Workers (with Static Assets)** | Unified Vite/React SPA + lightweight API (Hono) + Cron Triggers | Unlimited static bandwidth, 100k req/day, 10 ms CPU/req (network I/O wait doesn't count), up to 3 Cron Triggers (1-min precision), commercial-friendly. | V8 isolate runtime (`nodejs_compat`), 50 subrequests/req, not suited for CPU-heavy server tasks. |
| **Vercel** | Next.js / React full-stack web apps | 1M invocations/mo (4 CPU-hrs, 360 GB-hrs), up to 300 s duration, instant preview deploys. | Hobby tier is strictly non-commercial; Cron limited to once/day (approximate UTC hour). |
| **Netlify** | Frontend + light serverless functions | Easy Git deploys, scheduled functions supported. | Newer free accounts use a shared 300 credits/mo pool (builds + bandwidth + compute); site pauses when exhausted. |
| **Render / Fly.io** | Long-running backend servers / containers | Good for always-on Go/Python/Node APIs or background workers. | Render free web services spin down after 15 min inactivity (cold starts); Fly.io free allowances are tight and require a card. |

**Recommendation:**
- **Unified Cloudflare Worker (Static Assets + Hono API + Cron Triggers)** — single deploy, zero CORS between SPA and API, commercial-friendly free tier, and keeps Drizzle ORM + BYOK proxying portable.
- Keep the Hono + Drizzle backend standard enough (no deep vendor lock-in) so moving to Fly.io or a \$5 VPS later is straightforward.

---

## 4. Notifications Strategy *(On Hold / Deferred)*

Notifications are currently **on hold** until concrete alert/digest use cases are finalized. Leading candidates when ready:
- **Telegram Bot API (via Cloudflare Worker Cron Triggers):** \$0, unlimited messages, instant iOS/Android/Desktop delivery.
- **Web Push API (via PWA):** Native notifications without requiring Telegram (supported on iOS Home Screen PWAs, Android, and Desktop browsers).
