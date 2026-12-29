import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { type Account, type Trade, type TradeEntryType, deriveRealizedPnl } from "@tenda/core";
import { useMemo, useState } from "react";
import { api } from "../lib/api.js";
import { formatMoney, pnlTextClass, todayIsoDate } from "../lib/format.js";

interface TradeModalProps {
  accounts: Account[];
  editing?: Trade | null;
  defaultDate?: string | null;
  onClose: () => void;
  onSaved: () => void;
}

export function TradeModal({ accounts, editing, defaultDate, onClose, onSaved }: TradeModalProps) {
  // Archived accounts are hidden from new-entry dropdowns (PRD-01)
  const selectableAccounts = useMemo(
    () =>
      editing
        ? accounts.filter((a) => !a.isArchived || a.id === editing.accountId)
        : accounts.filter((a) => !a.isArchived),
    [accounts, editing],
  );

  const [accountId, setAccountId] = useState(editing?.accountId ?? selectableAccounts[0]?.id ?? "");
  const [entryType, setEntryType] = useState<TradeEntryType>(editing?.entryType ?? "trade");
  const [tradeCount, setTradeCount] = useState(String(editing?.tradeCount ?? 1));
  const [calcMode, setCalcMode] = useState<"quick" | "buysell">(
    editing?.buyAmount && editing?.sellAmount ? "buysell" : "quick",
  );
  const [symbol, setSymbol] = useState(editing?.symbol ?? "");
  const [openedAt, setOpenedAt] = useState(editing?.openedAt ?? "");
  const [closedAt, setClosedAt] = useState(editing?.closedAt ?? defaultDate ?? todayIsoDate());
  const [realizedPnl, setRealizedPnl] = useState(editing?.realizedPnl ?? "");
  const [buyAmount, setBuyAmount] = useState(editing?.buyAmount ?? "");
  const [sellAmount, setSellAmount] = useState(editing?.sellAmount ?? "");
  const [fees, setFees] = useState(editing?.fees ?? "0");
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const derivedPreview = useMemo(() => {
    if (calcMode !== "buysell" || !buyAmount.trim() || !sellAmount.trim()) return null;
    try {
      return deriveRealizedPnl({
        buyAmount: buyAmount.trim(),
        sellAmount: sellAmount.trim(),
        fees: fees.trim() || "0",
      });
    } catch {
      return null;
    }
  }, [calcMode, buyAmount, sellAmount, fees]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!accountId) {
      setError("Please select or create an active trading account first.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        accountId,
        entryType,
        tradeCount: entryType === "trade" ? 1 : Math.max(1, Number.parseInt(tradeCount, 10) || 1),
        symbol: symbol.trim() || null,
        openedAt: openedAt || null,
        closedAt,
        buyAmount: calcMode === "buysell" ? buyAmount.trim() : null,
        sellAmount: calcMode === "buysell" ? sellAmount.trim() : null,
        fees: calcMode === "buysell" ? fees.trim() || "0" : "0",
        realizedPnl: calcMode === "quick" ? realizedPnl.trim() : null,
        notes: notes.trim() || null,
      };

      if (editing) {
        await api.updateTrade(editing.id, payload);
      } else {
        await api.createTrade(payload);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save trade");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Realized Entry" : "Log Realized PnL"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Entry Granularity Toggle */}
          <Tabs value={entryType} onValueChange={(v) => setEntryType(v as TradeEntryType)}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="trade">Individual Trade</TabsTrigger>
              <TabsTrigger value="daily_summary">Daily Summary</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="trade-account">Account</Label>
              <Select
                value={accountId}
                onValueChange={setAccountId}
                disabled={selectableAccounts.length === 0}
              >
                <SelectTrigger id="trade-account">
                  <SelectValue placeholder="No active accounts" />
                </SelectTrigger>
                <SelectContent>
                  {selectableAccounts.map((acc) => (
                    <SelectItem key={acc.id} value={acc.id}>
                      {acc.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="trade-closed">Sell / Closed Date *</Label>
              <Input
                id="trade-closed"
                type="date"
                required
                value={closedAt}
                onChange={(e) => setClosedAt(e.target.value)}
                className="font-numeric"
              />
            </div>
          </div>

          {/* Calculation Mode */}
          <Tabs value={calcMode} onValueChange={(v) => setCalcMode(v as "quick" | "buysell")}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="quick">Quick PnL</TabsTrigger>
              <TabsTrigger value="buysell">Buy / Sell Mode</TabsTrigger>
            </TabsList>
          </Tabs>

          {calcMode === "quick" ? (
            <div className="space-y-1.5">
              <Label htmlFor="trade-pnl">Realized PnL (e.g. 250.50 or -85.25) *</Label>
              <Input
                id="trade-pnl"
                inputMode="decimal"
                required
                placeholder="250.00"
                value={realizedPnl}
                onChange={(e) => setRealizedPnl(e.target.value)}
                className="font-numeric"
              />
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1.5">
                  <Label htmlFor="trade-buy">Buy *</Label>
                  <Input
                    id="trade-buy"
                    inputMode="decimal"
                    required
                    value={buyAmount}
                    onChange={(e) => setBuyAmount(e.target.value)}
                    placeholder="1000"
                    className="font-numeric"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="trade-sell">Sell *</Label>
                  <Input
                    id="trade-sell"
                    inputMode="decimal"
                    required
                    value={sellAmount}
                    onChange={(e) => setSellAmount(e.target.value)}
                    placeholder="1250"
                    className="font-numeric"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="trade-fees">Fees</Label>
                  <Input
                    id="trade-fees"
                    inputMode="decimal"
                    value={fees}
                    onChange={(e) => setFees(e.target.value)}
                    placeholder="0"
                    className="font-numeric"
                  />
                </div>
              </div>
              {derivedPreview !== null && (
                <div className="rounded-md border border-border bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
                  Derived PnL:{" "}
                  <strong className={`font-numeric ${pnlTextClass(derivedPreview)}`}>
                    {formatMoney(derivedPreview, { signed: true })}
                  </strong>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {entryType === "daily_summary" ? (
              <div className="space-y-1.5">
                <Label htmlFor="trade-count">Trade Count *</Label>
                <Input
                  id="trade-count"
                  type="number"
                  min={1}
                  required
                  value={tradeCount}
                  onChange={(e) => setTradeCount(e.target.value)}
                  className="font-numeric"
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="trade-opened">Opened Date (opt)</Label>
                <Input
                  id="trade-opened"
                  type="date"
                  value={openedAt}
                  onChange={(e) => setOpenedAt(e.target.value)}
                  className="font-numeric"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="trade-symbol">Symbol (opt)</Label>
              <Input
                id="trade-symbol"
                placeholder="BTC, NVDA..."
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className="font-mono uppercase"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="trade-notes">Notes (opt)</Label>
            <Textarea
              id="trade-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Setup, execution note, lesson learned..."
            />
          </div>

          {error && (
            <div className="rounded-md border border-[var(--pnl-loss)]/30 bg-[var(--pnl-loss-soft)] px-3 py-2 text-xs text-[var(--pnl-loss)]">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || selectableAccounts.length === 0}>
              {saving ? "Saving..." : editing ? "Save Changes" : "Save Entry"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
