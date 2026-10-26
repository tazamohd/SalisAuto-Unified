/** An ephemeral database per test run.
 *
 *  The suites talk to a real PostgreSQL because the things most worth testing
 *  here — row-level security, `SELECT … FOR UPDATE`, a unique constraint under
 *  a race — do not exist in a mock. The database is dropped and rebuilt from
 *  the committed migrations, so a passing run is evidence the migrations work
 *  and not just that the schema file parses.
 */
import { sql } from 'drizzle-orm'
import { SignJWT } from 'jose'
import postgres from 'postgres'
import type { FastifyInstance } from 'fastify'
import { ROLE_META, type RoleId } from '@salis/contract'
import { buildApp, type AppDeps } from '../src/app'
import { createDb, type DbHandle } from '../src/db/client'
import { loadEnv, loadDotEnvFile, type Env } from '../src/env'
import { runMigrations } from '../scripts/migrate'
import { seedAll } from '../scripts/seed'
import { SEED } from '../scripts/seed'
import type { Tx } from '../src/db/tenant'

export { SEED }

const TEST_DATABASE = process.env.TEST_DATABASE ?? 'salis_auto_test'

function swapDatabase(url: string, database: string): string {
  const parsed = new URL(url)
  parsed.pathname = `/${database}`
  return parsed.toString()
}

export interface Harness {
  app: FastifyInstance
  handle: DbHandle
  env: Env
  token(role: RoleId, overrides?: Partial<TokenOverrides>): Promise<string>
  close(): Promise<void>
}

export interface TokenOverrides {
  sub: string
  orgId: string
  branchId: string | null
  name: string
  /** The `customers` row a portal token claims to be. Omitted for staff. A
   *  `customer` token without one is the fail-closed case: `app_customer()` is
   *  NULL and every `r_self` predicate matches nothing. */
  customerId: string | null
}

/** Drops and recreates the test database, applies the committed migrations and
 *  seeds it from the app's fixtures. */
/** The role name out of a connection string, for the one grant the harness needs. */
function adminRoleOf(url: string): string {
  try {
    return new URL(url).username || 'postgres'
  } catch {
    return 'postgres'
  }
}

export async function resetDatabase(): Promise<Env> {
  loadDotEnvFile()
  const source = loadEnv()
  const adminUrl = source.DATABASE_ADMIN_URL ?? source.DATABASE_URL

  const maintenance = postgres(swapDatabase(adminUrl, 'postgres'), { max: 1, onnotice: () => {} })
  try {
    // The admin role is not a superuser — deliberately, so RLS applies to it
    // too — which means it cannot terminate a backend belonging to the app
    // role without `pg_signal_backend`. Without the grant this raises
    // "permission denied to terminate process" roughly one run in six: rare
    // enough to look like a bad test, frequent enough to teach people to
    // re-run. Granted here rather than in a migration because it is a property
    // of the test harness, not of the schema.
    await maintenance
      .unsafe(`grant pg_signal_backend to ${adminRoleOf(adminUrl)}`)
      .catch(() => {
        // Already granted, or the role lacks permission to grant it. The
        // terminate below then fails the way it always did, visibly.
      })
    await maintenance
      .unsafe(
        `select pg_terminate_backend(pid) from pg_stat_activity where datname = '${TEST_DATABASE}' and pid <> pg_backend_pid()`,
      )
      .catch(() => {
        /* Best-effort, and no longer load-bearing: `with (force)` below drops
         * the database whether or not this succeeded. It used to throw
         * "permission denied to terminate process" — pg_signal_backend cannot
         * signal a backend belonging to a superuser — and because it threw
         * before the drop, the whole reset aborted and the file's tests were
         * reported as skipped. Roughly one run in three here. */
      })
    /* `with (force)` because the terminate above and the drop below are two
     * statements: a connection opening in the gap — the previous file's pool
     * still draining — makes the drop fail with "database is being accessed by
     * other users". The suite then reported that file's tests as *skipped*,
     * which reads as switched off rather than broken, and it moved around as
     * files were added. `force` terminates and drops in one statement, so
     * there is no gap to lose. PostgreSQL 13+; the terminate is kept because
     * it reports a permissions problem more clearly than force does. */
    await maintenance.unsafe(`drop database if exists ${TEST_DATABASE} with (force)`)
    /* UTF8 always, never the cluster's default. A cluster initialised under
     * the C/POSIX locale defaults to SQL_ASCII, where `varchar(n)` counts
     * bytes rather than characters — so a 130-letter Arabic seller name (260
     * bytes) overflowed `organizations.name varchar(200)` and zatca-qr.test.ts
     * failed on a correct test, on one machine and not another. Production
     * and CI (the postgres image) are UTF8; the suite now is too, whatever the
     * local initdb said. template0, because template1 may carry the
     * cluster's encoding and CREATE DATABASE refuses to change it. */
    await maintenance.unsafe(`create database ${TEST_DATABASE} with template template0 encoding 'UTF8'`)
    /* The session time zone, for the same reason as the encoding above. A
     * `timestamp with time zone` is stored as an instant, so what a calendar
     * date means depends on the zone the reader is in — and the cluster's
     * default is the machine's: UTC in the CI image, Asia/Riyadh on a
     * developer's laptop. The BI aggregates read a timestamp as a UTC calendar
     * date (D-016), and the suite is written against that, so on a Riyadh
     * machine a visit inserted as `'2019-03-01'::timestamptz` is the instant
     * 2019-02-28T21:00Z and the report names February where CI names March.
     * The suite was passing or failing on which clock the laptop was set to.
     * The test database is pinned to UTC so it reads the same everywhere.
     * `CREATE DATABASE` has no TIME ZONE option, so it is set afterwards;
     * ALTER DATABASE applies to every later connection to this database. */
    await maintenance.unsafe(`alter database ${TEST_DATABASE} set timezone to 'UTC'`)
  } finally {
    await maintenance.end({ timeout: 5 })
  }

  process.env.DATABASE_URL = swapDatabase(source.DATABASE_URL, TEST_DATABASE)
  process.env.DATABASE_ADMIN_URL = swapDatabase(adminUrl, TEST_DATABASE)
  const env = loadEnv()

  await runMigrations()

  const admin = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 1)
  try {
    await admin.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
      await seedAll(tx as Tx)
    })
  } finally {
    await admin.close()
  }
  return env
}

/** `overrides` lets a suite swap an integration for its mock (the ZATCA
 *  suites pass the Fatoora mock's config); every other suite passes nothing. */
export async function startHarness(overrides: Partial<Omit<AppDeps, 'db' | 'env'>> = {}): Promise<Harness> {
  const env = await resetDatabase()
  const handle = createDb(env.DATABASE_URL, 5)
  const app = await buildApp({ db: handle.db, env, ...overrides })
  await app.ready()

  const secret = new TextEncoder().encode(env.JWT_SECRET as string)
  /* The connection the account provisioning below writes through: the same
   * role the seed writes as, so the platform scope it sets is the scope the
   * seed's own inserts ran under. */
  const admin = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 1)

  return {
    app,
    handle,
    env,
    async token(role, overrides = {}) {
      const subject = overrides.sub ?? `01JUSER${role.toUpperCase().padEnd(18, 'X').slice(0, 18)}`
      await provisionUser(admin, subject, role, {
        orgId: overrides.orgId ?? SEED.orgId,
        branchId: overrides.branchId === undefined ? SEED.mainBranchId : overrides.branchId,
        name: overrides.name ?? `${role} tester`,
      })
      return new SignJWT({
        role,
        org_id: overrides.orgId ?? SEED.orgId,
        branch_id: overrides.branchId === undefined ? SEED.mainBranchId : overrides.branchId,
        name: overrides.name ?? `${role} tester`,
        ...(overrides.customerId ? { customer_id: overrides.customerId } : {}),
        /* Deliberately claims the widest scope. The server derives scope from
         * the role instead, so this claim must have no effect — which is what
         * `isolation.test.ts` checks. */
        scope: 'platform',
      })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(subject)
        .setIssuer(env.JWT_ISSUER)
        .setAudience(env.JWT_AUDIENCE)
        .setIssuedAt()
        .setExpirationTime('15m')
        .sign(secret)
    },
    async close() {
      await app.close()
      await handle.close()
      await admin.close()
    },
  }
}

/** Makes a token's subject an account.
 *
 *  ADR-009 Tier 2 (`drizzle/0142`) put foreign keys on the columns that name
 *  a person — `leave_requests.approver_id` → `users.id`, and the rest — so a
 *  row can no longer credit a decision to an account that does not exist. A
 *  signed token for a subject with no `users` row was harmless while those
 *  columns were free text; it is not harmless now, and the suites that
 *  approve a leave request were refused with a foreign-key violation until
 *  the subject had a row.
 *
 *  The harness mints tokens for subjects it invents, so it gives each one an
 *  account, exactly as production does: the login flow only ever signs a
 *  subject that exists. A subject that is already a user — the seeded
 *  technician, the customer a suite created — is left exactly as it is, so
 *  nothing here can overwrite a real account.
 *
 *  `customer_id` is left null on purpose. The link between an account and the
 *  customer it *is* is carried by the token's `customer_id` claim, which is
 *  what `app_customer()` reads; the row only has to exist for the columns
 *  that reference one.
 *
 *  Best-effort by design. A subject whose organization does not exist cannot
 *  have a row, and that is the suite's business, not the harness's — so the
 *  insert is allowed to fail, and the token is minted either way.
 */
async function provisionUser(
  admin: DbHandle,
  subject: string,
  role: RoleId,
  user: { orgId: string; branchId: string | null; name: string },
): Promise<void> {
  await admin.db
    .transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
      await tx.execute(sql`
        insert into users (id, org_id, branch_id, email, name, role)
        select ${subject}, ${user.orgId}, ${user.branchId}, ${`${subject.toLowerCase()}@harness.test`}, ${user.name}, ${role}
        where not exists (select 1 from users where id = ${subject})
        on conflict do nothing
      `)
    })
    .catch(() => {
      /* Best-effort — see the note above. */
    })
}

/** Ceilings in halalas, so a test can sit exactly on the boundary. */
export function ceilingHalalas(role: RoleId): number | null {
  const sar = ROLE_META[role].limitSar
  return sar === null ? null : sar * 100
}
