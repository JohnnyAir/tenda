import { Pool as NeonPool } from "@neondatabase/serverless";
import { sql } from "drizzle-orm";
import { type NeonDatabase, drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Pool as PgPool } from "pg";
import * as schema from "./schema/index.js";

export type TendaDb = NeonDatabase<typeof schema>;
export type TendaTx = Parameters<Parameters<TendaDb["transaction"]>[0]>[0];
export interface TendaPool {
  end(): Promise<void>;
}

function isLocalPostgresUrl(databaseUrl: string): boolean {
  try {
    const parsed = new URL(databaseUrl);
    return parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  } catch {
    return false;
  }
}

/**
 * Create a Drizzle DB instance.
 * - Uses standard TCP `pg` Pool (`drizzle-orm/node-postgres`) for local Docker Postgres (`localhost`/`127.0.0.1`).
 * - Uses `@neondatabase/serverless` Pool (`drizzle-orm/neon-serverless`) for remote Neon URLs.
 * Both support interactive transactions required for `SET LOCAL app.current_user_id` RLS context.
 */
export function createDb(databaseUrl: string): { db: TendaDb; pool: TendaPool } {
  if (isLocalPostgresUrl(databaseUrl)) {
    const pool = new PgPool({ connectionString: databaseUrl });
    const db = drizzlePg(pool, { schema }) as unknown as TendaDb;
    return { db, pool };
  }
  const pool = new NeonPool({ connectionString: databaseUrl });
  const db = drizzleNeon(pool, { schema });
  return { db, pool };
}

/**
 * Execute authenticated database operations inside a transaction with
 * Postgres RLS user context set via `SET LOCAL app.current_user_id`.
 * (ADR-002 defense-in-depth alongside explicit Hono workspace filtering.)
 */
export async function withUserContext<T>(
  db: TendaDb,
  userId: string,
  fn: (tx: TendaTx) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.current_user_id', ${userId}, true)`);
    return fn(tx);
  });
}
