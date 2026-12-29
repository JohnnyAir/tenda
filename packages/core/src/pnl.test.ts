import Decimal from "decimal.js";
import { describe, expect, it } from "vitest";
import {
  aggregateDailyPnl,
  computeAnalytics,
  computeEquityCurve,
  computeHeatmapDays,
  deriveRealizedPnl,
  formatDecimal,
  getPeriodDateRange,
} from "./pnl.js";
import { createTradeInputSchema } from "./schemas.js";

describe("decimal.js PnL precision", () => {
  it("avoids IEEE-754 drift on 0.1 + 0.2 and 8-decimal crypto amounts", () => {
    const sum = new Decimal("0.1").plus("0.2");
    expect(formatDecimal(sum)).toBe("0.3");

    const pnl = deriveRealizedPnl({
      buyAmount: "1.00000001",
      sellAmount: "1.00000009",
      fees: "0.00000003",
    });
    expect(pnl).toBe("0.00000005");
  });

  it("handles negative PnL when buy + fees exceed sell", () => {
    expect(
      deriveRealizedPnl({
        buyAmount: "500.25",
        sellAmount: "450.00",
        fees: "2.75",
      }),
    ).toBe("-53");
  });
});

describe("createTradeInputSchema", () => {
  const accountId = "11111111-1111-4111-8111-111111111111";

  it("accepts direct realized PnL", () => {
    const result = createTradeInputSchema.safeParse({
      accountId,
      closedAt: "2026-12-20",
      realizedPnl: "125.50",
    });
    expect(result.success).toBe(true);
  });

  it("accepts buy/sell mode without direct realized PnL", () => {
    const result = createTradeInputSchema.safeParse({
      accountId,
      closedAt: "2026-12-20",
      buyAmount: "1000",
      sellAmount: "1200",
      fees: "5",
    });
    expect(result.success).toBe(true);
  });

  it("rejects individual trade with tradeCount > 1", () => {
    const result = createTradeInputSchema.safeParse({
      accountId,
      entryType: "trade",
      tradeCount: 3,
      closedAt: "2026-12-20",
      realizedPnl: "50",
    });
    expect(result.success).toBe(false);
  });

  it("accepts daily_summary with tradeCount > 1", () => {
    const result = createTradeInputSchema.safeParse({
      accountId,
      entryType: "daily_summary",
      tradeCount: 12,
      closedAt: "2026-12-20",
      realizedPnl: "340.10",
    });
    expect(result.success).toBe(true);
  });
});

describe("heatmap percentile bucketing", () => {
  it("buckets positive and negative days into 4 quartiles independently despite outliers", () => {
    const daily = aggregateDailyPnl(
      [
        { closedAt: "2026-12-01", realizedPnl: "10", tradeCount: 1 },
        { closedAt: "2026-12-02", realizedPnl: "20", tradeCount: 1 },
        { closedAt: "2026-12-03", realizedPnl: "30", tradeCount: 1 },
        { closedAt: "2026-12-04", realizedPnl: "10000", tradeCount: 1 },
        { closedAt: "2026-12-05", realizedPnl: "-10", tradeCount: 1 },
        { closedAt: "2026-12-06", realizedPnl: "-25", tradeCount: 1 },
        { closedAt: "2026-12-07", realizedPnl: "-50", tradeCount: 1 },
        { closedAt: "2026-12-08", realizedPnl: "-5000", tradeCount: 1 },
        { closedAt: "2026-12-09", realizedPnl: "0", tradeCount: 1 },
      ],
      [],
    );

    const heatmap = computeHeatmapDays(daily);
    const byDate = new Map(heatmap.map((d) => [d.date, d.intensity]));

    expect(byDate.get("2026-12-01")).toBe(1);
    expect(byDate.get("2026-12-02")).toBe(2);
    expect(byDate.get("2026-12-03")).toBe(3);
    expect(byDate.get("2026-12-04")).toBe(4);
    expect(byDate.get("2026-12-05")).toBe(-1);
    expect(byDate.get("2026-12-06")).toBe(-2);
    expect(byDate.get("2026-12-07")).toBe(-3);
    expect(byDate.get("2026-12-08")).toBe(-4);
    expect(byDate.get("2026-12-09")).toBe(0);
  });
});

describe("equity curve & analytics", () => {
  const accA = { id: "acc-a", name: "Binance", currency: "USD", isArchived: false };
  const accB = { id: "acc-b", name: "IBKR", currency: "USD", isArchived: false };

  it("computes period-relative equity curve starting at 0 in selected window", () => {
    const daily = aggregateDailyPnl(
      [
        { closedAt: "2026-11-01", realizedPnl: "500", tradeCount: 1 },
        { closedAt: "2026-12-21", realizedPnl: "100", tradeCount: 1 },
        { closedAt: "2026-12-23", realizedPnl: "-40", tradeCount: 1 },
      ],
      [],
    );
    const range = getPeriodDateRange("1W", "2026-12-27");
    const curve = computeEquityCurve(daily, range.from, range.to);

    expect(curve[0]?.date).toBe("2026-12-21");
    expect(curve[0]?.cumulativePnl).toBe("100");
    expect(curve.at(-1)?.cumulativePnl).toBe("60");
  });

  it("computes trade win rate over entry_type=trade only while including daily_summary in total PnL and daily win rate", () => {
    const analytics = computeAnalytics({
      accounts: [accA, accB],
      trades: [
        {
          accountId: "acc-a",
          entryType: "trade",
          tradeCount: 1,
          closedAt: "2026-12-20",
          realizedPnl: "200",
        },
        {
          accountId: "acc-a",
          entryType: "trade",
          tradeCount: 1,
          closedAt: "2026-12-20",
          realizedPnl: "-50",
        },
        {
          accountId: "acc-b",
          entryType: "daily_summary",
          tradeCount: 10,
          closedAt: "2026-12-21",
          realizedPnl: "-100",
        },
      ],
      capitalFlows: [
        { accountId: "acc-a", flowDate: "2026-12-01", type: "deposit", amount: "1000" },
        { accountId: "acc-b", flowDate: "2026-12-10", type: "withdrawal", amount: "500" },
      ],
      period: "1M",
      referenceDate: "2026-12-27",
    });

    expect(analytics.kpis.totalRealizedPnl).toBe("50");
    expect(analytics.kpis.totalTrades).toBe(12);
    expect(analytics.kpis.netCapitalDeployed).toBe("500");
    expect(analytics.kpis.roiPercent).toBe("10");
    expect(analytics.kpis.tradeWinRate).toBe("50");
    expect(analytics.kpis.avgWin).toBe("200");
    expect(analytics.kpis.avgLoss).toBe("-50");
    expect(analytics.kpis.dailyWinRate).toBe("50");
    expect(analytics.kpis.activeDays).toBe(2);
  });

  it("returns null ROI percent when net capital deployed is zero or negative", () => {
    const analytics = computeAnalytics({
      accounts: [accA],
      trades: [
        {
          accountId: "acc-a",
          entryType: "trade",
          tradeCount: 1,
          closedAt: "2026-12-25",
          realizedPnl: "100",
        },
      ],
      capitalFlows: [
        { accountId: "acc-a", flowDate: "2026-12-01", type: "deposit", amount: "100" },
        { accountId: "acc-a", flowDate: "2026-12-02", type: "withdrawal", amount: "150" },
      ],
      period: "1M",
      referenceDate: "2026-12-27",
    });

    expect(analytics.kpis.netCapitalDeployed).toBe("-50");
    expect(analytics.kpis.roiPercent).toBeNull();
  });
});
