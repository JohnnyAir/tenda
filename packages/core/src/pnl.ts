import Decimal from "decimal.js";
import type { Account, CapitalFlow, PeriodFilter, Trade } from "./schemas.js";

// Configure high precision for financial arithmetic
Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

/** Format a Decimal to a clean decimal string with up to 8 decimal places (trailing zeros stripped). */
export function formatDecimal(value: Decimal, maxScale = 8): string {
  const fixed = value.toFixed(maxScale);
  if (!fixed.includes(".")) return fixed;
  const trimmed = fixed.replace(/\.?0+$/, "");
  return trimmed === "-0" ? "0" : trimmed;
}

/** Derive realized PnL = sellAmount - buyAmount - fees using exact decimal arithmetic. */
export function deriveRealizedPnl(params: {
  buyAmount: string;
  sellAmount: string;
  fees?: string | null;
}): string {
  const buy = new Decimal(params.buyAmount);
  const sell = new Decimal(params.sellAmount);
  const fees = params.fees ? new Decimal(params.fees) : new Decimal(0);
  return formatDecimal(sell.minus(buy).minus(fees));
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function parseUtcDate(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

function addDays(isoDate: string, days: number): string {
  const d = parseUtcDate(isoDate);
  d.setUTCDate(d.getUTCDate() + days);
  return toIsoDate(d);
}

export interface DateRange {
  from: string | null;
  to: string;
}

export function getPeriodDateRange(period: PeriodFilter, referenceDate?: string): DateRange {
  const to = referenceDate ?? toIsoDate(new Date());
  const ref = parseUtcDate(to);

  switch (period) {
    case "1D":
      return { from: to, to };
    case "1W":
      return { from: addDays(to, -6), to };
    case "1M":
      return { from: addDays(to, -29), to };
    case "YTD": {
      const jan1 = `${ref.getUTCFullYear()}-01-01`;
      return { from: jan1, to };
    }
    case "1Y":
      return { from: addDays(to, -364), to };
    case "All":
      return { from: null, to };
  }
}

export interface DailyAggregate {
  date: string;
  realizedPnl: string;
  tradeCount: number;
  deposits: string;
  withdrawals: string;
  netCapitalFlow: string;
}

export function aggregateDailyPnl(
  trades: readonly Pick<Trade, "closedAt" | "realizedPnl" | "tradeCount">[],
  capitalFlows: readonly Pick<CapitalFlow, "flowDate" | "type" | "amount">[],
): Map<string, DailyAggregate> {
  const buckets = new Map<
    string,
    { pnl: Decimal; tradeCount: number; deposits: Decimal; withdrawals: Decimal }
  >();

  const getBucket = (date: string) => {
    let bucket = buckets.get(date);
    if (!bucket) {
      bucket = {
        pnl: new Decimal(0),
        tradeCount: 0,
        deposits: new Decimal(0),
        withdrawals: new Decimal(0),
      };
      buckets.set(date, bucket);
    }
    return bucket;
  };

  for (const trade of trades) {
    const bucket = getBucket(trade.closedAt);
    bucket.pnl = bucket.pnl.plus(new Decimal(trade.realizedPnl));
    bucket.tradeCount += trade.tradeCount;
  }

  for (const flow of capitalFlows) {
    const bucket = getBucket(flow.flowDate);
    const amt = new Decimal(flow.amount);
    if (flow.type === "deposit") {
      bucket.deposits = bucket.deposits.plus(amt);
    } else {
      bucket.withdrawals = bucket.withdrawals.plus(amt);
    }
  }

  const result = new Map<string, DailyAggregate>();
  const sortedDates = Array.from(buckets.keys()).sort();
  for (const date of sortedDates) {
    const b = buckets.get(date)!;
    result.set(date, {
      date,
      realizedPnl: formatDecimal(b.pnl),
      tradeCount: b.tradeCount,
      deposits: formatDecimal(b.deposits),
      withdrawals: formatDecimal(b.withdrawals),
      netCapitalFlow: formatDecimal(b.deposits.minus(b.withdrawals)),
    });
  }
  return result;
}

export interface HeatmapDay extends DailyAggregate {
  /** -4..-1 for loss quartiles, 0 for empty/break-even, 1..4 for profit quartiles. */
  intensity: -4 | -3 | -2 | -1 | 0 | 1 | 2 | 3 | 4;
}

/**
 * Percentile-based intensity bucket (1..4) for a sorted ascending array of strictly positive magnitudes.
 * Adapts automatically as account size grows and resists outlier washout.
 */
function bucketMagnitude(value: Decimal, sortedPositiveMagnitudes: Decimal[]): 1 | 2 | 3 | 4 {
  const n = sortedPositiveMagnitudes.length;
  if (n === 0) return 1;
  // Find count of elements <= value (inclusive percentile rank)
  let countLe = 0;
  for (const mag of sortedPositiveMagnitudes) {
    if (mag.lte(value)) countLe++;
    else break;
  }
  const pct = countLe / n;
  if (pct <= 0.25) return 1;
  if (pct <= 0.5) return 2;
  if (pct <= 0.75) return 3;
  return 4;
}

export function computeHeatmapDays(dailyAggregates: Map<string, DailyAggregate>): HeatmapDay[] {
  const entries = Array.from(dailyAggregates.values()).sort((a, b) => a.date.localeCompare(b.date));

  const positiveMags: Decimal[] = [];
  const negativeMags: Decimal[] = [];

  for (const day of entries) {
    const pnl = new Decimal(day.realizedPnl);
    if (pnl.gt(0)) positiveMags.push(pnl);
    else if (pnl.lt(0)) negativeMags.push(pnl.abs());
  }

  positiveMags.sort((a, b) => a.cmp(b));
  negativeMags.sort((a, b) => a.cmp(b));

  return entries.map((day) => {
    const pnl = new Decimal(day.realizedPnl);
    let intensity: HeatmapDay["intensity"] = 0;
    if (pnl.gt(0)) {
      intensity = bucketMagnitude(pnl, positiveMags);
    } else if (pnl.lt(0)) {
      intensity = -bucketMagnitude(pnl.abs(), negativeMags) as -1 | -2 | -3 | -4;
    }
    return { ...day, intensity };
  });
}

export interface EquityCurvePoint {
  date: string;
  dailyPnl: string;
  cumulativePnl: string;
}

/**
 * Period-relative cumulative realized PnL curve starting at "0" at the beginning of the window.
 */
export function computeEquityCurve(
  dailyAggregates: Map<string, DailyAggregate>,
  from: string | null,
  to: string,
): EquityCurvePoint[] {
  const activeDates = Array.from(dailyAggregates.keys())
    .filter((d) => (from === null || d >= from) && d <= to)
    .sort();

  if (activeDates.length === 0) {
    return [];
  }

  const startDate = from ?? activeDates[0]!;
  const points: EquityCurvePoint[] = [];
  let cumulative = new Decimal(0);

  // Guard against overly huge date spans in "All" mode by iterating active dates when span > 400 days
  const spanDays = Math.floor(
    (parseUtcDate(to).getTime() - parseUtcDate(startDate).getTime()) / (24 * 60 * 60 * 1000),
  );

  if (spanDays <= 400) {
    for (let cursor = startDate; cursor <= to; cursor = addDays(cursor, 1)) {
      const agg = dailyAggregates.get(cursor);
      const daily = agg ? new Decimal(agg.realizedPnl) : new Decimal(0);
      cumulative = cumulative.plus(daily);
      points.push({
        date: cursor,
        dailyPnl: formatDecimal(daily),
        cumulativePnl: formatDecimal(cumulative),
      });
    }
  } else {
    for (const date of activeDates) {
      const agg = dailyAggregates.get(date)!;
      const daily = new Decimal(agg.realizedPnl);
      cumulative = cumulative.plus(daily);
      points.push({
        date,
        dailyPnl: formatDecimal(daily),
        cumulativePnl: formatDecimal(cumulative),
      });
    }
  }

  return points;
}

export interface PeriodBarPoint {
  label: string;
  date: string;
  realizedPnl: string;
  tradeCount: number;
}

export interface AccountBreakdownItem {
  accountId: string;
  accountName: string;
  currency: string;
  isArchived: boolean;
  realizedPnl: string;
  netCapitalDeployed: string;
  tradeCount: number;
  sharePercent: string | null;
}

export interface AnalyticsKpis {
  totalRealizedPnl: string;
  netCapitalDeployed: string;
  totalDeposits: string;
  totalWithdrawals: string;
  /** Realized PnL / Net Capital Deployed as percentage string; null when Net Capital Deployed <= 0. */
  roiPercent: string | null;
  /** Computed strictly over entry_type === 'trade' rows. */
  tradeWinRate: string | null;
  avgWin: string | null;
  avgLoss: string | null;
  winningTrades: number;
  losingTrades: number;
  /** Computed across all active trading days (tradeCount > 0). */
  dailyWinRate: string | null;
  winningDays: number;
  losingDays: number;
  totalTrades: number;
  activeDays: number;
}

export interface AnalyticsResult {
  period: PeriodFilter;
  dateRange: DateRange;
  kpis: AnalyticsKpis;
  heatmap: HeatmapDay[];
  equityCurve: EquityCurvePoint[];
  periodBars: PeriodBarPoint[];
  accountBreakdown: AccountBreakdownItem[];
}

export function computeAnalytics(params: {
  accounts: readonly Pick<Account, "id" | "name" | "currency" | "isArchived">[];
  trades: readonly Pick<
    Trade,
    "accountId" | "entryType" | "tradeCount" | "closedAt" | "realizedPnl"
  >[];
  capitalFlows: readonly Pick<CapitalFlow, "accountId" | "flowDate" | "type" | "amount">[];
  period: PeriodFilter;
  referenceDate?: string;
}): AnalyticsResult {
  const dateRange = getPeriodDateRange(params.period, params.referenceDate);

  // Filter trades strictly within the selected period
  const periodTrades = params.trades.filter(
    (t) => (dateRange.from === null || t.closedAt >= dateRange.from) && t.closedAt <= dateRange.to,
  );

  // Capital flows in period (for daily heatmap tooltip) and cumulative up to period end (for Net Capital Deployed & ROI)
  const periodFlows = params.capitalFlows.filter(
    (f) => (dateRange.from === null || f.flowDate >= dateRange.from) && f.flowDate <= dateRange.to,
  );
  const cumulativeFlows = params.capitalFlows.filter((f) => f.flowDate <= dateRange.to);

  const dailyAggregates = aggregateDailyPnl(periodTrades, periodFlows);
  const heatmap = computeHeatmapDays(dailyAggregates);
  const equityCurve = computeEquityCurve(dailyAggregates, dateRange.from, dateRange.to);

  // Totals
  let totalPnl = new Decimal(0);
  let totalTrades = 0;

  let winningTrades = 0;
  let losingTrades = 0;
  let winSum = new Decimal(0);
  let lossSum = new Decimal(0);

  for (const t of periodTrades) {
    const pnl = new Decimal(t.realizedPnl);
    totalPnl = totalPnl.plus(pnl);
    totalTrades += t.tradeCount;

    if (t.entryType === "trade") {
      if (pnl.gt(0)) {
        winningTrades++;
        winSum = winSum.plus(pnl);
      } else if (pnl.lt(0)) {
        losingTrades++;
        lossSum = lossSum.plus(pnl);
      }
    }
  }

  let totalDeposits = new Decimal(0);
  let totalWithdrawals = new Decimal(0);
  const capitalByAccount = new Map<string, Decimal>();

  for (const f of cumulativeFlows) {
    const amt = new Decimal(f.amount);
    const prev = capitalByAccount.get(f.accountId) ?? new Decimal(0);
    if (f.type === "deposit") {
      totalDeposits = totalDeposits.plus(amt);
      capitalByAccount.set(f.accountId, prev.plus(amt));
    } else {
      totalWithdrawals = totalWithdrawals.plus(amt);
      capitalByAccount.set(f.accountId, prev.minus(amt));
    }
  }

  const netCapital = totalDeposits.minus(totalWithdrawals);
  const roiPercent = netCapital.gt(0)
    ? formatDecimal(totalPnl.div(netCapital).times(100), 2)
    : null;

  const decidedTrades = winningTrades + losingTrades;
  const tradeWinRate =
    decidedTrades > 0
      ? formatDecimal(new Decimal(winningTrades).div(decidedTrades).times(100), 2)
      : null;
  const avgWin = winningTrades > 0 ? formatDecimal(winSum.div(winningTrades), 2) : null;
  const avgLoss = losingTrades > 0 ? formatDecimal(lossSum.div(losingTrades), 2) : null;

  let activeDays = 0;
  let winningDays = 0;
  let losingDays = 0;
  for (const day of dailyAggregates.values()) {
    if (day.tradeCount > 0) {
      activeDays++;
      const pnl = new Decimal(day.realizedPnl);
      if (pnl.gt(0)) winningDays++;
      else if (pnl.lt(0)) losingDays++;
    }
  }
  const dailyWinRate =
    activeDays > 0 ? formatDecimal(new Decimal(winningDays).div(activeDays).times(100), 2) : null;

  // Period bars: daily for 1D/1W/1M, monthly for YTD/1Y/All
  let periodBars: PeriodBarPoint[];
  if (params.period === "1D" || params.period === "1W" || params.period === "1M") {
    periodBars = Array.from(dailyAggregates.values())
      .filter((d) => d.tradeCount > 0)
      .map((d) => ({
        label: d.date.slice(5),
        date: d.date,
        realizedPnl: d.realizedPnl,
        tradeCount: d.tradeCount,
      }));
  } else {
    const monthly = new Map<string, { pnl: Decimal; tradeCount: number }>();
    for (const d of dailyAggregates.values()) {
      if (d.tradeCount === 0) continue;
      const monthKey = d.date.slice(0, 7);
      const bucket = monthly.get(monthKey) ?? { pnl: new Decimal(0), tradeCount: 0 };
      bucket.pnl = bucket.pnl.plus(new Decimal(d.realizedPnl));
      bucket.tradeCount += d.tradeCount;
      monthly.set(monthKey, bucket);
    }
    periodBars = Array.from(monthly.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, bucket]) => ({
        label: month,
        date: `${month}-01`,
        realizedPnl: formatDecimal(bucket.pnl),
        tradeCount: bucket.tradeCount,
      }));
  }

  // Account contribution breakdown
  const pnlByAccount = new Map<string, { pnl: Decimal; tradeCount: number }>();
  for (const t of periodTrades) {
    const prev = pnlByAccount.get(t.accountId) ?? { pnl: new Decimal(0), tradeCount: 0 };
    prev.pnl = prev.pnl.plus(new Decimal(t.realizedPnl));
    prev.tradeCount += t.tradeCount;
    pnlByAccount.set(t.accountId, prev);
  }

  let absTotal = new Decimal(0);
  for (const acc of params.accounts) {
    const entry = pnlByAccount.get(acc.id);
    if (entry) absTotal = absTotal.plus(entry.pnl.abs());
  }

  const accountBreakdown: AccountBreakdownItem[] = params.accounts
    .map((acc) => {
      const entry = pnlByAccount.get(acc.id) ?? { pnl: new Decimal(0), tradeCount: 0 };
      const cap = capitalByAccount.get(acc.id) ?? new Decimal(0);
      const sharePercent = absTotal.gt(0)
        ? formatDecimal(entry.pnl.abs().div(absTotal).times(100), 2)
        : null;
      return {
        accountId: acc.id,
        accountName: acc.name,
        currency: acc.currency,
        isArchived: acc.isArchived,
        realizedPnl: formatDecimal(entry.pnl),
        netCapitalDeployed: formatDecimal(cap),
        tradeCount: entry.tradeCount,
        sharePercent,
      };
    })
    .sort((a, b) => new Decimal(b.realizedPnl).cmp(new Decimal(a.realizedPnl)));

  return {
    period: params.period,
    dateRange,
    kpis: {
      totalRealizedPnl: formatDecimal(totalPnl),
      netCapitalDeployed: formatDecimal(netCapital),
      totalDeposits: formatDecimal(totalDeposits),
      totalWithdrawals: formatDecimal(totalWithdrawals),
      roiPercent,
      tradeWinRate,
      avgWin,
      avgLoss,
      winningTrades,
      losingTrades,
      dailyWinRate,
      winningDays,
      losingDays,
      totalTrades,
      activeDays,
    },
    heatmap,
    equityCurve,
    periodBars,
    accountBreakdown,
  };
}
