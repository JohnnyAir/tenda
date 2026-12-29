import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { workspaces } from "./tenancy";

export const tradeEntryTypeEnum = pgEnum("trade_entry_type", ["trade", "daily_summary"]);
export const capitalFlowTypeEnum = pgEnum("capital_flow_type", ["deposit", "withdrawal"]);
export const todoCategoryEnum = pgEnum("todo_category", ["research", "trade_idea", "education"]);
export const todoStatusEnum = pgEnum("todo_status", ["todo", "done"]);
export const todoPriorityEnum = pgEnum("todo_priority", ["low", "medium", "high"]);

/** Trading accounts (PRD-01). */
export const accounts = pgTable(
  "accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    brokerOrExchange: text("broker_or_exchange"),
    currency: text("currency").notNull().default("USD"),
    isArchived: boolean("is_archived").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("accounts_workspace_id_idx").on(table.workspaceId)],
);

/** Realized trades & daily summaries (PRD-01). */
export const trades = pgTable(
  "trades",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    entryType: tradeEntryTypeEnum("entry_type").notNull().default("trade"),
    tradeCount: integer("trade_count").notNull().default(1),
    symbol: text("symbol"),
    openedAt: date("opened_at"),
    closedAt: date("closed_at").notNull(),
    buyAmount: numeric("buy_amount", { precision: 18, scale: 8 }),
    sellAmount: numeric("sell_amount", { precision: 18, scale: 8 }),
    fees: numeric("fees", { precision: 18, scale: 8 }).notNull().default("0"),
    realizedPnl: numeric("realized_pnl", { precision: 18, scale: 8 }).notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("trades_workspace_id_idx").on(table.workspaceId),
    index("trades_workspace_closed_at_idx").on(table.workspaceId, table.closedAt),
    index("trades_account_id_idx").on(table.accountId),
    check("trades_trade_count_positive", sql`${table.tradeCount} >= 1`),
  ],
);

/** Capital deposits & withdrawals (PRD-01). */
export const capitalFlows = pgTable(
  "capital_flows",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    flowDate: date("flow_date").notNull(),
    type: capitalFlowTypeEnum("type").notNull(),
    amount: numeric("amount", { precision: 18, scale: 8 }).notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("capital_flows_workspace_id_idx").on(table.workspaceId),
    index("capital_flows_workspace_flow_date_idx").on(table.workspaceId, table.flowDate),
    index("capital_flows_account_id_idx").on(table.accountId),
    check("capital_flows_amount_positive", sql`${table.amount} > 0`),
  ],
);

/** Simple finance todos (PRD-02). */
export const todos = pgTable(
  "todos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    category: todoCategoryEnum("category").notNull().default("research"),
    status: todoStatusEnum("status").notNull().default("todo"),
    priority: todoPriorityEnum("priority"),
    dueDate: date("due_date"),
    assetSymbol: text("asset_symbol"),
    notes: text("notes"),
    link: text("link"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("todos_workspace_id_idx").on(table.workspaceId),
    index("todos_workspace_status_idx").on(table.workspaceId, table.status),
  ],
);
