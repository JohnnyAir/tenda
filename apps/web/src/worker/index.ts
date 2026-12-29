import { zValidator } from "@hono/zod-validator";
import {
  archiveAccountInputSchema,
  computeAnalytics,
  createAccountInputSchema,
  createCapitalFlowInputSchema,
  createTodoInputSchema,
  createTradeInputSchema,
  deriveRealizedPnl,
  isoDateSchema,
  periodFilterSchema,
  todoCategorySchema,
  updateAccountInputSchema,
  updateCapitalFlowInputSchema,
  updateTodoInputSchema,
  updateTradeInputSchema,
} from "@tenda/core";
import {
  accounts,
  and,
  asc,
  capitalFlows,
  createDb,
  desc,
  eq,
  inArray,
  sql,
  todos,
  trades,
  withUserContext,
  workspaceMembers,
  workspaces,
} from "@tenda/db";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { createAuth } from "./auth.js";
import type { AppVariables, Env } from "./env.js";
import { requireWorkspace } from "./middleware.js";

export type AppType = Hono<{ Bindings: Env; Variables: AppVariables }>;

function serializeAccount(row: typeof accounts.$inferSelect) {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    name: row.name,
    brokerOrExchange: row.brokerOrExchange,
    currency: row.currency,
    isArchived: row.isArchived,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function serializeTrade(row: typeof trades.$inferSelect) {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    accountId: row.accountId,
    entryType: row.entryType,
    tradeCount: row.tradeCount,
    symbol: row.symbol,
    openedAt: row.openedAt,
    closedAt: row.closedAt,
    buyAmount: row.buyAmount,
    sellAmount: row.sellAmount,
    fees: row.fees,
    realizedPnl: row.realizedPnl,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function serializeCapitalFlow(row: typeof capitalFlows.$inferSelect) {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    accountId: row.accountId,
    flowDate: row.flowDate,
    type: row.type,
    amount: row.amount,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function serializeTodo(row: typeof todos.$inferSelect) {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    title: row.title,
    category: row.category,
    status: row.status,
    priority: row.priority,
    dueDate: row.dueDate,
    assetSymbol: row.assetSymbol,
    notes: row.notes,
    link: row.link,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function createApp(): AppType {
  const app = new Hono<{ Bindings: Env; Variables: AppVariables }>();

  // Optional CORS for Phase 2 Tauri webview origin
  app.use("/api/*", async (c, next) => {
    const allowedOrigin = c.env?.CORS_ORIGIN;
    if (allowedOrigin) {
      return cors({
        origin: allowedOrigin,
        credentials: true,
        allowHeaders: ["Content-Type", "Authorization", "x-workspace-id"],
        allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
      })(c, next);
    }
    return next();
  });

  // Public health check (works without DB env)
  app.get("/api/health", (c) => {
    return c.json({
      status: "ok",
      service: "tenda-worker",
      googleOAuthEnabled: Boolean(c.env?.GOOGLE_CLIENT_ID && c.env?.GOOGLE_CLIENT_SECRET),
    });
  });

  // Better Auth handler
  app.all("/api/auth/*", async (c) => {
    if (!c.env?.DATABASE_URL || !c.env?.BETTER_AUTH_SECRET || !c.env?.BETTER_AUTH_URL) {
      return c.json({ error: "Server auth/database environment is not configured" }, 503);
    }
    const { db, pool } = createDb(c.env.DATABASE_URL);
    try {
      const auth = createAuth(c.env, db);
      return await auth.handler(c.req.raw);
    } finally {
      c.executionCtx?.waitUntil?.(pool.end());
    }
  });

  // Protected API routes (two-layer isolation: requireWorkspace + withUserContext RLS)
  const api = new Hono<{ Bindings: Env; Variables: AppVariables }>();
  api.use("*", requireWorkspace);

  api.get("/workspace", async (c) => {
    const user = c.get("user");
    const activeWorkspaceId = c.get("workspaceId");
    const { db, pool } = createDb(c.env.DATABASE_URL);
    try {
      const list = await withUserContext(db, user.id, (tx) =>
        tx
          .select({
            id: workspaces.id,
            name: workspaces.name,
            role: workspaceMembers.role,
            createdAt: workspaces.createdAt,
          })
          .from(workspaces)
          .innerJoin(workspaceMembers, eq(workspaceMembers.workspaceId, workspaces.id))
          .where(eq(workspaceMembers.userId, user.id))
          .orderBy(asc(workspaces.createdAt)),
      );
      return c.json({
        user,
        activeWorkspaceId,
        workspaces: list.map((w) => ({ ...w, createdAt: w.createdAt.toISOString() })),
      });
    } finally {
      c.executionCtx?.waitUntil?.(pool.end());
    }
  });

  // --- Accounts ---
  api.get("/accounts", async (c) => {
    const user = c.get("user");
    const workspaceId = c.get("workspaceId");
    const { db, pool } = createDb(c.env.DATABASE_URL);
    try {
      const rows = await withUserContext(db, user.id, (tx) =>
        tx
          .select()
          .from(accounts)
          .where(eq(accounts.workspaceId, workspaceId))
          .orderBy(asc(accounts.isArchived), asc(accounts.createdAt)),
      );
      return c.json({ accounts: rows.map(serializeAccount) });
    } finally {
      c.executionCtx?.waitUntil?.(pool.end());
    }
  });

  api.post("/accounts", zValidator("json", createAccountInputSchema), async (c) => {
    const user = c.get("user");
    const workspaceId = c.get("workspaceId");
    const input = c.req.valid("json");
    const { db, pool } = createDb(c.env.DATABASE_URL);
    try {
      const [created] = await withUserContext(db, user.id, (tx) =>
        tx
          .insert(accounts)
          .values({
            workspaceId,
            name: input.name,
            brokerOrExchange: input.brokerOrExchange ?? null,
            currency: input.currency,
          })
          .returning(),
      );
      return c.json({ account: serializeAccount(created!) }, 201);
    } finally {
      c.executionCtx?.waitUntil?.(pool.end());
    }
  });

  api.patch("/accounts/:id", zValidator("json", updateAccountInputSchema), async (c) => {
    const user = c.get("user");
    const workspaceId = c.get("workspaceId");
    const id = c.req.param("id");
    const input = c.req.valid("json");
    const { db, pool } = createDb(c.env.DATABASE_URL);
    try {
      const [updated] = await withUserContext(db, user.id, (tx) =>
        tx
          .update(accounts)
          .set({
            ...input,
            updatedAt: new Date(),
          })
          .where(and(eq(accounts.id, id), eq(accounts.workspaceId, workspaceId)))
          .returning(),
      );
      if (!updated) return c.json({ error: "Account not found" }, 404);
      return c.json({ account: serializeAccount(updated) });
    } finally {
      c.executionCtx?.waitUntil?.(pool.end());
    }
  });

  api.patch("/accounts/:id/archive", zValidator("json", archiveAccountInputSchema), async (c) => {
    const user = c.get("user");
    const workspaceId = c.get("workspaceId");
    const id = c.req.param("id");
    const { isArchived } = c.req.valid("json");
    const { db, pool } = createDb(c.env.DATABASE_URL);
    try {
      const [updated] = await withUserContext(db, user.id, (tx) =>
        tx
          .update(accounts)
          .set({ isArchived, updatedAt: new Date() })
          .where(and(eq(accounts.id, id), eq(accounts.workspaceId, workspaceId)))
          .returning(),
      );
      if (!updated) return c.json({ error: "Account not found" }, 404);
      return c.json({ account: serializeAccount(updated) });
    } finally {
      c.executionCtx?.waitUntil?.(pool.end());
    }
  });

  // --- Trades ---
  api.get("/trades", async (c) => {
    const user = c.get("user");
    const workspaceId = c.get("workspaceId");
    const accountId = c.req.query("accountId")?.trim();
    const { db, pool } = createDb(c.env.DATABASE_URL);
    try {
      const rows = await withUserContext(db, user.id, (tx) =>
        tx
          .select()
          .from(trades)
          .where(
            accountId
              ? and(eq(trades.workspaceId, workspaceId), eq(trades.accountId, accountId))
              : eq(trades.workspaceId, workspaceId),
          )
          .orderBy(desc(trades.closedAt), desc(trades.createdAt))
          .limit(500),
      );
      return c.json({ trades: rows.map(serializeTrade) });
    } finally {
      c.executionCtx?.waitUntil?.(pool.end());
    }
  });

  api.post("/trades", zValidator("json", createTradeInputSchema), async (c) => {
    const user = c.get("user");
    const workspaceId = c.get("workspaceId");
    const input = c.req.valid("json");

    const realizedPnl =
      input.buyAmount !== null &&
      input.buyAmount !== undefined &&
      input.sellAmount !== null &&
      input.sellAmount !== undefined
        ? deriveRealizedPnl({
            buyAmount: input.buyAmount,
            sellAmount: input.sellAmount,
            fees: input.fees,
          })
        : input.realizedPnl!;

    const { db, pool } = createDb(c.env.DATABASE_URL);
    try {
      const result = await withUserContext(db, user.id, async (tx) => {
        const [acc] = await tx
          .select({ id: accounts.id })
          .from(accounts)
          .where(and(eq(accounts.id, input.accountId), eq(accounts.workspaceId, workspaceId)))
          .limit(1);
        if (!acc) return null;

        const [created] = await tx
          .insert(trades)
          .values({
            workspaceId,
            accountId: input.accountId,
            entryType: input.entryType,
            tradeCount: input.entryType === "trade" ? 1 : input.tradeCount,
            symbol: input.symbol ? input.symbol.toUpperCase() : null,
            openedAt: input.openedAt ?? null,
            closedAt: input.closedAt,
            buyAmount: input.buyAmount ?? null,
            sellAmount: input.sellAmount ?? null,
            fees: input.fees,
            realizedPnl,
            notes: input.notes ?? null,
          })
          .returning();
        return created ?? null;
      });
      if (!result) return c.json({ error: "Trading account not found" }, 404);
      return c.json({ trade: serializeTrade(result) }, 201);
    } finally {
      c.executionCtx?.waitUntil?.(pool.end());
    }
  });

  api.patch("/trades/:id", zValidator("json", updateTradeInputSchema), async (c) => {
    const user = c.get("user");
    const workspaceId = c.get("workspaceId");
    const id = c.req.param("id");
    const input = c.req.valid("json");
    const { db, pool } = createDb(c.env.DATABASE_URL);
    try {
      const updated = await withUserContext(db, user.id, async (tx) => {
        const [existing] = await tx
          .select()
          .from(trades)
          .where(and(eq(trades.id, id), eq(trades.workspaceId, workspaceId)))
          .limit(1);
        if (!existing) return null;

        const buyAmount = input.buyAmount !== undefined ? input.buyAmount : existing.buyAmount;
        const sellAmount = input.sellAmount !== undefined ? input.sellAmount : existing.sellAmount;
        const fees = input.fees !== undefined ? input.fees : existing.fees;
        const entryType = input.entryType ?? existing.entryType;
        const tradeCount = entryType === "trade" ? 1 : (input.tradeCount ?? existing.tradeCount);

        let realizedPnl = existing.realizedPnl;
        if (input.realizedPnl !== undefined && input.realizedPnl !== null) {
          realizedPnl = input.realizedPnl;
        } else if (buyAmount !== null && sellAmount !== null) {
          realizedPnl = deriveRealizedPnl({ buyAmount, sellAmount, fees });
        }

        const [row] = await tx
          .update(trades)
          .set({
            accountId: input.accountId ?? existing.accountId,
            entryType,
            tradeCount,
            symbol:
              input.symbol !== undefined
                ? input.symbol
                  ? input.symbol.toUpperCase()
                  : null
                : existing.symbol,
            openedAt: input.openedAt !== undefined ? input.openedAt : existing.openedAt,
            closedAt: input.closedAt ?? existing.closedAt,
            buyAmount,
            sellAmount,
            fees,
            realizedPnl,
            notes: input.notes !== undefined ? input.notes : existing.notes,
            updatedAt: new Date(),
          })
          .where(and(eq(trades.id, id), eq(trades.workspaceId, workspaceId)))
          .returning();
        return row ?? null;
      });
      if (!updated) return c.json({ error: "Trade not found" }, 404);
      return c.json({ trade: serializeTrade(updated) });
    } finally {
      c.executionCtx?.waitUntil?.(pool.end());
    }
  });

  api.delete("/trades/:id", async (c) => {
    const user = c.get("user");
    const workspaceId = c.get("workspaceId");
    const id = c.req.param("id");
    const { db, pool } = createDb(c.env.DATABASE_URL);
    try {
      const [deleted] = await withUserContext(db, user.id, (tx) =>
        tx
          .delete(trades)
          .where(and(eq(trades.id, id), eq(trades.workspaceId, workspaceId)))
          .returning({ id: trades.id }),
      );
      if (!deleted) return c.json({ error: "Trade not found" }, 404);
      return c.json({ deletedId: deleted.id });
    } finally {
      c.executionCtx?.waitUntil?.(pool.end());
    }
  });

  // --- Capital Flows ---
  api.get("/capital-flows", async (c) => {
    const user = c.get("user");
    const workspaceId = c.get("workspaceId");
    const accountId = c.req.query("accountId")?.trim();
    const { db, pool } = createDb(c.env.DATABASE_URL);
    try {
      const rows = await withUserContext(db, user.id, (tx) =>
        tx
          .select()
          .from(capitalFlows)
          .where(
            accountId
              ? and(
                  eq(capitalFlows.workspaceId, workspaceId),
                  eq(capitalFlows.accountId, accountId),
                )
              : eq(capitalFlows.workspaceId, workspaceId),
          )
          .orderBy(desc(capitalFlows.flowDate), desc(capitalFlows.createdAt))
          .limit(500),
      );
      return c.json({ capitalFlows: rows.map(serializeCapitalFlow) });
    } finally {
      c.executionCtx?.waitUntil?.(pool.end());
    }
  });

  api.post("/capital-flows", zValidator("json", createCapitalFlowInputSchema), async (c) => {
    const user = c.get("user");
    const workspaceId = c.get("workspaceId");
    const input = c.req.valid("json");
    const { db, pool } = createDb(c.env.DATABASE_URL);
    try {
      const created = await withUserContext(db, user.id, async (tx) => {
        const [acc] = await tx
          .select({ id: accounts.id })
          .from(accounts)
          .where(and(eq(accounts.id, input.accountId), eq(accounts.workspaceId, workspaceId)))
          .limit(1);
        if (!acc) return null;

        const [row] = await tx
          .insert(capitalFlows)
          .values({
            workspaceId,
            accountId: input.accountId,
            flowDate: input.flowDate,
            type: input.type,
            amount: input.amount,
            notes: input.notes ?? null,
          })
          .returning();
        return row ?? null;
      });
      if (!created) return c.json({ error: "Trading account not found" }, 404);
      return c.json({ capitalFlow: serializeCapitalFlow(created) }, 201);
    } finally {
      c.executionCtx?.waitUntil?.(pool.end());
    }
  });

  api.patch("/capital-flows/:id", zValidator("json", updateCapitalFlowInputSchema), async (c) => {
    const user = c.get("user");
    const workspaceId = c.get("workspaceId");
    const id = c.req.param("id");
    const input = c.req.valid("json");
    const { db, pool } = createDb(c.env.DATABASE_URL);
    try {
      const [updated] = await withUserContext(db, user.id, (tx) =>
        tx
          .update(capitalFlows)
          .set({
            ...input,
            updatedAt: new Date(),
          })
          .where(and(eq(capitalFlows.id, id), eq(capitalFlows.workspaceId, workspaceId)))
          .returning(),
      );
      if (!updated) return c.json({ error: "Capital flow not found" }, 404);
      return c.json({ capitalFlow: serializeCapitalFlow(updated) });
    } finally {
      c.executionCtx?.waitUntil?.(pool.end());
    }
  });

  api.delete("/capital-flows/:id", async (c) => {
    const user = c.get("user");
    const workspaceId = c.get("workspaceId");
    const id = c.req.param("id");
    const { db, pool } = createDb(c.env.DATABASE_URL);
    try {
      const [deleted] = await withUserContext(db, user.id, (tx) =>
        tx
          .delete(capitalFlows)
          .where(and(eq(capitalFlows.id, id), eq(capitalFlows.workspaceId, workspaceId)))
          .returning({ id: capitalFlows.id }),
      );
      if (!deleted) return c.json({ error: "Capital flow not found" }, 404);
      return c.json({ deletedId: deleted.id });
    } finally {
      c.executionCtx?.waitUntil?.(pool.end());
    }
  });

  // --- Analytics ---
  api.get("/analytics", async (c) => {
    const user = c.get("user");
    const workspaceId = c.get("workspaceId");
    const periodParsed = periodFilterSchema.safeParse(c.req.query("period") ?? "1M");
    const period = periodParsed.success ? periodParsed.data : "1M";

    const refDateParsed = c.req.query("referenceDate")
      ? isoDateSchema.safeParse(c.req.query("referenceDate"))
      : null;
    const referenceDate = refDateParsed?.success ? refDateParsed.data : undefined;

    const includeArchived = c.req.query("includeArchived") !== "false";
    const accountIdsParam = c.req.query("accountIds")?.trim();
    const requestedAccountIds = accountIdsParam
      ? accountIdsParam
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : null;

    const { db, pool } = createDb(c.env.DATABASE_URL);
    try {
      const data = await withUserContext(db, user.id, async (tx) => {
        const allAccounts = await tx
          .select()
          .from(accounts)
          .where(eq(accounts.workspaceId, workspaceId))
          .orderBy(asc(accounts.isArchived), asc(accounts.createdAt));

        const filteredAccounts = allAccounts.filter((acc) => {
          if (!includeArchived && acc.isArchived) return false;
          if (requestedAccountIds && !requestedAccountIds.includes(acc.id)) return false;
          return true;
        });

        const targetIds = filteredAccounts.map((a) => a.id);
        if (targetIds.length === 0) {
          return { accounts: [], trades: [], capitalFlows: [] };
        }

        const [tradeRows, flowRows] = await Promise.all([
          tx
            .select()
            .from(trades)
            .where(and(eq(trades.workspaceId, workspaceId), inArray(trades.accountId, targetIds))),
          tx
            .select()
            .from(capitalFlows)
            .where(
              and(
                eq(capitalFlows.workspaceId, workspaceId),
                inArray(capitalFlows.accountId, targetIds),
              ),
            ),
        ]);

        return {
          accounts: filteredAccounts,
          trades: tradeRows,
          capitalFlows: flowRows,
        };
      });

      const analytics = computeAnalytics({
        accounts: data.accounts,
        trades: data.trades,
        capitalFlows: data.capitalFlows,
        period,
        referenceDate,
      });

      return c.json(analytics);
    } finally {
      c.executionCtx?.waitUntil?.(pool.end());
    }
  });

  // --- Todos (PRD-02 deterministic sorting) ---
  api.get("/todos", async (c) => {
    const user = c.get("user");
    const workspaceId = c.get("workspaceId");
    const categoryParam = c.req.query("category");
    const categoryParsed = categoryParam ? todoCategorySchema.safeParse(categoryParam) : null;
    const category = categoryParsed?.success ? categoryParsed.data : null;

    const { db, pool } = createDb(c.env.DATABASE_URL);
    try {
      const rows = await withUserContext(db, user.id, (tx) =>
        tx
          .select()
          .from(todos)
          .where(
            category
              ? and(eq(todos.workspaceId, workspaceId), eq(todos.category, category))
              : eq(todos.workspaceId, workspaceId),
          )
          .orderBy(
            // Incomplete first -> due date (earliest first, nulls last) -> priority (high->low) -> newest
            sql`CASE WHEN ${todos.status} = 'todo' THEN 0 ELSE 1 END`,
            sql`${todos.dueDate} ASC NULLS LAST`,
            sql`CASE ${todos.priority} WHEN 'high' THEN 0 WHEN 'medium' THEN 1 WHEN 'low' THEN 2 ELSE 3 END`,
            desc(todos.createdAt),
          ),
      );
      return c.json({ todos: rows.map(serializeTodo) });
    } finally {
      c.executionCtx?.waitUntil?.(pool.end());
    }
  });

  api.post("/todos", zValidator("json", createTodoInputSchema), async (c) => {
    const user = c.get("user");
    const workspaceId = c.get("workspaceId");
    const input = c.req.valid("json");
    const { db, pool } = createDb(c.env.DATABASE_URL);
    try {
      const [created] = await withUserContext(db, user.id, (tx) =>
        tx
          .insert(todos)
          .values({
            workspaceId,
            title: input.title,
            category: input.category,
            priority: input.priority ?? null,
            dueDate: input.dueDate ?? null,
            assetSymbol: input.assetSymbol ? input.assetSymbol.toUpperCase() : null,
            notes: input.notes ?? null,
            link: input.link ?? null,
          })
          .returning(),
      );
      return c.json({ todo: serializeTodo(created!) }, 201);
    } finally {
      c.executionCtx?.waitUntil?.(pool.end());
    }
  });

  api.patch("/todos/:id", zValidator("json", updateTodoInputSchema), async (c) => {
    const user = c.get("user");
    const workspaceId = c.get("workspaceId");
    const id = c.req.param("id");
    const input = c.req.valid("json");
    const { db, pool } = createDb(c.env.DATABASE_URL);
    try {
      const updated = await withUserContext(db, user.id, async (tx) => {
        const [existing] = await tx
          .select()
          .from(todos)
          .where(and(eq(todos.id, id), eq(todos.workspaceId, workspaceId)))
          .limit(1);
        if (!existing) return null;

        const nextStatus = input.status ?? existing.status;
        const completedAt =
          nextStatus === "done"
            ? (existing.completedAt ?? new Date())
            : input.status === "todo"
              ? null
              : existing.completedAt;

        const [row] = await tx
          .update(todos)
          .set({
            title: input.title ?? existing.title,
            category: input.category ?? existing.category,
            status: nextStatus,
            priority: input.priority !== undefined ? input.priority : existing.priority,
            dueDate: input.dueDate !== undefined ? input.dueDate : existing.dueDate,
            assetSymbol:
              input.assetSymbol !== undefined
                ? input.assetSymbol
                  ? input.assetSymbol.toUpperCase()
                  : null
                : existing.assetSymbol,
            notes: input.notes !== undefined ? input.notes : existing.notes,
            link: input.link !== undefined ? input.link : existing.link,
            completedAt,
            updatedAt: new Date(),
          })
          .where(and(eq(todos.id, id), eq(todos.workspaceId, workspaceId)))
          .returning();
        return row ?? null;
      });
      if (!updated) return c.json({ error: "Todo not found" }, 404);
      return c.json({ todo: serializeTodo(updated) });
    } finally {
      c.executionCtx?.waitUntil?.(pool.end());
    }
  });

  api.delete("/todos/:id", async (c) => {
    const user = c.get("user");
    const workspaceId = c.get("workspaceId");
    const id = c.req.param("id");
    const { db, pool } = createDb(c.env.DATABASE_URL);
    try {
      const [deleted] = await withUserContext(db, user.id, (tx) =>
        tx
          .delete(todos)
          .where(and(eq(todos.id, id), eq(todos.workspaceId, workspaceId)))
          .returning({ id: todos.id }),
      );
      if (!deleted) return c.json({ error: "Todo not found" }, 404);
      return c.json({ deletedId: deleted.id });
    } finally {
      c.executionCtx?.waitUntil?.(pool.end());
    }
  });

  app.route("/api", api);

  return app;
}

const app = createApp();

export default {
  fetch: app.fetch,
};
