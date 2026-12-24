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
import { resolve } from 'node:path'
import { loadEnv } from '../src/env'
import { MIGRATIONS_FOLDER, reconcileJournalTimestamps } from './migration-journal'

const migrationsFolder = MIGRATIONS_FOLDER

function appRoleFrom(url: string): { role: string; password: string | null } {
  const parsed = new URL(url)
  return {
    role: decodeURIComponent(parsed.username || 'salis_app'),
    password: parsed.password ? decodeURIComponent(parsed.password) : null,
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

    /* Drizzle applies by timestamp only; bring the recorded rows in line with
     * the journal first, so nothing is skipped or run twice
     * (scripts/migration-journal.ts). */
    await reconcileJournalTimestamps(client)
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
      await db.execute(sql.raw(`grant usage on schema public to "${role}"`))
      await db.execute(
        sql.raw(`grant select, insert, update, delete on all tables in schema public to "${role}"`),
      )
      await db.execute(sql.raw(`grant usage, select on all sequences in schema public to "${role}"`))
      await db.execute(
        sql.raw(
          `alter default privileges in schema public grant select, insert, update, delete on tables to "${role}"`,
        ),
      )
      /* The audit log is append-only even for the application role. The trigger
       * enforces it too; this makes the intent visible in the grant table. */
      await db.execute(sql.raw(`revoke update, delete on audit_log from "${role}"`))
      /* The AI output log and the automation run log are append-only for the
       * same reason (drizzle/0041): the record of what a model said, or what an
       * automation did, is not something the application may rewrite. */
      await db.execute(sql.raw(`revoke update, delete on ai_outputs, automation_runs from "${role}"`))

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
       * The database audit recommended `REVOKE UPDATE, DELETE`. **Revoking
       * UPDATE would have been a security regression, not a hardening.** Both
       * of the OTP protections are writes to this table: the attempt counter
       * that caps brute force (`set({ attempts })`) and the consumption that
       * stops replay (`set({ verifiedAt })`). Without UPDATE a wrong code
       * cannot be counted, so a six-digit code becomes unlimited guesses, and a
       * correct code cannot be consumed, so it works forever. The recommendation
       * was written against the grant table rather than the code.
       *
       * Column-level UPDATE is the real least privilege here, and it is tighter
       * than the audit asked for: with it, a compromised application role can
       * count an attempt and consume a challenge, and cannot rewrite
       * `code_hash`, push out `expires_at`, or redirect `destination` — the
       * three writes that would turn this table into a way in. */
      await db.execute(sql.raw(`revoke update, delete on otp_challenges from "${role}"`))
      await db.execute(
        sql.raw(`grant update (attempts, verified_at) on otp_challenges to "${role}"`),
      )

      /* D-1 (0163_rls_gap_tables): `plans`, `supplier_applications` and
       * `system_health` are platform-owned control-plane tables — no code path
       * writes them through the application role, so it keeps SELECT only.
       * The REVOKEs live here as well as in the migration because the blanket
       * grant above re-grants on every run; a REVOKE in SQL alone would be
       * undone by the next deploy (the same reason the otp_challenges
       * narrowing above is done here). */
      for (const table of ['plans', 'supplier_applications', 'system_health']) {
        await db.execute(sql.raw(`revoke insert, update, delete on ${table} from "${role}"`))
      }
      /* D-1 (0163_rls_gap_tables): `webhook_events` and `message_deliveries`
       * keep their RLS open question (see the migration) but lose the grant
       * nothing uses — no code path deletes from either. The webhook ledger is
       * evidence, and delivery history is never row-removed. */
      await db.execute(
        sql.raw(`revoke delete on webhook_events, message_deliveries from "${role}"`),
      )
      /* 0178: the automation outbox is a record of what was due. Re-queueing
       * is a new row; erasing one is how an event pretends it never
       * happened. */
      await db.execute(sql.raw(`revoke delete on automation_events from "${role}"`))

      // ── BLK-013 wave 2 · pack AG ──
      /* The loyalty points ledger, chat messages and the automation run log are
       * append-only, on the same footing as the audit log: statement-level
       * triggers in `drizzle/0043_crm_loyalty.sql` refuse UPDATE, DELETE and
       * TRUNCATE for everyone, and this makes the intent visible in the grant
       * table too. No code path updates or deletes any of the three — a
       * correction to the ledger is a new `reversal` or `adjust` entry. */
      for (const table of ['loyalty_entries', 'chat_messages', 'marketing_automation_runs']) {
        await db.execute(sql.raw(`revoke update, delete on ${table} from "${role}"`))
      }
      /* Store credit (`drizzle/0190`): a movement is corrected by a reversal,
       * never edited, and a wallet is never deleted. Triggers refuse both. */
      await db.execute(sql.raw(`revoke update, delete on wallet_movements from "${role}"`))
      await db.execute(sql.raw(`revoke delete on customer_wallets from "${role}"`))
      /* MM-08: the marketing-consent record is PDPL evidence, so it is
       * append-only on the same footing as the audit log — a consent that could
       * be rewritten evidences nothing. Statement-level triggers in
       * `drizzle/0091_customer_notification_preferences.sql` refuse UPDATE,
       * DELETE and TRUNCATE; this makes the intent visible in the grant table
       * too. A change of mind is a NEW record, never an edit of the old one. */
      await db.execute(sql.raw(`revoke update, delete on marketing_consent_records from "${role}"`))

      /* V5-04: the retention ledger is both the proof that a row was erased
       * and the archive of what it held, so it is append-only on the same
       * footing as the audit log — a ledger that can be edited is not evidence
       * that anything was erased, and an archive that can be edited is not an
       * archive. Triggers in `drizzle/0104_retention.sql` refuse UPDATE,
       * DELETE and TRUNCATE for every role including the owner; this makes the
       * intent visible in the grant table too. The job only ever inserts. */
      await db.execute(sql.raw(`revoke update, delete on retention_erasures from "${role}"`))

      /* DEF-012: the invoice summary rollup is derived data whose only writer
       * is the SECURITY DEFINER statement trigger on `invoices`
       * (`drizzle/0129_invoice_summary_rollup.sql`). A direct write by the
       * application role could only make the dashboard totals disagree with
       * the invoices, so it holds SELECT and nothing else. */
      await db.execute(sql.raw(`revoke insert, update, delete on invoice_summary_rollup from "${role}"`))

      /* 2030-XBS: each branch's share of a part's stock is written only by
       * `part_branch_stock_apply()` and the opening-stock trigger
       * (`drizzle/0137_part_branch_stock.sql`), under the part's row lock. A
       * direct write could put stock on a shelf without the movement that
       * explains it. */
      await db.execute(sql.raw(`revoke insert, update, delete on part_branch_stock from "${role}"`))

      /* RLS-gap (draft `drizzle/drafts/0156_rls_gap_tables.sql`): the plan
       * catalogue, supplier applications and the system health samples are
       * platform-owned, and no path in `src/` writes any of them — the app
       * reads `plans` (billing/plans.ts) and `system_health`
       * (routes/system-status.ts, platform principals only). The blanket grant
       * above would hand every tenant request INSERT/UPDATE/DELETE on all
       * three; they hold SELECT and nothing else. A future writer needs this
       * back, deliberately and with its own reason. */
      await db.execute(
        sql.raw(`revoke insert, update, delete on plans, supplier_applications, system_health from "${role}"`),
      )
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
