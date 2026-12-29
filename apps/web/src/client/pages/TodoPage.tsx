import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { Todo, TodoCategory, TodoPriority } from "@tenda/core";
import { Check, ChevronDown, ChevronRight, ExternalLink, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../lib/api.js";

const CATEGORY_LABELS: Record<TodoCategory, string> = {
  research: "Research",
  trade_idea: "Trade Idea",
  education: "Education",
};

const CATEGORY_VARIANTS: Record<TodoCategory, BadgeProps["variant"]> = {
  research: "research",
  trade_idea: "trade",
  education: "education",
};

const PRIORITY_STYLES: Record<TodoPriority, string> = {
  high: "text-[var(--pnl-loss)]",
  medium: "text-primary",
  low: "text-muted-foreground",
};

export function TodoPage() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [filterCategory, setFilterCategory] = useState<"all" | TodoCategory>("all");
  const [showCompleted, setShowCompleted] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Quick-add bar state
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<TodoCategory>("research");
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getTodos();
      setTodos(res.todos);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load todos");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const active = todos.filter((t) => t.status === "todo");
    return {
      all: active.length,
      research: active.filter((t) => t.category === "research").length,
      trade_idea: active.filter((t) => t.category === "trade_idea").length,
      education: active.filter((t) => t.category === "education").length,
      done: todos.filter((t) => t.status === "done").length,
    };
  }, [todos]);

  const filteredActive = useMemo(
    () =>
      todos.filter(
        (t) => t.status === "todo" && (filterCategory === "all" || t.category === filterCategory),
      ),
    [todos, filterCategory],
  );

  const filteredDone = useMemo(
    () =>
      todos.filter(
        (t) => t.status === "done" && (filterCategory === "all" || t.category === filterCategory),
      ),
    [todos, filterCategory],
  );

  async function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setAdding(true);
    setError(null);
    try {
      await api.createTodo({
        title: title.trim(),
        category,
      });
      setTitle("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add todo");
    } finally {
      setAdding(false);
    }
  }

  async function handleToggle(todo: Todo) {
    await api.updateTodo(todo.id, { status: todo.status === "todo" ? "done" : "todo" });
    await load();
  }

  async function handlePatch(id: string, patch: Parameters<typeof api.updateTodo>[1]) {
    try {
      await api.updateTodo(id, patch);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update todo");
    }
  }

  async function handleDelete(id: string) {
    await api.deleteTodo(id);
    if (expandedId === id) setExpandedId(null);
    await load();
  }

  function renderTodoRow(t: Todo) {
    const isExpanded = expandedId === t.id;
    return (
      <Card key={t.id} className="overflow-hidden transition-colors hover:border-ring/40">
        <div className="flex items-center gap-3 px-3.5 py-2.5">
          <button
            type="button"
            onClick={() => void handleToggle(t)}
            aria-label={t.status === "done" ? "Mark incomplete" : "Mark complete"}
            className={cn(
              "grid h-4 w-4 shrink-0 place-items-center rounded-[4px] border transition-colors cursor-pointer",
              t.status === "done"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-muted-foreground/50 hover:border-primary",
            )}
          >
            {t.status === "done" && <Check className="h-3 w-3 stroke-[3]" />}
          </button>

          <button
            type="button"
            onClick={() => setExpandedId(isExpanded ? null : t.id)}
            className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
          >
            <span
              className={cn(
                "truncate text-xs font-medium",
                t.status === "done" ? "text-muted-foreground line-through" : "text-foreground",
              )}
            >
              {t.title}
            </span>
          </button>

          <div className="flex shrink-0 items-center gap-2">
            <Badge variant={CATEGORY_VARIANTS[t.category]} className="hidden sm:inline-flex">
              {CATEGORY_LABELS[t.category]}
            </Badge>
            {t.assetSymbol && (
              <Badge variant="secondary" className="hidden font-mono font-semibold sm:inline-flex">
                {t.assetSymbol}
              </Badge>
            )}
            {t.priority && (
              <span
                className={cn(
                  "hidden font-mono text-[10px] font-medium uppercase md:inline-block",
                  PRIORITY_STYLES[t.priority],
                )}
              >
                {t.priority}
              </span>
            )}
            {t.dueDate && (
              <span className="hidden font-numeric text-[11px] text-muted-foreground md:inline-block">
                {t.dueDate}
              </span>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setExpandedId(isExpanded ? null : t.id)}
              aria-label="Toggle details"
            >
              {isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => void handleDelete(t.id)}
              aria-label="Delete todo"
              className="hover:bg-[var(--pnl-loss-soft)] hover:text-[var(--pnl-loss)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Inline Edit / Details */}
        {isExpanded && (
          <TodoInlineEditor todo={t} onSave={(patch) => void handlePatch(t.id, patch)} />
        )}
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-foreground">Action List</h1>
        <p className="text-xs text-muted-foreground">
          Capture research items, trade ideas, and finance education topics in seconds.
        </p>
      </div>

      {/* Quick Add Bar */}
      <form onSubmit={handleQuickAdd} className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Plus className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add research, trade idea, or education topic... (Enter to save)"
            className="h-9 bg-card pl-8"
          />
        </div>
        <div className="flex gap-2">
          <Select value={category} onValueChange={(v) => setCategory(v as TodoCategory)}>
            <SelectTrigger size="lg" aria-label="Category" className="w-32 bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="research">Research</SelectItem>
              <SelectItem value="trade_idea">Trade Idea</SelectItem>
              <SelectItem value="education">Education</SelectItem>
            </SelectContent>
          </Select>
          <Button type="submit" size="lg" disabled={adding || !title.trim()} className="text-xs">
            Add
          </Button>
        </div>
      </form>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: `All (${counts.all})` },
              { id: "research", label: `Research (${counts.research})` },
              { id: "trade_idea", label: `Trade Idea (${counts.trade_idea})` },
              { id: "education", label: `Education (${counts.education})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterCategory(f.id)}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                filterCategory === f.id
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={showCompleted}
            onChange={(e) => setShowCompleted(e.target.checked)}
            className="rounded border-input accent-[var(--primary)]"
          />
          Show completed ({counts.done})
        </label>
      </div>

      {error && (
        <div className="rounded-lg border border-[var(--pnl-loss)]/30 bg-[var(--pnl-loss-soft)] px-4 py-3 text-xs text-[var(--pnl-loss)]">
          {error}
        </div>
      )}

      {/* Active List */}
      <div className="space-y-2">
        {loading ? (
          <div className="text-xs text-muted-foreground">Loading todos...</div>
        ) : filteredActive.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
            No active items in this category.
          </div>
        ) : (
          filteredActive.map(renderTodoRow)
        )}
      </div>

      {/* Completed Section */}
      {showCompleted && filteredDone.length > 0 && (
        <div className="space-y-2 pt-2">
          <h2 className="font-mono text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Completed ({filteredDone.length})
          </h2>
          {filteredDone.map(renderTodoRow)}
        </div>
      )}
    </div>
  );
}

function TodoInlineEditor({
  todo,
  onSave,
}: {
  todo: Todo;
  onSave: (patch: Parameters<typeof api.updateTodo>[1]) => void;
}) {
  const [title, setTitle] = useState(todo.title);
  const [category, setCategory] = useState<TodoCategory>(todo.category);
  const [priority, setPriority] = useState<string>(todo.priority ?? "none");
  const [dueDate, setDueDate] = useState(todo.dueDate ?? "");
  const [assetSymbol, setAssetSymbol] = useState(todo.assetSymbol ?? "");
  const [link, setLink] = useState(todo.link ?? "");
  const [notes, setNotes] = useState(todo.notes ?? "");

  return (
    <div className="space-y-3 border-t border-border bg-muted/30 px-4 py-3">
      <div className="grid gap-2.5 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor={`todo-title-${todo.id}`}>Title</Label>
          <Input
            id={`todo-title-${todo.id}`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`todo-cat-${todo.id}`}>Category</Label>
          <Select value={category} onValueChange={(v) => setCategory(v as TodoCategory)}>
            <SelectTrigger id={`todo-cat-${todo.id}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="research">Research</SelectItem>
              <SelectItem value="trade_idea">Trade Idea</SelectItem>
              <SelectItem value="education">Education</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`todo-pri-${todo.id}`}>Priority</Label>
          <Select value={priority} onValueChange={setPriority}>
            <SelectTrigger id={`todo-pri-${todo.id}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`todo-due-${todo.id}`}>Due Date</Label>
          <Input
            id={`todo-due-${todo.id}`}
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="font-numeric"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`todo-sym-${todo.id}`}>Asset Symbol</Label>
          <Input
            id={`todo-sym-${todo.id}`}
            value={assetSymbol}
            onChange={(e) => setAssetSymbol(e.target.value)}
            placeholder="NVDA, ETH..."
            className="font-mono uppercase"
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor={`todo-link-${todo.id}`} className="flex items-center gap-1.5">
            Reference Link
            {todo.link && (
              <a
                href={todo.link}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-0.5 text-primary hover:underline"
              >
                Open <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </Label>
          <Input
            id={`todo-link-${todo.id}`}
            type="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://..."
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor={`todo-notes-${todo.id}`}>Notes</Label>
          <Textarea
            id={`todo-notes-${todo.id}`}
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </div>

      <div className="flex justify-end">
        <Button
          size="sm"
          onClick={() =>
            onSave({
              title: title.trim() || todo.title,
              category,
              priority: (priority === "none" ? null : priority) as TodoPriority | null,
              dueDate: dueDate || null,
              assetSymbol: assetSymbol.trim() || null,
              link: link.trim() || null,
              notes: notes.trim() || null,
            })
          }
        >
          Save Changes
        </Button>
      </div>
    </div>
  );
}
