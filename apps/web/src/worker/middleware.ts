import { and, asc, createDb, eq, withUserContext, workspaceMembers } from "@tenda/db";
import type { MiddlewareHandler } from "hono";
import { createAuth } from "./auth.js";
import type { AppVariables, Env } from "./env.js";

/**
 * Authenticates the request via Better Auth (cookie or bearer token) and resolves
 * the user's active workspace membership. Sets `{ user, workspaceId, workspaceRole }`
 * on the Hono context so every downstream route enforces workspace isolation.
 */
export const requireWorkspace: MiddlewareHandler<{
  Bindings: Env;
  Variables: AppVariables;
}> = async (c, next) => {
  if (!c.env.DATABASE_URL || !c.env.BETTER_AUTH_SECRET || !c.env.BETTER_AUTH_URL) {
    return c.json({ error: "Server auth/database environment is not configured" }, 503);
  }

  const { db, pool } = createDb(c.env.DATABASE_URL);
  try {
    const auth = createAuth(c.env, db);
    const sessionResult = await auth.api.getSession({
      headers: c.req.raw.headers,
    });

    if (!sessionResult?.user) {
      return c.json({ error: "Unauthorized" }, 401);
    }

    const requestedWorkspaceId = c.req.header("x-workspace-id")?.trim();

    const membership = await withUserContext(db, sessionResult.user.id, async (tx) => {
      if (requestedWorkspaceId) {
        const [found] = await tx
          .select({
            workspaceId: workspaceMembers.workspaceId,
            role: workspaceMembers.role,
          })
          .from(workspaceMembers)
          .where(
            and(
              eq(workspaceMembers.userId, sessionResult.user.id),
              eq(workspaceMembers.workspaceId, requestedWorkspaceId),
            ),
          )
          .limit(1);
        return found ?? null;
      }

      const [first] = await tx
        .select({
          workspaceId: workspaceMembers.workspaceId,
          role: workspaceMembers.role,
        })
        .from(workspaceMembers)
        .where(eq(workspaceMembers.userId, sessionResult.user.id))
        .orderBy(asc(workspaceMembers.createdAt))
        .limit(1);
      return first ?? null;
    });

    if (!membership) {
      return c.json({ error: "No accessible workspace found" }, 403);
    }

    c.set("user", {
      id: sessionResult.user.id,
      name: sessionResult.user.name,
      email: sessionResult.user.email,
      image: sessionResult.user.image ?? null,
    });
    c.set("workspaceId", membership.workspaceId);
    c.set("workspaceRole", membership.role);

    await next();
  } finally {
    c.executionCtx?.waitUntil?.(pool.end());
  }
};
