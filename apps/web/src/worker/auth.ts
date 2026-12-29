import {
  type TendaDb,
  authAccount,
  session,
  user,
  verification,
  withUserContext,
  workspaceMembers,
  workspaces,
} from "@tenda/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer } from "better-auth/plugins";
import type { Env } from "./env.js";

/**
 * Create a Better Auth instance bound to the request's Neon Drizzle DB.
 * - Email + Password enabled (Phase 1)
 * - Google OAuth enabled when GOOGLE_CLIENT_ID/SECRET are configured
 * - Bearer plugin enabled for Phase 2 Tauri desktop sessions (ADR-002)
 * - Auto-provisions a default "Personal" workspace on signup
 */
export function createAuth(env: Env, db: TendaDb) {
  const hasGoogle = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
  const trustedOrigins = [env.BETTER_AUTH_URL];
  if (env.CORS_ORIGIN) {
    trustedOrigins.push(env.CORS_ORIGIN);
  }

  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    basePath: "/api/auth",
    trustedOrigins,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user,
        session,
        account: authAccount,
        verification,
      },
    }),
    emailAndPassword: {
      enabled: true,
    },
    ...(hasGoogle
      ? {
          socialProviders: {
            google: {
              clientId: env.GOOGLE_CLIENT_ID!,
              clientSecret: env.GOOGLE_CLIENT_SECRET!,
            },
          },
        }
      : {}),
    plugins: [bearer()],
    databaseHooks: {
      user: {
        create: {
          after: async (createdUser) => {
            await withUserContext(db, createdUser.id, async (tx) => {
              const [workspace] = await tx
                .insert(workspaces)
                .values({
                  name: "Personal",
                  createdBy: createdUser.id,
                })
                .returning({ id: workspaces.id });

              if (workspace) {
                await tx.insert(workspaceMembers).values({
                  workspaceId: workspace.id,
                  userId: createdUser.id,
                  role: "owner",
                });
              }
            });
          },
        },
      },
    },
  });
}
