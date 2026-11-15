/** Applies `drizzle/` to the database, then grants the application role.
 *
 *  Two connections on purpose: migrations run as the owner, the API runs as a
 *  non-superuser role that RLS applies to. Collapsing them into one is how a
 *  system ends up serving traffic on a superuser DSN and silently losing tenant
 *  isolation.
 *
 *      tsx scripts/migrate.ts            apply pending migrations
 *      tsx scripts/migrate.ts --reset    drop and recreate the public schema
 */
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import { sql } from 'drizzle-orm'
import postgres from 'postgres'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { loadEnv } from '../src/env'

const here = dirname(fileURLToPath(import.meta.url))
const migrationsFolder = resolve(here, '..', 'drizzle')

function appRoleFrom(url: string): { role: string; password: string | null } {
  const parsed = new URL(url)
  return {
    role: decodeURIComponent(parsed.username || 'salis_app'),
    password: parsed.password ? decodeURIComponent(parsed.password) : null,
  }
}

type MigrationDb = ReturnType<typeof drizzle>

/** Identifiers come from fixed migration arrays or the configured role name. */
function identifier(value: string): string {
  return `"${value.replace(/"/g, '""')}"`
}

/** PostgreSQL grants and revokes are idempotent; keep each privilege decision
 *  in one named list instead of repeating slightly different statements. */
async function revokeOnTables(
  db: MigrationDb,
  role: string,
  privileges: string,
  tables: readonly string[],
): Promise<void> {
  for (const table of tables) {
    await db.execute(sql.raw(`revoke ${privileges} on ${identifier(table)} from ${identifier(role)}`))
  }
}

export async function runMigrations(options: { reset?: boolean } = {}): Promise<void> {
  const config = loadEnv()
  /* `--reset` drops the public schema — every tenant's data. `npm run db:reset`
   * runs it before seed.ts, so the seed's own production guard would only fire
   * after the damage; the refusal has to live here, before any connection. */
  if (options.reset && config.NODE_ENV === 'production') {
    throw new Error('migrate --reset refuses to run with NODE_ENV=production: it drops the public schema.')
  }
  const adminUrl = config.DATABASE_ADMIN_URL ?? config.DATABASE_URL
  const client = postgres(adminUrl, { max: 1, onnotice: () => {} })
  const db = drizzle(client)

  try {
    if (options.reset) {
      await db.execute(sql`drop schema if exists drizzle cascade`)
      await db.execute(sql`drop schema public cascade`)
      await db.execute(sql`create schema public`)
    }

    await migrate(db, { migrationsFolder })

    const { role, password } = appRoleFrom(config.DATABASE_URL)
    const isSameRole = new URL(adminUrl).username === role
    if (!isSameRole) {
      const exists = await db.execute(sql`select 1 from pg_roles where rolname = ${role}`)
      if (exists.length === 0) {
        if (!password) {
          throw new Error(
            `the application role "${role}" does not exist and DATABASE_URL carries no password to create it with`,
          )
        }
        await db.execute(
          sql.raw(`create role "${role}" login password '${password.replace(/'/g, "''")}'`),
        )
      }
      /* Deliberately no BYPASSRLS and no superuser: the whole point of the
       * separate role is that policies apply to it. */
      await db.execute(sql.raw(`grant usage on schema public to ${identifier(role)}`))
      await db.execute(
        sql.raw(`grant select, insert, update, delete on all tables in schema public to ${identifier(role)}`),
      )
      await db.execute(sql.raw(`grant usage, select on all sequences in schema public to ${identifier(role)}`))
      await db.execute(
        sql.raw(
          `alter default privileges in schema public grant select, insert, update, delete on tables to ${identifier(role)}`,
        ),
      )

      /* Evidence and event logs are append-only. Their statement triggers are
       * the enforcement; these revokes make the same intent visible in the
       * grant table. Consent changes and ledger corrections are new rows. */
      await revokeOnTables(db, role, 'update, delete', [
        'audit_log',
        'ai_outputs',
        'automation_runs',
        'loyalty_entries',
        'chat_messages',
        'marketing_automation_runs',
        'marketing_consent_records',
        'retention_erasures',
      ])

      /* `otp_challenges` holds live authentication material, so the blanket
       * grant above is too wide for it. The narrowing below is derived from
       * what `src/auth/otp.ts` actually executes, not from a rule of thumb.
       *
       *   SELECT   the throttle, verification and recovery paths all read
       *   INSERT   `issueChallenge`
       *   UPDATE   two columns only — see below
       *   DELETE   never. No code path deletes a challenge; consumption is
       *            `verified_at`, not a row removal, and there is no cleanup
       *            sweep. Revoked. If a retention job is added later it needs
       *            this back, deliberately and with its own reason.
       *
       * Revoking table-level UPDATE completely would break both OTP security
       * properties: counting attempts caps brute force, and stamping
       * `verified_at` stops replay. Column-level UPDATE is tighter without
       * removing either protection: the application role cannot rewrite
       * `code_hash`, extend `expires_at`, or redirect `destination`. */
      await revokeOnTables(db, role, 'update, delete', ['otp_challenges'])
      await db.execute(
        sql.raw(`grant update (attempts, verified_at) on otp_challenges to ${identifier(role)}`),
      )

      /* Derived stock and invoice totals are written only by their SECURITY
       * DEFINER triggers, never directly by application code. */
      await revokeOnTables(db, role, 'insert, update, delete', [
        'invoice_summary_rollup',
        'part_branch_stock',
      ])
    }
  } finally {
    await client.end({ timeout: 5 })
  }
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
if (invokedDirectly) {
  runMigrations({ reset: process.argv.includes('--reset') })
    .then(() => process.stdout.write('migrations applied\n'))
    .catch((error: unknown) => {
      process.stderr.write(`${(error as Error).stack ?? String(error)}\n`)
      process.exit(1)
    })
}
