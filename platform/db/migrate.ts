/**
 * Platform migration runner.
 *
 * Run:  npm run db:migrate
 *       (or: PLATFORM_DATABASE_URL=... tsx db/migrate.ts)
 *
 * Uses drizzle-orm/node-postgres + the `pg` driver so it works against both
 * local Postgres (TCP, e.g. localhost:5432) and Neon (which accepts standard
 * pg connections over TCP as well). The @neondatabase/serverless HTTP
 * transport would fail against localhost, so we avoid it here.
 */

import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

const connectionString = process.env.PLATFORM_DATABASE_URL;
if (!connectionString) {
  console.error("PLATFORM_DATABASE_URL is not set");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString });
const db = drizzle(pool);

console.log("Running platform migrations...");

await migrate(db, { migrationsFolder: "./migrations" });

console.log("Platform migrations complete.");
await pool.end();
process.exit(0);
