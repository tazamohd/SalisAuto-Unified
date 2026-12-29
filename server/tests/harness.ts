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
import { ulid } from 'ulid'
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

/** The database this run uses.
 *
 *  `global-setup.ts` gives every run its own name, so two runs on one machine
 *  cannot drop each other's schema. This fallback is only reached when a
 *  suite is run without that setup — a single file, or a hand-rolled config —
 *  and it is the shared name, so two such runs still collide. Set
 *  `TEST_DATABASE` to a name of your own to avoid that. */
const TEST_DATABASE = process.env.TEST_DATABASE ?? 'salis_auto_test'

/** The migrated template `global-setup.ts` built for this run, or `undefined`
 *  when it did not run (a single file under a hand-rolled config). With it,
 *  each file copies the template instead of applying every migration itself;
 *  without it, each file migrates from scratch as it always did. */
const TEMPLATE_DATABASE = process.env.TEST_TEMPLATE_DATABASE

function swapDatabase(url: string, database: string): string {
  const parsed = new URL(url)
  parsed.pathname = `/${database}`
  return parsed.toString()
}

/** The subject `token(role)` signs when a suite does not name one.
 *
 *  Exported because it is also an id a fixture may have to create a `users`
 *  row for: a route that records *who decided* writes `principal.userId` into
 *  a column with a tenant-scoped reference to `users` (`leave_requests`'s
 *  approver, since 0142). In production that principal signed in and always
 *  has a row; in a suite it exists only in the JWT unless the fixture makes
 *  one. One definition here so the formula is not copied into the suites. */
export const principalId = (role: RoleId): string => `01JUSER${role.toUpperCase().padEnd(18, 'X').slice(0, 18)}`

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

/** The role name out of a connection string, for the one grant the harness needs. */
function adminRoleOf(url: string): string {
  try {
    return new URL(url).username || 'postgres'
  } catch {
    return 'postgres'
  }
}

/** Drops and recreates the test database, migrated (copied from this run's
 *  template when there is one, otherwise by applying the committed
 *  migrations), and seeds it from the app's fixtures. */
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
     * cluster's encoding and CREATE DATABASE refuses to change it.
     *
     * With this run's migrated template, the copy is already migrated and
     * inherits the template's UTF8 (global-setup.ts builds it from template0
     * the same way), so the migrations below are skipped. */
    await maintenance.unsafe(
      TEMPLATE_DATABASE
        ? `create database ${TEST_DATABASE} with template ${TEMPLATE_DATABASE}`
        : `create database ${TEST_DATABASE} with template template0 encoding 'UTF8'`,
    )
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
     * ALTER DATABASE applies to every later connection to this database.
     * A per-database setting is not copied from a template, so this runs on
     * either path. */
    await maintenance.unsafe(`alter database ${TEST_DATABASE} set timezone to 'UTC'`)
  } finally {
    await maintenance.end({ timeout: 5 })
  }

  process.env.DATABASE_URL = swapDatabase(source.DATABASE_URL, TEST_DATABASE)
  process.env.DATABASE_ADMIN_URL = swapDatabase(adminUrl, TEST_DATABASE)
  const env = loadEnv()

  if (!TEMPLATE_DATABASE) await runMigrations()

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

/** The ZATCA queue worker, started as in production but too late to act: a
 *  suite that drains the queue by hand must not find its row already taken.
 *  `zatca-drain-worker.test.ts` passes a real timing. */
const PARKED = { firstRunMs: 24 * 60 * 60 * 1000, everyMs: 24 * 60 * 60 * 1000 }

/** `overrides` lets a suite swap an integration for its mock (the ZATCA
 *  suites pass the Fatoora mock's config); every other suite passes nothing. */
export async function startHarness(overrides: Partial<Omit<AppDeps, 'db' | 'env'>> = {}): Promise<Harness> {
  const env = await resetDatabase()
  const handle = createDb(env.DATABASE_URL, 5)
  const app = await buildApp({ db: handle.db, env, zatcaDrainTiming: PARKED, ...overrides })
  await app.ready()

  const secret = new TextEncoder().encode(env.JWT_SECRET as string)

  return {
    app,
    handle,
    env,
    async token(role, overrides = {}) {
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
        .setSubject(overrides.sub ?? principalId(role))
        .setIssuer(env.JWT_ISSUER)
        .setAudience(env.JWT_AUDIENCE)
        .setIssuedAt()
        .setExpirationTime('15m')
        .sign(secret)
    },
    async close() {
      await app.close()
      await handle.close()
    },
  }
}

/** Ceilings in halalas, so a test can sit exactly on the boundary. */
export function ceilingHalalas(role: RoleId): number | null {
  const sar = ROLE_META[role].limitSar
  return sar === null ? null : sar * 100
}

/** The `users` row behind a principal a fixture mints a token for.
 *
 *  `harness.token()` signs a JWT for any subject — the auth plane does not
 *  require the subject to exist as a row, which is why fixtures used to invent
 *  a ULID for a technician's `user_id` and move on. The database does require
 *  it: `0142_ownership_reference_integrity` added `technicians_user_fk` as a
 *  composite, tenant-scoped reference, so a `technicians` row whose
 *  `(org_id, user_id)` names no `users` row is refused — correctly, because
 *  the `own` / `assigned` data scope keys off that column and a dangling value
 *  there narrows the wrong principal. Create the principal's row with this
 *  before the row that points at it.
 *
 *  The email is derived from the id, which is unique, so repeated calls cannot
 *  collide on `users_org_email_idx` and no fixture email can end up in two
 *  organizations. `on conflict do nothing` keeps it safe to call for a
 *  principal a suite has already created. */
export async function insertUser(
  tx: Tx,
  user: { id: string; orgId?: string; branchId?: string; role?: RoleId; name?: string },
): Promise<string> {
  await tx.execute(sql`
    insert into users (id, org_id, branch_id, email, name, role)
    values (
      ${user.id},
      ${user.orgId ?? SEED.orgId},
      ${user.branchId ?? SEED.mainBranchId},
      ${`${user.id.toLowerCase()}@fixture.test`},
      ${user.name ?? 'Fixture Principal'},
      ${user.role ?? 'technician'}
    )
    on conflict (id) do nothing
  `)
  return user.id
}

/** Sets org decisions for the seeded organization straight after a reset, as
 *  the database owner, so a suite can describe the garage it tests.
 *
 *  Used by suites whose subject is *not* a workshop stage gate but which walk a
 *  job card across a gated edge — QC independence, the audit trail, the reports.
 *  Each switches off only the gate it does not set up (D-214..D-218, on when
 *  unset), and the gates themselves are proven in `stage-gates.test.ts`. */
export async function presetOrgDecisions(env: Env, values: Readonly<Record<string, unknown>>): Promise<void> {
  const admin = postgres(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, { max: 1, onnotice: () => {} })
  try {
    for (const [key, value] of Object.entries(values)) {
      await admin`
        insert into org_decisions (id, org_id, key, value)
        values (${ulid()}, ${SEED.orgId}, ${key}, ${admin.json(value as never)})
        on conflict (org_id, key) do update set value = excluded.value
      `
    }
  } finally {
    await admin.end({ timeout: 5 })
  }
}
