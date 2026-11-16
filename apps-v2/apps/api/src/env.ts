import { z } from "zod";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Load `.env` for local development.
 *
 * The Prisma CLI reads it on its own, but the server process does not — which
 * is why `npm run db:migrate` works while `npm run dev` would otherwise fail.
 * In production the environment is supplied by the platform and no file exists,
 * so a missing file is not an error.
 */
const envFile = resolve(dirname(fileURLToPath(import.meta.url)), "../.env");
if (existsSync(envFile) && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(envFile);
}

/**
 * Configuration. Fails fast at boot rather than at the first request — a
 * missing JWT secret must never degrade into an unsigned token.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  DIRECT_URL: z.string().min(1).optional(),
  /** Connection for the RLS-bypassing system paths — see prisma/roles.sql. */
  SYSTEM_DATABASE_URL: z.string().min(1).optional(),
  JWT_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  ACCESS_TTL: z.string().default("15m"),
  REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(30),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  /** Seller VAT number stamped onto ZATCA invoices when the org has none. */
  DEFAULT_SELLER_VAT: z.string().default("300000000000003"),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
  throw new Error(`Invalid environment:\n${issues}`);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === "production";
