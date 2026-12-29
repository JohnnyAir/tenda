# ADR-004: Design System, UI Framework & Theme Architecture

- **Status:** Accepted
- **Date:** 2026-12-28
- **Related Research:** [03-design-system-and-theme.md](../research/03-design-system-and-theme.md)

## Context
Tenda's initial Phase 1 UI relied on raw Tailwind utility classes, a flat `zinc-950 / zinc-900` dark palette, default system typography, and emerald green overloaded as both the primary brand accent and "profit green". The app needs a cohesive, accessible, distinctive design system suitable for dense trading PnL analytics, charts, and daily workflows across desktop and mobile — without heavy runtime overhead or looking like an unstyled starter template.

## Decision
1. **UI Component Framework:** Use **`shadcn/ui` + Tailwind CSS v4** with source-owned accessible primitives (built on Radix UI) living in `apps/web/src/client/components/ui/` and configured via `apps/web/components.json`.
2. **Aesthetic Direction — Terminal Pro:** Model the visual language after *Linear × TradingView × Bloomberg*:
   - **Surface Hierarchy:** Deep obsidian canvas (`--background`) → layered `--card` → elevated `--popover` → inset `--muted`, separated by crisp hairline borders (`--border`).
   - **Decoupled Brand vs. Financial Semantics:**
     - **Primary Brand Accent (`--primary`):** **Warm Amber / Gold** for CTAs, active navigation indicators, focus rings, and key highlights.
     - **PnL Semantic Layer:** **Emerald** (profit) and **Rose** (loss) strictly reserved for financial data (`--pnl-profit`, `--pnl-loss`, `--pnl-neutral`) plus 4-step heatmap ramps (`--heatmap-gain-1..4`, `--heatmap-loss-1..4`, `--heatmap-empty`).
   - **Shared Chart Tokens:** `--chart-1..5`, `--chart-grid`, and `--chart-axis` drive Recharts styling dynamically across themes.
3. **Color Mode Policy:** **Dark-default with a Light mode toggle** persisted in `localStorage` (`tenda-theme`), applied before first paint in `index.html` to prevent light-mode flash. Both `:root` (Light) and `.dark` (Dark) ship full OKLCH token definitions.
4. **Typography & Density:**
   - **UI Sans:** **Geist** (`--font-sans`).
   - **Financial / Data Mono:** **JetBrains Mono** (`--font-mono`) with `tabular-nums` via `.font-numeric` for all PnL figures, capital flows, ROI %, trade tables, and calendar dates.
   - **Density & Geometry:** Compact trading-friendly density with a `0.5rem` base border radius and hairline borders.
5. **Token Format & Portability:** Author bespoke Tenda **OKLCH CSS variables** in `apps/web/src/client/index.css` formatted identically to `shadcn.io/theme` and `tweakcn.com` exports so tokens remain paste-compatible with visual theme editors.

## Consequences
### Positive
- Distinctive, high-contrast fintech visual identity where Warm Amber UI chrome never clashes with emerald/rose PnL signals.
- Full accessibility (focus traps, Escape handling, keyboard nav, ARIA semantics) via Radix-backed `shadcn/ui` primitives.
- Dual OKLCH token sets keep both dark and light modes legible across cards, tables, heatmap, and Recharts.
- Zero runtime CSS-in-JS overhead; components live inside the repo and remain trivial to customize.

### Trade-offs / Risks
- Maintaining both dark and light OKLCH palettes requires checking contrast whenever new semantic colors are added.
- Web fonts (Geist, JetBrains Mono) load from Google Fonts (graceful system fallbacks apply offline).

### Reversibility
High. Because all theme decisions flow through CSS custom properties in `index.css`, swapping the visual preset or remixing it in `tweakcn.com` / `shadcn.io/theme` takes minutes without touching component code.
