import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Account } from "@tenda/core";
import { Archive, ArchiveRestore, Pencil, Plus, Wallet } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api.js";

export function AccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [broker, setBroker] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAccounts();
      setAccounts(res.accounts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load accounts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function resetForm() {
    setName("");
    setBroker("");
    setCurrency("USD");
    setEditingId(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      if (editingId) {
        await api.updateAccount(editingId, {
          name: name.trim(),
          brokerOrExchange: broker.trim() || null,
          currency: currency.trim().toUpperCase() || "USD",
        });
      } else {
        await api.createAccount({
          name: name.trim(),
          brokerOrExchange: broker.trim() || null,
          currency: currency.trim().toUpperCase() || "USD",
        });
      }
      resetForm();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save account");
    } finally {
      setSaving(false);
    }
  }

  async function toggleArchive(acc: Account) {
    await api.archiveAccount(acc.id, !acc.isArchived);
    await load();
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-foreground">Trading Accounts</h1>
        <p className="text-xs text-muted-foreground">
          Archiving hides an account from new-entry dropdowns while preserving its history in
          aggregate views.
        </p>
      </div>

      {/* Add / Edit Form */}
      <Card className="p-3.5">
        <form onSubmit={handleSubmit} className="grid gap-2.5 sm:grid-cols-4">
          <Input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Account name (e.g. Binance Spot)"
          />
          <Input
            value={broker}
            onChange={(e) => setBroker(e.target.value)}
            placeholder="Broker / Exchange (optional)"
          />
          <Input
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            placeholder="Currency (USD)"
            className="font-mono uppercase"
          />
          <div className="flex gap-2">
            <Button type="submit" disabled={saving} className="flex-1">
              <Plus className="h-3.5 w-3.5" />
              {editingId ? "Update" : "Add Account"}
            </Button>
            {editingId && (
              <Button variant="outline" onClick={resetForm}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      </Card>

      {error && (
        <div className="rounded-lg border border-[var(--pnl-loss)]/30 bg-[var(--pnl-loss-soft)] px-4 py-3 text-xs text-[var(--pnl-loss)]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-xs text-muted-foreground">Loading accounts...</div>
      ) : accounts.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-10 text-center">
          <Wallet className="mx-auto mb-2 h-6 w-6 text-muted-foreground/60" />
          <p className="text-sm text-muted-foreground">No trading accounts yet.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.map((acc) => (
            <Card
              key={acc.id}
              className={cn("p-4 transition-colors", acc.isArchived && "opacity-65")}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-foreground">{acc.name}</h3>
                    {acc.isArchived && <Badge variant="outline">Archived</Badge>}
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                    {acc.brokerOrExchange || "No exchange specified"} · {acc.currency}
                  </p>
                </div>

                <div className="flex items-center gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    title="Edit account"
                    onClick={() => {
                      setEditingId(acc.id);
                      setName(acc.name);
                      setBroker(acc.brokerOrExchange ?? "");
                      setCurrency(acc.currency);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    title={acc.isArchived ? "Unarchive" : "Archive"}
                    onClick={() => void toggleArchive(acc)}
                  >
                    {acc.isArchived ? (
                      <ArchiveRestore className="h-3.5 w-3.5" />
                    ) : (
                      <Archive className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
