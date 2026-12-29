import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { Account, AnalyticsResult, CapitalFlow, PeriodFilter, Trade } from "@tenda/core";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AnalyticsCharts } from "../components/AnalyticsCharts.js";
import { CapitalFlowModal } from "../components/CapitalFlowModal.js";
import { PnlHeatmap } from "../components/PnlHeatmap.js";
import { TradeModal } from "../components/TradeModal.js";
import { api } from "../lib/api.js";
import { formatMoney, formatPercent, pnlTextClass } from "../lib/format.js";

const PERIODS: PeriodFilter[] = ["1D", "1W", "1M", "YTD", "1Y", "All"];

interface DashboardPageProps {
  onGoToAccounts: () => void;
}

export function DashboardPage({ onGoToAccounts }: DashboardPageProps) {
  const [period, setPeriod] = useState<PeriodFilter>("1M");
  const [selectedAccountId, setSelectedAccountId] = useState<string>("all");
  const [includeArchived, setIncludeArchived] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"trades" | "capital">("trades");

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsResult | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [capitalFlows, setCapitalFlows] = useState<CapitalFlow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [tradeModalOpen, setTradeModalOpen] = useState(false);
  const [editingTrade, setEditingTrade] = useState<Trade | null>(null);
  const [capitalModalOpen, setCapitalModalOpen] = useState(false);
  const [editingFlow, setEditingFlow] = useState<CapitalFlow | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const accountIds = selectedAccountId === "all" ? undefined : [selectedAccountId];
      const [accRes, analyticsRes, tradesRes, flowsRes] = await Promise.all([
        api.getAccounts(),
        api.getAnalytics({ period, accountIds, includeArchived }),
        api.getTrades(selectedAccountId === "all" ? undefined : selectedAccountId),
        api.getCapitalFlows(selectedAccountId === "all" ? undefined : selectedAccountId),
      ]);
      setAccounts(accRes.accounts);
      setAnalytics(analyticsRes);
      setTrades(tradesRes.trades);
      setCapitalFlows(flowsRes.capitalFlows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }, [period, selectedAccountId, includeArchived]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const accountNameById = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);

  const visibleTrades = useMemo(
    () => (selectedDate ? trades.filter((t) => t.closedAt === selectedDate) : trades),
    [trades, selectedDate],
  );
  const visibleFlows = useMemo(
    () => (selectedDate ? capitalFlows.filter((f) => f.flowDate === selectedDate) : capitalFlows),
    [capitalFlows, selectedDate],
  );

  const activeAccountCount = accounts.filter((a) => !a.isArchived).length;

  async function handleDeleteTrade(id: string) {
    if (!window.confirm("Delete this trade entry?")) return;
    await api.deleteTrade(id);
    void loadAll();
  }

  async function handleDeleteFlow(id: string) {
    if (!window.confirm("Delete this capital flow entry?")) return;
    await api.deleteCapitalFlow(id);
    void loadAll();
  }

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground">
            Realized PnL Dashboard
          </h1>
          <p className="text-xs text-muted-foreground">
            Track daily realized gains/losses, capital deployed, and win rates across accounts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setEditingFlow(null);
              setCapitalModalOpen(true);
            }}
            disabled={activeAccountCount === 0}
          >
            <Plus className="h-3.5 w-3.5" />
            Capital
          </Button>
          <Button
            onClick={() => {
              setEditingTrade(null);
              setTradeModalOpen(true);
            }}
            disabled={activeAccountCount === 0}
          >
            <Plus className="h-3.5 w-3.5" />
            Log Trade
          </Button>
        </div>
      </div>

      {/* Onboarding hint if no accounts exist */}
      {!loading && accounts.length === 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-primary/35 bg-primary/8 p-4">
          <div>
            <p className="text-sm font-medium text-foreground">
              Create your first trading account to start logging PnL
            </p>
            <p className="text-xs text-muted-foreground">
              Examples: Binance Spot, OKX Perps, IBKR Options.
            </p>
          </div>
          <Button onClick={onGoToAccounts}>Add Account</Button>
        </Card>
      )}

      {/* Filter Bar */}
      <Card className="flex flex-wrap items-center justify-between gap-3 p-2">
        <div className="flex flex-wrap items-center gap-1">
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={cn(
                "rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-colors cursor-pointer",
                period === p
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {p}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Select value={selectedAccountId} onValueChange={setSelectedAccountId}>
            <SelectTrigger
              size="sm"
              aria-label="Filter by account"
              className="w-auto min-w-[180px]"
            >
              <SelectValue placeholder="All Accounts (Aggregate)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Accounts (Aggregate)</SelectItem>
              {accounts.map((acc) => (
                <SelectItem key={acc.id} value={acc.id}>
                  {acc.name}
                  {acc.isArchived ? " (Archived)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {selectedAccountId === "all" && (
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => setIncludeArchived(e.target.checked)}
                className="rounded border-input accent-[var(--primary)]"
              />
              Include archived
            </label>
          )}
        </div>
      </Card>

      {error && (
        <div className="rounded-lg border border-[var(--pnl-loss)]/30 bg-[var(--pnl-loss-soft)] px-4 py-3 text-xs text-[var(--pnl-loss)]">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      {analytics && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Card className="p-3.5">
            <div className="text-[11px] font-medium text-muted-foreground">
              Realized PnL ({period})
            </div>
            <div
              className={cn(
                "mt-1 font-numeric text-xl font-semibold",
                pnlTextClass(analytics.kpis.totalRealizedPnl),
              )}
            >
              {formatMoney(analytics.kpis.totalRealizedPnl, { signed: true })}
            </div>
            <div className="mt-1 font-numeric text-[10px] text-muted-foreground">
              {analytics.kpis.totalTrades} trade{analytics.kpis.totalTrades === 1 ? "" : "s"} ·{" "}
              {analytics.kpis.activeDays} day{analytics.kpis.activeDays === 1 ? "" : "s"}
            </div>
          </Card>

          <Card className="p-3.5">
            <div className="text-[11px] font-medium text-muted-foreground">
              Net Capital Deployed
            </div>
            <div className="mt-1 font-numeric text-xl font-semibold text-foreground">
              {formatMoney(analytics.kpis.netCapitalDeployed)}
            </div>
            <div className="mt-1 font-numeric text-[10px] text-muted-foreground">
              +{formatMoney(analytics.kpis.totalDeposits)} / -
              {formatMoney(analytics.kpis.totalWithdrawals)}
            </div>
          </Card>

          <Card className="p-3.5">
            <div className="text-[11px] font-medium text-muted-foreground">ROI ({period})</div>
            <div
              className={cn(
                "mt-1 font-numeric text-xl font-semibold",
                pnlTextClass(analytics.kpis.roiPercent),
              )}
            >
              {formatPercent(analytics.kpis.roiPercent, { signed: true })}
            </div>
            <div className="mt-1 font-mono text-[10px] text-muted-foreground">
              PnL / Net Capital
            </div>
          </Card>

          <Card className="p-3.5">
            <div className="text-[11px] font-medium text-muted-foreground">Trade Win Rate</div>
            <div className="mt-1 font-numeric text-xl font-semibold text-foreground">
              {formatPercent(analytics.kpis.tradeWinRate)}
            </div>
            <div className="mt-1 font-numeric text-[10px] text-muted-foreground">
              W: {formatMoney(analytics.kpis.avgWin)} · L: {formatMoney(analytics.kpis.avgLoss)}
            </div>
          </Card>

          <Card className="col-span-2 p-3.5 lg:col-span-1">
            <div className="text-[11px] font-medium text-muted-foreground">Daily Win Rate</div>
            <div className="mt-1 font-numeric text-xl font-semibold text-foreground">
              {formatPercent(analytics.kpis.dailyWinRate)}
            </div>
            <div className="mt-1 font-numeric text-[10px] text-muted-foreground">
              {analytics.kpis.winningDays}W / {analytics.kpis.losingDays}L active days
            </div>
          </Card>
        </div>
      )}

      {/* Heatmap */}
      <PnlHeatmap
        days={analytics?.heatmap ?? []}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
      />

      {/* Charts */}
      <AnalyticsCharts
        equityCurve={analytics?.equityCurve ?? []}
        periodBars={analytics?.periodBars ?? []}
        accountBreakdown={analytics?.accountBreakdown ?? []}
      />

      {/* Recent Trades & Capital Flows */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "trades" | "capital")}>
            <TabsList>
              <TabsTrigger value="trades">Realized Entries ({visibleTrades.length})</TabsTrigger>
              <TabsTrigger value="capital">Capital Flows ({visibleFlows.length})</TabsTrigger>
            </TabsList>
          </Tabs>
          {selectedDate && (
            <span className="font-numeric text-[11px] text-primary">
              Filtered to {selectedDate}
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          {activeTab === "trades" ? (
            visibleTrades.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">
                No realized trades recorded{selectedDate ? ` on ${selectedDate}` : " yet"}.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-muted/35 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">Closed</th>
                    <th className="px-4 py-2.5">Account</th>
                    <th className="px-4 py-2.5">Type</th>
                    <th className="px-4 py-2.5">Symbol</th>
                    <th className="px-4 py-2.5 text-right">Trades</th>
                    <th className="px-4 py-2.5 text-right">Realized PnL</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {visibleTrades.map((t) => (
                    <tr key={t.id} className="transition-colors hover:bg-muted/40">
                      <td className="px-4 py-2 font-numeric text-muted-foreground">{t.closedAt}</td>
                      <td className="px-4 py-2 text-foreground">
                        {accountNameById.get(t.accountId) ?? "Unknown"}
                      </td>
                      <td className="px-4 py-2">
                        <Badge variant={t.entryType === "daily_summary" ? "default" : "secondary"}>
                          {t.entryType === "daily_summary" ? "Summary" : "Trade"}
                        </Badge>
                      </td>
                      <td className="px-4 py-2 font-mono font-medium text-foreground">
                        {t.symbol ?? "—"}
                      </td>
                      <td className="px-4 py-2 text-right font-numeric text-muted-foreground">
                        {t.tradeCount}
                      </td>
                      <td
                        className={cn(
                          "px-4 py-2 text-right font-numeric font-semibold",
                          pnlTextClass(t.realizedPnl),
                        )}
                      >
                        {formatMoney(t.realizedPnl, { signed: true })}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <div className="inline-flex items-center gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => {
                              setEditingTrade(t);
                              setTradeModalOpen(true);
                            }}
                            title="Edit"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => void handleDeleteTrade(t.id)}
                            title="Delete"
                            className="hover:bg-[var(--pnl-loss-soft)] hover:text-[var(--pnl-loss)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : visibleFlows.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              No capital flows recorded{selectedDate ? ` on ${selectedDate}` : " yet"}.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/35 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Account</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Notes</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {visibleFlows.map((f) => (
                  <tr key={f.id} className="transition-colors hover:bg-muted/40">
                    <td className="px-4 py-2 font-numeric text-muted-foreground">{f.flowDate}</td>
                    <td className="px-4 py-2 text-foreground">
                      {accountNameById.get(f.accountId) ?? "Unknown"}
                    </td>
                    <td className="px-4 py-2">
                      <Badge variant={f.type === "deposit" ? "profit" : "loss"}>
                        {f.type === "deposit" ? "Deposit" : "Withdrawal"}
                      </Badge>
                    </td>
                    <td className="px-4 py-2 text-muted-foreground">{f.notes ?? "—"}</td>
                    <td className="px-4 py-2 text-right font-numeric font-semibold text-foreground">
                      {f.type === "deposit" ? "+" : "-"}
                      {formatMoney(f.amount)}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <div className="inline-flex items-center gap-0.5">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => {
                            setEditingFlow(f);
                            setCapitalModalOpen(true);
                          }}
                          title="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => void handleDeleteFlow(f.id)}
                          title="Delete"
                          className="hover:bg-[var(--pnl-loss-soft)] hover:text-[var(--pnl-loss)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {tradeModalOpen && (
        <TradeModal
          accounts={accounts}
          editing={editingTrade}
          defaultDate={selectedDate}
          onClose={() => setTradeModalOpen(false)}
          onSaved={() => {
            setTradeModalOpen(false);
            void loadAll();
          }}
        />
      )}

      {capitalModalOpen && (
        <CapitalFlowModal
          accounts={accounts}
          editing={editingFlow}
          defaultDate={selectedDate}
          onClose={() => setCapitalModalOpen(false)}
          onSaved={() => {
            setCapitalModalOpen(false);
            void loadAll();
          }}
        />
      )}
    </div>
  );
}
