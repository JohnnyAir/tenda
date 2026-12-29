# PRD-01: Daily Realized Gains/Loss Tracker (Phase 1 MVP)

- **Status:** Ready
- **Phase:** 1 (MVP)
- **Depends On:** Auth + Default Personal Workspace ([ADR-002](../adr/002-database-auth-and-tenancy.md))

---

## 1. Objective
Give the user a fast, accurate way to manually record daily realized trading PnL and capital injections across multiple accounts, and visualize performance over time via a GitHub-style daily heatmap and key portfolio charts.

## 2. Core User Stories
1. **Multiple Accounts & Archiving:** As a user, I can create, edit, and archive multiple trading accounts (e.g., `Binance Spot`, `OKX Perps`, `IBKR Options`) with a base currency (default `USD`). Archiving an account hides it from new-entry dropdowns while preserving its historical data in Aggregate views (with an optional filter toggle).
2. **Aggregate & Per-Account Views:** By default, the dashboard shows the **aggregate across all accounts**, with a quick selector to filter down to a single account (or subset).
3. **Flexible Trade Logging (Individual & Daily Summary):** As a user, I can log realized performance in two granularities:
   - **Individual Trade (default, `entry_type = 'trade'`, `trade_count = 1`):**
     - **Quick PnL mode:** Enter `realized_pnl` directly (e.g., `+250.00` or `-85.50`).
     - **Buy/Sell mode (optional):** Enter `buy_amount` and `sell_amount` (and optional `fees`), and the app automatically derives `realized_pnl = sell_amount - buy_amount - fees` using exact `decimal.js` arithmetic.
   - **Daily Summary (optional, `entry_type = 'daily_summary'`, `trade_count = N`):** Log a single net PnL row for a busy/high-frequency trading day without entering every scalp individually.
4. **Multi-Day Trades → Sell Date Attribution:** A trade opened on Day 1 and closed on Day 5 is attributed to the **sell date (`closed_at`, Postgres `DATE`)** for daily PnL reporting so heatmap buckets never shift across timezones. `opened_at` is optional metadata.
5. **Daily Capital Tracking:** As a user, I can record capital injected (`deposit`) or withdrawn (`withdrawal`) on any date (`flow_date`, Postgres `DATE`) per account, so returns are understood relative to capital deployed rather than conflated with trading profit.
6. **GitHub-Style PnL Heatmap:** As a user, I can see a calendar heatmap where each day is colored using **percentile-based intensity buckets** (computed across non-zero positive and negative days in the visible window so colors self-calibrate as account size grows):
   - **Green (4 shades):** Net positive realized PnL for the day (darker = higher percentile gain).
   - **Red (4 shades):** Net negative realized PnL for the day (darker = higher percentile loss).
   - **Neutral/Empty:** No trades closed on that day (or break-even `0`).
   - Clicking/hovering a day shows total PnL, trade count, and capital flows for that day.
7. **Charts, KPIs & Timeframes:** Support period filters: **`1D`, `1W`, `1M`, `YTD`, `1Y`, `All`** across:
   - **Cumulative Realized PnL (Line/Area Chart):** **Period-relative** curve starting at \$0 at the beginning of the selected timeframe, showing cumulative realized PnL earned within that window.
   - **Period PnL (Bar Chart):** Daily/weekly/monthly net profit vs. loss bars.
   - **Account Contribution & Win-Loss Breakdown:** Share of PnL by account + KPI cards for **Trade Win Rate / Avg Win vs. Avg Loss** (computed over `entry_type = 'trade'` rows) and **Daily Win Rate** (across all active trading days).
   - **Capital Deployed & ROI %:** **Net Capital Deployed** = `sum(deposits) - sum(withdrawals)` up to period end; **ROI %** = `Period Realized PnL / Net Capital Deployed` (displays `—` when Net Capital ≤ 0).

## 3. Data Model (Aligned with ADR-002)

All monetary columns use Postgres `NUMERIC(18, 8)` (serialized as decimal strings in API JSON/TS; exact arithmetic via `decimal.js`). Calendar dates use Postgres `DATE` (`YYYY-MM-DD`); audit fields use `TIMESTAMPTZ`. Every table is scoped by an indexed `workspace_id` with Postgres RLS.

- `accounts`:
  - `id`, `workspace_id`
  - `name` (required text), `broker_or_exchange` (optional text), `currency` (default `'USD'`)
  - `is_archived` (boolean, default `false`)
  - `created_at`, `updated_at` (`TIMESTAMPTZ`)
- `trades`:
  - `id`, `workspace_id`, `account_id`
  - `entry_type` (`'trade' | 'daily_summary'`, default `'trade'`)
  - `trade_count` (integer, default `1`, must be `>= 1`)
  - `symbol` (optional text, e.g. `BTC`, `NVDA`)
  - `opened_at` (`DATE`, nullable)
  - `closed_at` (`DATE`, required — drives daily PnL attribution)
  - `buy_amount` (`NUMERIC(18, 8)`, nullable)
  - `sell_amount` (`NUMERIC(18, 8)`, nullable)
  - `fees` (`NUMERIC(18, 8)`, default `'0'`)
  - `realized_pnl` (`NUMERIC(18, 8)`, required — derived if buy/sell provided, or entered directly)
  - `notes` (optional text)
  - `created_at`, `updated_at` (`TIMESTAMPTZ`)
- `capital_flows`:
  - `id`, `workspace_id`, `account_id`
  - `flow_date` (`DATE`, required)
  - `type` (`'deposit' | 'withdrawal'`)
  - `amount` (`NUMERIC(18, 8)`, strictly positive)
  - `notes` (optional text)
  - `created_at`, `updated_at` (`TIMESTAMPTZ`)

## 4. Out of Scope for Phase 1
- CSV import and export → Deferred to a later phase.
- Automated exchange API sync (Binance, OKX, etc.) → Phase 4.
- Unrealized PnL / live mark-to-market positions → Future phase.
- Multi-currency FX conversion (Phase 1 assumes a consistent reporting currency or per-account display).
