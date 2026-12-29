import type {
  Account,
  AnalyticsResult,
  CapitalFlow,
  CreateAccountInput,
  CreateCapitalFlowInput,
  CreateTodoInput,
  CreateTradeInput,
  PeriodFilter,
  Todo,
  TodoCategory,
  Trade,
  UpdateAccountInput,
  UpdateCapitalFlowInput,
  UpdateTodoInput,
  UpdateTradeInput,
} from "@tenda/core";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  baseURL: window.location.origin,
  basePath: "/api/auth",
});

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
    ...init,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // ignore non-JSON body
    }
    throw new ApiError(message, res.status);
  }

  return res.json() as Promise<T>;
}

export const api = {
  health: () =>
    request<{ status: string; service: string; googleOAuthEnabled: boolean }>("/api/health"),

  // Workspace
  getWorkspace: () =>
    request<{
      user: { id: string; name: string; email: string; image?: string | null };
      activeWorkspaceId: string;
      workspaces: { id: string; name: string; role: string; createdAt: string }[];
    }>("/api/workspace"),

  // Accounts
  getAccounts: () => request<{ accounts: Account[] }>("/api/accounts"),
  createAccount: (input: CreateAccountInput) =>
    request<{ account: Account }>("/api/accounts", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateAccount: (id: string, input: UpdateAccountInput) =>
    request<{ account: Account }>(`/api/accounts/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  archiveAccount: (id: string, isArchived: boolean) =>
    request<{ account: Account }>(`/api/accounts/${id}/archive`, {
      method: "PATCH",
      body: JSON.stringify({ isArchived }),
    }),

  // Trades
  getTrades: (accountId?: string) =>
    request<{ trades: Trade[] }>(
      accountId ? `/api/trades?accountId=${encodeURIComponent(accountId)}` : "/api/trades",
    ),
  createTrade: (input: CreateTradeInput) =>
    request<{ trade: Trade }>("/api/trades", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateTrade: (id: string, input: UpdateTradeInput) =>
    request<{ trade: Trade }>(`/api/trades/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  deleteTrade: (id: string) =>
    request<{ deletedId: string }>(`/api/trades/${id}`, {
      method: "DELETE",
    }),

  // Capital Flows
  getCapitalFlows: (accountId?: string) =>
    request<{ capitalFlows: CapitalFlow[] }>(
      accountId
        ? `/api/capital-flows?accountId=${encodeURIComponent(accountId)}`
        : "/api/capital-flows",
    ),
  createCapitalFlow: (input: CreateCapitalFlowInput) =>
    request<{ capitalFlow: CapitalFlow }>("/api/capital-flows", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateCapitalFlow: (id: string, input: UpdateCapitalFlowInput) =>
    request<{ capitalFlow: CapitalFlow }>(`/api/capital-flows/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  deleteCapitalFlow: (id: string) =>
    request<{ deletedId: string }>(`/api/capital-flows/${id}`, {
      method: "DELETE",
    }),

  // Analytics
  getAnalytics: (params: {
    period: PeriodFilter;
    accountIds?: string[];
    includeArchived?: boolean;
  }) => {
    const qs = new URLSearchParams({ period: params.period });
    if (params.accountIds && params.accountIds.length > 0) {
      qs.set("accountIds", params.accountIds.join(","));
    }
    if (params.includeArchived === false) {
      qs.set("includeArchived", "false");
    }
    return request<AnalyticsResult>(`/api/analytics?${qs.toString()}`);
  },

  // Todos
  getTodos: (category?: TodoCategory) =>
    request<{ todos: Todo[] }>(
      category ? `/api/todos?category=${encodeURIComponent(category)}` : "/api/todos",
    ),
  createTodo: (input: CreateTodoInput) =>
    request<{ todo: Todo }>("/api/todos", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateTodo: (id: string, input: UpdateTodoInput) =>
    request<{ todo: Todo }>(`/api/todos/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  deleteTodo: (id: string) =>
    request<{ deletedId: string }>(`/api/todos/${id}`, {
      method: "DELETE",
    }),
};
