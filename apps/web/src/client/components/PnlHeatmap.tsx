import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { HeatmapDay } from "@tenda/core";
import { useMemo, useState } from "react";
import { formatMoney, pnlTextClass } from "../lib/format.js";

interface PnlHeatmapProps {
  days: HeatmapDay[];
  selectedDate: string | null;
  onSelectDate: (date: string | null) => void;
}

const INTENSITY_VARS: Record<HeatmapDay["intensity"], string> = {
  "-4": "var(--heatmap-loss-4)",
  "-3": "var(--heatmap-loss-3)",
  "-2": "var(--heatmap-loss-2)",
  "-1": "var(--heatmap-loss-1)",
  0: "var(--heatmap-empty)",
  1: "var(--heatmap-gain-1)",
  2: "var(--heatmap-gain-2)",
  3: "var(--heatmap-gain-3)",
  4: "var(--heatmap-gain-4)",
};

function isoFromDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * GitHub-style daily realized PnL calendar heatmap (PRD-01 / ADR-004).
 * Full 53-week (1-year) responsive grid using semantic --heatmap-* OKLCH tokens.
 */
export function PnlHeatmap({ days, selectedDate, onSelectDate }: PnlHeatmapProps) {
  const [hovered, setHovered] = useState<HeatmapDay | null>(null);

  const dayMap = useMemo(() => new Map(days.map((d) => [d.date, d])), [days]);

  const totalWeeks = 53;

  const { weeks, monthLabels } = useMemo(() => {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const endDayOfWeek = today.getUTCDay();
    const start = new Date(today);
    start.setUTCDate(today.getUTCDate() - endDayOfWeek - (totalWeeks - 1) * 7);

    const grid: { date: string; day: HeatmapDay | null; isFuture: boolean }[][] = [];
    const labels: { weekIndex: number; label: string }[] = [];
    let lastMonth = -1;

    const cursor = new Date(start);
    for (let w = 0; w < totalWeeks; w++) {
      const col: { date: string; day: HeatmapDay | null; isFuture: boolean }[] = [];
      for (let d = 0; d < 7; d++) {
        const iso = isoFromDate(cursor);
        const month = cursor.getUTCMonth();
        if (d === 0 && month !== lastMonth) {
          labels.push({
            weekIndex: w,
            label: cursor.toLocaleString("en-US", { month: "short", timeZone: "UTC" }),
          });
          lastMonth = month;
        }
        col.push({
          date: iso,
          day: dayMap.get(iso) ?? null,
          isFuture: cursor.getTime() > today.getTime(),
        });
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
      grid.push(col);
    }
    return { weeks: grid, monthLabels: labels };
  }, [dayMap]);

  const inspected = hovered ?? (selectedDate ? (dayMap.get(selectedDate) ?? null) : null);

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
        <div>
          <CardTitle>Daily Realized PnL Heatmap</CardTitle>
          <CardDescription>
            53-week percentile intensity (4 shades profit / 4 shades loss). Click a day to inspect.
          </CardDescription>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          <span>Loss</span>
          {([-4, -3, -2, -1, 0, 1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              className="h-2.5 w-2.5 rounded-[2px]"
              style={{ backgroundColor: INTENSITY_VARS[lvl] }}
              aria-hidden="true"
            />
          ))}
          <span>Profit</span>
        </div>
      </CardHeader>

      <CardContent>
        <div className="overflow-x-auto pb-2">
          <div className="w-full min-w-[760px]">
            {/* Month labels */}
            <div
              className="mb-1.5 grid items-center gap-[3px] font-mono text-[10px] text-muted-foreground"
              style={{ gridTemplateColumns: `28px repeat(${totalWeeks}, minmax(0, 1fr))` }}
            >
              <div />
              {weeks.map((week, wIdx) => {
                const found = monthLabels.find((m) => m.weekIndex === wIdx);
                const weekKey = week[0]?.date ?? `m-${wIdx}`;
                return (
                  <div key={weekKey} className="overflow-visible whitespace-nowrap">
                    {found?.label ?? ""}
                  </div>
                );
              })}
            </div>

            <div
              className="grid gap-[3px]"
              style={{ gridTemplateColumns: `28px repeat(${totalWeeks}, minmax(0, 1fr))` }}
            >
              {/* Day labels */}
              <div className="grid grid-rows-7 gap-[3px] pr-1 font-mono text-[10px] text-muted-foreground">
                <span />
                <span className="flex items-center">Mon</span>
                <span />
                <span className="flex items-center">Wed</span>
                <span />
                <span className="flex items-center">Fri</span>
                <span />
              </div>

              {/* Week columns */}
              {weeks.map((week) => (
                <div key={week[0]?.date} className="grid grid-rows-7 gap-[3px]">
                  {week.map((cell) => {
                    if (cell.isFuture) {
                      return <div key={cell.date} className="aspect-square w-full" />;
                    }
                    const intensity = cell.day?.intensity ?? 0;
                    const isSelected = selectedDate === cell.date;
                    return (
                      <button
                        key={cell.date}
                        type="button"
                        onMouseEnter={() => setHovered(cell.day)}
                        onMouseLeave={() => setHovered(null)}
                        onClick={() => onSelectDate(isSelected ? null : cell.date)}
                        title={
                          cell.day
                            ? `${cell.date}: ${formatMoney(cell.day.realizedPnl, { signed: true })} (${cell.day.tradeCount} trade${cell.day.tradeCount === 1 ? "" : "s"})`
                            : `${cell.date}: No activity`
                        }
                        style={{ backgroundColor: INTENSITY_VARS[intensity] }}
                        className={`aspect-square w-full rounded-[2px] transition-transform hover:scale-110 cursor-pointer ${
                          isSelected ? "ring-2 ring-primary ring-offset-1 ring-offset-card" : ""
                        }`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Selected / Hovered Day Details */}
        <div className="mt-3 flex min-h-[38px] flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs">
          {inspected ? (
            <>
              <div className="flex flex-wrap items-center gap-4">
                <span className="font-numeric font-medium text-foreground">{inspected.date}</span>
                <span
                  className={`font-numeric font-semibold ${pnlTextClass(inspected.realizedPnl)}`}
                >
                  PnL: {formatMoney(inspected.realizedPnl, { signed: true })}
                </span>
                <span className="text-muted-foreground">
                  Trades:{" "}
                  <strong className="font-numeric text-foreground">{inspected.tradeCount}</strong>
                </span>
                <span className="text-muted-foreground">
                  Net Capital Flow:{" "}
                  <strong className="font-numeric text-foreground">
                    {formatMoney(inspected.netCapitalFlow, { signed: true })}
                  </strong>
                </span>
              </div>
              {selectedDate && (
                <button
                  type="button"
                  onClick={() => onSelectDate(null)}
                  className="text-[11px] text-primary underline underline-offset-2 hover:text-primary/80 cursor-pointer"
                >
                  Clear day filter
                </button>
              )}
            </>
          ) : (
            <span className="text-muted-foreground">
              Hover or click any square to view realized PnL, trade count, and capital flows.
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
