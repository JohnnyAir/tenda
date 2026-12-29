import { z } from "zod";

const SIGNED_DECIMAL_REGEX = /^-?\d+(\.\d{1,8})?$/;
const NON_NEGATIVE_DECIMAL_REGEX = /^\d+(\.\d{1,8})?$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const signedDecimalSchema = z
  .string()
  .trim()
  .regex(SIGNED_DECIMAL_REGEX, "Must be a valid decimal with up to 8 decimal places");

export const nonNegativeDecimalSchema = z
  .string()
  .trim()
  .regex(NON_NEGATIVE_DECIMAL_REGEX, "Must be a non-negative decimal with up to 8 decimal places");

export const positiveDecimalSchema = nonNegativeDecimalSchema.refine(
  (value) => Number.parseFloat(value) > 0,
  "Amount must be greater than 0",
);

export const isoDateSchema = z
  .string()
  .trim()
  .regex(ISO_DATE_REGEX, "Must be a valid date in YYYY-MM-DD format")
  .refine((val) => {
    const parsed = new Date(`${val}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === val;
  }, "Must be a real calendar date");

export const periodFilterSchema = z.enum(["1D", "1W", "1M", "YTD", "1Y", "All"]);
export type PeriodFilter = z.infer<typeof periodFilterSchema>;

export const workspaceRoleSchema = z.enum(["owner", "editor", "viewer"]);
export type WorkspaceRole = z.infer<typeof workspaceRoleSchema>;

// --- Accounts ---
export const accountSchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
  name: z.string().min(1).max(100),
  brokerOrExchange: z.string().max(100).nullable(),
  currency: z.string().min(1).max(10),
  isArchived: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Account = z.infer<typeof accountSchema>;

export const createAccountInputSchema = z.object({
  name: z.string().trim().min(1, "Account name is required").max(100),
  brokerOrExchange: z.string().trim().max(100).nullable().optional(),
  currency: z.string().trim().min(1).max(10).default("USD"),
});
export type CreateAccountInput = z.infer<typeof createAccountInputSchema>;

export const updateAccountInputSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  brokerOrExchange: z.string().trim().max(100).nullable().optional(),
  currency: z.string().trim().min(1).max(10).optional(),
});
export type UpdateAccountInput = z.infer<typeof updateAccountInputSchema>;

export const archiveAccountInputSchema = z.object({
  isArchived: z.boolean(),
});
export type ArchiveAccountInput = z.infer<typeof archiveAccountInputSchema>;

// --- Trades ---
export const tradeEntryTypeSchema = z.enum(["trade", "daily_summary"]);
export type TradeEntryType = z.infer<typeof tradeEntryTypeSchema>;

export const tradeSchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
  accountId: z.string().uuid(),
  entryType: tradeEntryTypeSchema,
  tradeCount: z.number().int().min(1),
  symbol: z.string().max(32).nullable(),
  openedAt: isoDateSchema.nullable(),
  closedAt: isoDateSchema,
  buyAmount: signedDecimalSchema.nullable(),
  sellAmount: signedDecimalSchema.nullable(),
  fees: nonNegativeDecimalSchema,
  realizedPnl: signedDecimalSchema,
  notes: z.string().max(2000).nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Trade = z.infer<typeof tradeSchema>;

const baseTradeFieldsSchema = z.object({
  accountId: z.string().uuid("Select a trading account"),
  entryType: tradeEntryTypeSchema.default("trade"),
  tradeCount: z.number().int().min(1).max(10000).default(1),
  symbol: z.string().trim().max(32).nullable().optional(),
  openedAt: isoDateSchema.nullable().optional(),
  closedAt: isoDateSchema,
  buyAmount: nonNegativeDecimalSchema.nullable().optional(),
  sellAmount: nonNegativeDecimalSchema.nullable().optional(),
  fees: nonNegativeDecimalSchema.default("0"),
  realizedPnl: signedDecimalSchema.nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const createTradeInputSchema = baseTradeFieldsSchema.superRefine((data, ctx) => {
  const hasDirectPnl = data.realizedPnl !== null && data.realizedPnl !== undefined;
  const hasBuy = data.buyAmount !== null && data.buyAmount !== undefined;
  const hasSell = data.sellAmount !== null && data.sellAmount !== undefined;

  if (!hasDirectPnl && !(hasBuy && hasSell)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Provide either realized PnL directly, or both buy amount and sell amount",
      path: ["realizedPnl"],
    });
  }
  if (hasBuy !== hasSell) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Both buy amount and sell amount are required in Buy/Sell mode",
      path: [hasBuy ? "sellAmount" : "buyAmount"],
    });
  }
  if (data.entryType === "trade" && data.tradeCount !== 1) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Individual trade entries must have trade count equal to 1",
      path: ["tradeCount"],
    });
  }
});
export type CreateTradeInput = z.infer<typeof createTradeInputSchema>;

export const updateTradeInputSchema = baseTradeFieldsSchema.partial();
export type UpdateTradeInput = z.infer<typeof updateTradeInputSchema>;

// --- Capital Flows ---
export const capitalFlowTypeSchema = z.enum(["deposit", "withdrawal"]);
export type CapitalFlowType = z.infer<typeof capitalFlowTypeSchema>;

export const capitalFlowSchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
  accountId: z.string().uuid(),
  flowDate: isoDateSchema,
  type: capitalFlowTypeSchema,
  amount: positiveDecimalSchema,
  notes: z.string().max(1000).nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type CapitalFlow = z.infer<typeof capitalFlowSchema>;

export const createCapitalFlowInputSchema = z.object({
  accountId: z.string().uuid("Select a trading account"),
  flowDate: isoDateSchema,
  type: capitalFlowTypeSchema,
  amount: positiveDecimalSchema,
  notes: z.string().trim().max(1000).nullable().optional(),
});
export type CreateCapitalFlowInput = z.infer<typeof createCapitalFlowInputSchema>;

export const updateCapitalFlowInputSchema = createCapitalFlowInputSchema.partial();
export type UpdateCapitalFlowInput = z.infer<typeof updateCapitalFlowInputSchema>;

// --- Todos ---
export const todoCategorySchema = z.enum(["research", "trade_idea", "education"]);
export type TodoCategory = z.infer<typeof todoCategorySchema>;

export const todoStatusSchema = z.enum(["todo", "done"]);
export type TodoStatus = z.infer<typeof todoStatusSchema>;

export const todoPrioritySchema = z.enum(["low", "medium", "high"]);
export type TodoPriority = z.infer<typeof todoPrioritySchema>;

export const todoSchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
  title: z.string().min(1).max(300),
  category: todoCategorySchema,
  status: todoStatusSchema,
  priority: todoPrioritySchema.nullable(),
  dueDate: isoDateSchema.nullable(),
  assetSymbol: z.string().max(32).nullable(),
  notes: z.string().max(4000).nullable(),
  link: z.string().url().max(2000).nullable(),
  completedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Todo = z.infer<typeof todoSchema>;

export const createTodoInputSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(300),
  category: todoCategorySchema.default("research"),
  priority: todoPrioritySchema.nullable().optional(),
  dueDate: isoDateSchema.nullable().optional(),
  assetSymbol: z.string().trim().max(32).nullable().optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
  link: z
    .string()
    .trim()
    .url("Must be a valid URL (include https://)")
    .max(2000)
    .nullable()
    .optional(),
});
export type CreateTodoInput = z.infer<typeof createTodoInputSchema>;

export const updateTodoInputSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  category: todoCategorySchema.optional(),
  status: todoStatusSchema.optional(),
  priority: todoPrioritySchema.nullable().optional(),
  dueDate: isoDateSchema.nullable().optional(),
  assetSymbol: z.string().trim().max(32).nullable().optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
  link: z
    .string()
    .trim()
    .url("Must be a valid URL (include https://)")
    .max(2000)
    .nullable()
    .optional(),
});
export type UpdateTodoInput = z.infer<typeof updateTodoInputSchema>;
