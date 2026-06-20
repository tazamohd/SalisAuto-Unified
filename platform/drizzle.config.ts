import { defineConfig } from "drizzle-kit";

/**
 * Drizzle Kit configuration for the platform rails.
 *
 * Uses PLATFORM_DATABASE_URL (not DATABASE_URL) to keep the platform schema
 * isolated from gms/ and any other app that reads DATABASE_URL. Both variables
 * can point at the same Postgres cluster on a different logical database, or at
 * separate clusters in production.
 *
 * To run against the shared dev cluster set:
 *   export PLATFORM_DATABASE_URL="postgresql://user:pass@host:5432/platform_dev"
 */
if (!process.env.PLATFORM_DATABASE_URL) {
  throw new Error("PLATFORM_DATABASE_URL is not set — platform migrations require an isolated connection string");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./schema/index.ts",
  out: "./migrations",
  dbCredentials: {
    url: process.env.PLATFORM_DATABASE_URL,
  },
  /** Generate verbose SQL (one statement per line, no bundled DDL). */
  verbose: true,
  /** Strict mode: reject destructive schema diffs without an explicit confirmation. */
  strict: true,
});
