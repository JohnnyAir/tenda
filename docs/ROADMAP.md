# Tenda — Product Roadmap

## Phase 0: Foundation & Decisions (Current)
- [x] Scaffold repository documentation structure (`/docs/research`, `/docs/adr`, `/docs/prd`)
- [x] Review & accept [ADR-001: Distribution, Hosting, Backend Runtime & AI Execution](adr/001-distribution-and-hosting.md) *(Tauri Desktop + Web PWA + Unified Cloudflare Worker)*
- [x] Review & accept [ADR-002: Database, Auth & Tenancy](adr/002-database-auth-and-tenancy.md) *(Neon Postgres + Better Auth + Drizzle + RLS)*
- [x] Accept [ADR-003: Monorepo Structure & Tooling](adr/003-monorepo-structure.md) *(pnpm workspaces + Turborepo)*
- [x] Accept [ADR-004: Design System & Theme Architecture](adr/004-design-system-and-theme.md) *(shadcn/ui + Terminal Pro OKLCH theme)*
- [ ] Finalize project name & create GitHub repository + GitHub Project board
- [ ] Scaffold application codebase, Auth, and auto-provisioned personal Workspace

## Phase 1: MVP — Daily Gains/Loss Tracker & Simple Todo
- [ ] Accounts management (create/edit/archive multiple trading accounts)
- [ ] Daily realized PnL logging (direct PnL or Buy/Sell entry, attributed to sell date)
- [ ] Daily capital injection / withdrawal tracking
- [ ] Aggregate (default) and per-account filtering
- [ ] GitHub-style daily PnL heatmap (shades of green for profit, red for loss)
- [ ] Analytics charts (cumulative equity curve, period PnL bars, account/win-loss breakdown) with `1D / 1W / 1M / YTD / 1Y` periods
- [ ] Simple Todo list (`Research`, `Trade Idea`, `Education`)
- [ ] *(On hold / TBD)* Notifications (e.g., Telegram Bot or PWA Web Push once notification use cases are defined)

## Phase 2: News & Market Pulse
- [ ] Research doc: Review `whatishappening-extension`, free financial news APIs/RSS, trusted channel curation, and AI token budget
- [ ] Tracked assets/topics watchlist
- [ ] Curated news feed with source filtering and daily digest

## Phase 3: AI Research Workspace & Finance Education
- [ ] Research doc: Custom AI research agent architecture, citation grounding, and spend controls
- [ ] Asset/news follow-up Q&A + persistent learning notes
- [ ] Research doc: AI-generated micro-courses (YouTube video curation, short summaries, Q&A quizzes)
- [ ] Education module (e.g., Fundamental Analysis, LEAPs, Options basics)

## Phase 4: Integrations & Expansion
- [ ] Research doc: Exchange API integrations (Binance, OKX, etc. — read-only trade sync)
- [ ] General personal finance (income/expense tracking, budgets, net worth)
- [ ] Multi-workspace UI & shared/collaborative workspaces
