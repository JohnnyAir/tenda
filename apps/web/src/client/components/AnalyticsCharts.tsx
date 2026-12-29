import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AccountBreakdownItem, EquityCurvePoint, PeriodBarPoint } from "@tenda/core";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMoney, pnlTextClass } from "../lib/format.js";

interface AnalyticsChartsProps {
  equityCurve: EquityCurvePoint[];
  periodBars: PeriodBarPoint[];
  accountBreakdown: AccountBreakdownItem[];
}

export function AnalyticsCharts({
  equityCurve,
  periodBars,
  accountBreakdown,
}: AnalyticsChartsProps) {
  // Convert decimal strings to numbers strictly at the Recharts rendering boundary (ADR-002)
  const curveData = equityCurve.map((p) => ({
    date: p.date,
    label: p.date.slice(5),
    value: Number(p.cumulativePnl),
    raw: p.cumulativePnl,
  }));

  const barData = periodBars.map((p) => ({
    label: p.label,
    date: p.date,
    value: Number(p.realizedPnl),
    raw: p.realizedPnl,
    tradeCount: p.tradeCount,
  }));

  const lastValue = curveData.at(-1)?.value ?? 0;
  const curveColor = lastValue >= 0 ? "var(--pnl-profit)" : "var(--pnl-loss)";

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {/* Cumulative Realized PnL (Period-relative) */}
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-baseline justify-between">
          <CardTitle>Cumulative Realized PnL</CardTitle>
          <span className="font-mono text-[10px] text-muted-foreground">
            Period-relative (starts at $0)
          </span>
        </CardHeader>
        <CardContent>
          {curveData.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-muted-foreground">
              No trades logged in this period yet.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={curveData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="pnlCurveFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={curveColor} stopOpacity={0.28} />
                      <stop offset="95%" stopColor={curveColor} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--chart-grid)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{
                      fill: "var(--chart-axis)",
                      fontSize: 10,
                      fontFamily: "var(--font-mono)",
                    }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    tick={{
                      fill: "var(--chart-axis)",
                      fontSize: 10,
                      fontFamily: "var(--font-mono)",
                    }}
                    axisLine={false}
                    tickLine={false}
                    width={62}
                    tickFormatter={(v: number) => `$${v}`}
                  />
                  <ReferenceLine y={0} stroke="var(--border)" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      borderColor: "var(--border)",
                      color: "var(--popover-foreground)",
                      borderRadius: "8px",
                      fontSize: "12px",
                      fontFamily: "var(--font-mono)",
                    }}
                    formatter={(_value, _name, item) => [
                      formatMoney((item.payload as { raw: string }).raw, { signed: true }),
                      "Cumulative PnL",
                    ]}
                    labelFormatter={(label) => `Date: ${String(label)}`}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke={curveColor}
                    strokeWidth={2}
                    fill="url(#pnlCurveFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Account Contribution Breakdown */}
      <Card>
        <CardHeader className="flex-row items-baseline justify-between">
          <CardTitle>Account Breakdown</CardTitle>
          <span className="font-mono text-[10px] text-muted-foreground">PnL share</span>
        </CardHeader>
        <CardContent>
          {accountBreakdown.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-muted-foreground">
              Create a trading account to see breakdown.
            </div>
          ) : (
            <div className="space-y-3.5">
              {accountBreakdown.map((acc) => {
                const widthPct = acc.sharePercent ? Math.min(100, Number(acc.sharePercent)) : 0;
                const positive = Number(acc.realizedPnl) >= 0;
                return (
                  <div key={acc.accountId} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="truncate font-medium text-foreground">
                          {acc.accountName}
                        </span>
                        {acc.isArchived && <Badge variant="outline">Archived</Badge>}
                      </div>
                      <span
                        className={`font-numeric font-semibold ${pnlTextClass(acc.realizedPnl)}`}
                      >
                        {formatMoney(acc.realizedPnl, { signed: true })}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: positive ? "var(--pnl-profit)" : "var(--pnl-loss)",
                        }}
                      />
                    </div>
                    <div className="flex justify-between font-numeric text-[10px] text-muted-foreground">
                      <span>
                        {acc.tradeCount} trade{acc.tradeCount === 1 ? "" : "s"}
                      </span>
                      <span>Cap: {formatMoney(acc.netCapitalDeployed)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Period PnL Bar Chart */}
      <Card className="lg:col-span-3">
        <CardHeader className="flex-row items-baseline justify-between">
          <CardTitle>Period PnL Bars</CardTitle>
          <span className="font-mono text-[10px] text-muted-foreground">
            Net profit / loss per bucket
          </span>
        </CardHeader>
        <CardContent>
          {barData.length === 0 ? (
            <div className="flex h-48 items-center justify-center text-xs text-muted-foreground">
              No period activity yet.
            </div>
          ) : (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--chart-grid)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{
                      fill: "var(--chart-axis)",
                      fontSize: 10,
                      fontFamily: "var(--font-mono)",
                    }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{
                      fill: "var(--chart-axis)",
                      fontSize: 10,
                      fontFamily: "var(--font-mono)",
                    }}
                    axisLine={false}
                    tickLine={false}
                    width={62}
                    tickFormatter={(v: number) => `$${v}`}
                  />
                  <ReferenceLine y={0} stroke="var(--border)" />
                  <Tooltip
                    cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      borderColor: "var(--border)",
                      color: "var(--popover-foreground)",
                      borderRadius: "8px",
                      fontSize: "12px",
                      fontFamily: "var(--font-mono)",
                    }}
                    formatter={(_value, _name, item) => [
                      formatMoney((item.payload as { raw: string }).raw, { signed: true }),
                      "Net PnL",
                    ]}
                  />
                  <Bar dataKey="value" radius={[3, 3, 0, 0]}>
                    {barData.map((entry) => (
                      <Cell
                        key={entry.date}
                        fill={entry.value >= 0 ? "var(--pnl-profit)" : "var(--pnl-loss)"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
