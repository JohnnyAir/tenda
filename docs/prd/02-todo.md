# PRD-02: Simple Finance Todo (Phase 1 MVP)

- **Status:** Ready
- **Phase:** 1 (MVP)
- **Depends On:** Auth + Default Personal Workspace ([ADR-002](../adr/002-database-auth-and-tenancy.md))

---

## 1. Objective
Provide a lightweight, distraction-free task list tailored to trading and finance workflows — capturing follow-up **research**, **possible trades**, and **education topics** without needing a separate project management app.

## 2. Core Requirements
- **Categories (Fixed in Phase 1):** `Research`, `Trade Idea`, `Education` (workspace-scoped per [ADR-002](../adr/002-database-auth-and-tenancy.md); custom categories deferred).
- **Fields:**
  - `title` (required)
  - `category` (`research | trade_idea | education`)
  - `status` (`todo | done`)
  - `priority` (`low | medium | high`, optional)
  - `due_date` (`DATE`, optional)
  - `asset_symbol` (optional, e.g., `AAPL`, `ETH` — links naturally to Phase 2/3 research later)
  - `notes` / `link` (optional quick context or URL)
- **Quick Add & Inline Actions:** Single input bar at the top to add a task in <3 seconds (supports keyboard `Enter`), plus inline edit, complete toggle, and delete.
- **Filtering & Ordering:** Filter by category (`All | Research | Trade Idea | Education`) and toggle completed items. Default sort: incomplete first → due date (earliest first) → priority (`high` → `low`) → newest first (no manual drag-and-drop in Phase 1).

## 3. Data Model (Aligned with ADR-002)

- `todos` (scoped by indexed `workspace_id` with Postgres RLS):
  - `id`, `workspace_id`
  - `title` (required text)
  - `category` (`'research' | 'trade_idea' | 'education'`)
  - `status` (`'todo' | 'done'`, default `'todo'`)
  - `priority` (`'low' | 'medium' | 'high'`, nullable)
  - `due_date` (`DATE`, nullable)
  - `asset_symbol` (optional text)
  - `notes` (optional text)
  - `link` (optional text)
  - `completed_at` (`TIMESTAMPTZ`, nullable)
  - `created_at`, `updated_at` (`TIMESTAMPTZ`)

## 4. UX / UI Sketch

### Desktop View
```text
+-------------------------------------------------------------------+
|  TENDA    [ PnL Dashboard ]  [ Todo * ]  [ News (soon) ]   [User] |
+-------------------------------------------------------------------+
|                                                                   |
|  Action List                                                      |
|  +---------------------------------------------+  +------------+  |
|  | + Add research, trade idea, or topic...     |  | Category v |  |
|  +---------------------------------------------+  +------------+  |
|                                                                   |
|  [ All (5) ]  [ Research (2) ]  [ Trade Idea (2) ]  [ Edu (1) ]   |
|                                               [ ] Show completed  |
|  ---------------------------------------------------------------  |
|  [ ] Read Q4 earnings call for NVDA        [Research]  NVDA  High |
|  [ ] Watch LEAPs pricing & delta video     [Education]       Med  |
|  [ ] Review ETH support zone at $2,800     [Trade Idea] ETH  Med  |
|  [ ] Compare OKX vs Binance perp fees      [Research]        Low  |
|  [ ] Plan sizing for next swing entry      [Trade Idea]      High |
|                                                                   |
|  > Completed (3)                                                  |
+-------------------------------------------------------------------+
```

### Mobile View (Compact)
```text
+-------------------------------+
| Tenda  Todo             [ + ] |
+-------------------------------+
| [All][Research][Trade][Edu]   |
+-------------------------------+
| [ ] Read NVDA Q4 earnings     |
|     Research · NVDA · High    |
+-------------------------------+
| [ ] Watch LEAPs delta video   |
|     Education · Med           |
+-------------------------------+
| [ ] ETH support at $2,800     |
|     Trade Idea · ETH · Med    |
+-------------------------------+
|  [ PnL ]   [ Todo* ]  [Menu]  |
+-------------------------------+
```

## 5. Future Connections (Phase 2 & 3)
- Clicking a `Research` todo can launch an AI research thread (Phase 3).
- Clicking an `Education` todo can generate a mini-course on that topic (Phase 3).
- Clicking a `Trade Idea` can convert into a logged trade when closed.
