import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));
const sqlPath = resolve(__dirname, "../sql/rls.sql");
const connectionString = process.env.DATABASE_OWNER_URL ?? process.env.DATABASE_URL;

if (!connectionString) {
  console.error("Error: DATABASE_OWNER_URL or DATABASE_URL must be set to apply RLS policies.");
  process.exit(1);
}

const rlsSql = readFileSync(sqlPath, "utf8");
const client = new pg.Client({ connectionString });

try {
  await client.connect();
  await client.query(rlsSql);
  console.log("Applied Postgres RLS policies from packages/db/sql/rls.sql.");
} catch (err) {
  console.error("Failed to apply RLS policies:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
