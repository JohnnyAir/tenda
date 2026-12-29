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
import type { Account, CapitalFlow, CapitalFlowType } from "@tenda/core";
import { useMemo, useState } from "react";
import { api } from "../lib/api.js";
import { todayIsoDate } from "../lib/format.js";

interface CapitalFlowModalProps {
  accounts: Account[];
  editing?: CapitalFlow | null;
  defaultDate?: string | null;
  onClose: () => void;
  onSaved: () => void;
}

export function CapitalFlowModal({
  accounts,
  editing,
  defaultDate,
  onClose,
  onSaved,
}: CapitalFlowModalProps) {
  const selectableAccounts = useMemo(
    () =>
      editing
        ? accounts.filter((a) => !a.isArchived || a.id === editing.accountId)
        : accounts.filter((a) => !a.isArchived),
    [accounts, editing],
  );

  const [accountId, setAccountId] = useState(editing?.accountId ?? selectableAccounts[0]?.id ?? "");
  const [flowDate, setFlowDate] = useState(editing?.flowDate ?? defaultDate ?? todayIsoDate());
  const [type, setType] = useState<CapitalFlowType>(editing?.type ?? "deposit");
  const [amount, setAmount] = useState(editing?.amount ?? "");
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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
        flowDate,
        type,
        amount: amount.trim(),
        notes: notes.trim() || null,
      };
      if (editing) {
        await api.updateCapitalFlow(editing.id, payload);
      } else {
        await api.createCapitalFlow(payload);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save capital flow");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Capital Flow" : "Record Capital Flow"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Tabs value={type} onValueChange={(v) => setType(v as CapitalFlowType)}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="deposit">Deposit</TabsTrigger>
              <TabsTrigger value="withdrawal">Withdrawal</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cf-account">Account</Label>
              <Select
                value={accountId}
                onValueChange={setAccountId}
                disabled={selectableAccounts.length === 0}
              >
                <SelectTrigger id="cf-account">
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
              <Label htmlFor="cf-date">Date *</Label>
              <Input
                id="cf-date"
                type="date"
                required
                value={flowDate}
                onChange={(e) => setFlowDate(e.target.value)}
                className="font-numeric"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cf-amount">Amount (positive) *</Label>
            <Input
              id="cf-amount"
              inputMode="decimal"
              required
              placeholder="1000.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="font-numeric"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cf-notes">Notes (opt)</Label>
            <Input
              id="cf-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Bank wire, profit sweep..."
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
              {saving ? "Saving..." : editing ? "Save Changes" : "Record Flow"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
