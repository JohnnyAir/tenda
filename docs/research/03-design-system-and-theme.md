# Research 03: Design System, UI Framework & Theme Direction

**Status:** Completed (Decisions recorded in [ADR-004](../adr/004-design-system-and-theme.md))
**Goal:** Choose a UI component framework, theming workflow, and distinctive visual direction for Tenda so the app feels sharp, intentional, and purpose-built for personal finance and trading — rather than bland or generic.

---

## 1. Why the Current UI Feels Bland
Our Phase 1 scaffold uses raw Tailwind utility classes with a flat `zinc-950 / zinc-900` dark palette and default system sans-serif font. That gets functionality shipped quickly, but leaves clear visual gaps:
- **Weak surface hierarchy:** Cards, modal sheets, inputs, and background all sit too close in lightness and border contrast.
- **No intentional typography:** Default system font without a paired monospace (`tabular-nums`) face for financial figures, prices, percentages, and dates.
- **Conflated brand vs. semantic color:** Emerald green is currently doing double duty as both the primary UI button accent *and* "profit green", reducing visual clarity.
- **Ad-hoc primitives:** Hand-rolled modals, selects, checkboxes, and buttons lack consistent focus states, keyboard accessibility, and polished transitions.

---

## 2. Design Framework Options

| Option | Pros | Cons | Verdict |
|---|---|---|---|
| **shadcn/ui** *(Radix / Base UI + Tailwind v4 + CSS variables)* | Full ownership of component source in repo; native Tailwind v4 & OKLCH tokens; integrates directly with Recharts, `shadcn.io/theme`, and `tweakcn.com`; zero heavy runtime; accessible dialogs/popovers/tabs/selects/command palette (`cmdk`). | Default Zinc theme looks generic unless customized with deliberate tokens and typography. | **Recommended** |
| **Mantine UI** | Batteries-included (DatePicker, MultiSelect, Spotlight, Charts, Notifications) — fast for complex finance forms out of the box. | Heavier bundle; harder to fully escape the recognizable "Mantine look"; fights our existing Tailwind v4 setup. | Good alternative if speed > bespoke feel |
| **HeroUI / Chakra / MUI** | Complete widget libraries with built-in animations and themes. | Heavy styling abstraction / runtime overhead; awkward fit alongside Tailwind v4 and Tauri lightweight bundle goals. | Not recommended |
| **Custom Design System from Scratch** *(Tailwind + raw headless primitives)* | Maximum visual uniqueness and zero third-party conventions. | High ongoing maintenance for accessibility, keyboard nav, dialogs, date pickers, and popovers. In practice, `shadcn/ui` *is* this pattern with the accessible plumbing already solved. | Unnecessary overhead |

---

## 3. Theme Sources & Aesthetic Directions

Using `shadcn/ui` does **not** mean looking like every other starter template. We can pull a starting preset from a visual builder and layer Tenda's own finance-specific tokens on top:

- **Preset Sources:**
  - **[shadcn.io/theme](https://www.shadcn.io/theme):** Curated theme presets bundling base/accent/chart colors, typography, radius, and styles into clean CSS variables.
  - **[tweakcn.com](https://tweakcn.com):** Visual Tailwind v4 OKLCH theme editor with community presets (e.g., *Supabase*, *Vercel*, *Amber Minimal*, *Graphite*, *Catppuccin*, *Claude / Warm*) and instant CSS variable export.

### 4 Visual Directions to Consider

| Direction | Palette & Surfaces | Typography | Feel / Inspiration |
|---|---|---|---|
| **A. Terminal Pro** *(Dark-First)* | Deep charcoal-obsidian canvas, subtle hairline borders, layered card elevations, crisp amber/blue/slate brand accent decoupled from profit/loss green & red. | `Geist` or `Inter` UI + `JetBrains Mono` (`tabular-nums`) for numbers/dates | Linear × TradingView |
| **B. Warm Editorial Finance** | Warm espresso/stone dark mode (and warm paper light mode), soft rounded surfaces, restrained accent color, generous breathing room. | Refined geometric/editorial sans + crisp tabular mono figures | Copilot Money × Mercury |
| **C. Swiss Precision** *(Monochrome Chrome)* | Strictly monochrome UI chrome (black/white/grays) in both light & dark modes — **only** realized PnL, heatmap intensity, and critical alerts carry color. | Clean neo-grotesk (`Inter` / `Geist`) + mono figures | Stripe × Vercel |
| **D. Community Preset + Custom PnL Layer** | Start from a specific `shadcn.io/theme` or `tweakcn.com` community preset, paste its OKLCH variables into `index.css`, and add Tenda's semantic PnL tokens on top. | Preset's paired font + tabular mono override for financial data | Fast, remixable, easy to iterate |

---

## 4. Finance-Specific Design Tokens (On Top of Any Theme)

Regardless of the base preset, Tenda needs a dedicated semantic token layer inside `apps/web/src/client/index.css`:
- **Decoupled Brand vs. PnL Colors:** Primary CTA/focus accent (`--primary`) separated from financial semantics (`--pnl-profit`, `--pnl-loss`, `--pnl-neutral`).
- **Heatmap Ramps:** `--heatmap-gain-1..4`, `--heatmap-loss-1..4`, `--heatmap-empty` mapped cleanly for both dark and light modes.
- **Surface Elevation Ladder:** Distinct `--background` (canvas) → `--card` (panel) → `--popover` (elevated modal/dropdown) → `--muted` (subtle well/inset).
- **Data Typography Utility:** `.font-numeric` (`font-mono tabular-nums tracking-tight`) applied consistently to PnL KPIs, prices, ROI %, trade tables, and heatmap tooltips.
- **Shared Chart Tokens:** `--chart-1..5`, `--chart-grid`, and `--chart-axis` so Recharts automatically updates when switching themes or light/dark mode.

---

## 5. Final Decisions

All open design decisions are resolved and accepted in [ADR-004](../adr/004-design-system-and-theme.md):
1. **UI Framework:** `shadcn/ui` + Tailwind CSS v4 (source-owned primitives in `apps/web/src/client/components/ui/`).
2. **Theme Strategy:** Bespoke Tenda OKLCH token sheet in `index.css` formatted identically to `shadcn.io/theme` / `tweakcn.com` exports, plus dedicated `--pnl-*`, `--heatmap-*`, and `--chart-*` semantic layers.
3. **Aesthetic Direction:** **Terminal Pro** (Linear × TradingView × Bloomberg) — deep obsidian surfaces, hairline borders, and a **Warm Amber / Gold** primary brand accent decoupled from emerald/rose profit & loss semantics.
4. **Color Mode Policy:** **Dark-default with a persisted Light mode toggle** (`localStorage` key `tenda-theme`).
5. **Typography & Density:** **Geist** (UI) + **JetBrains Mono** (`tabular-nums` via `.font-numeric` for all numbers/dates), compact trading-friendly density with `0.5rem` base radius.
