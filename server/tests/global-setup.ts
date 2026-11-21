/** Refuses to start a run that cannot prove anything.
 *
 *  Every suite here needs a real PostgreSQL. When there isn't one, each file's
 *  `beforeAll` throws and vitest reports the tests it never reached as
 *  *skipped* — so a run with the database stopped printed **29 passed, 196
 *  skipped**. That happened once during W1 and read, at a glance, like a pass
 *  with some suites turned off. It was a suite that proved almost nothing.
 *
 *  The exit code was right and the summary was misleading, which is the worst
 *  combination: CI would have caught it, a person watching the terminal would
 *  not. One connection check up front turns 196 skips into a single sentence
 *  naming the cause.
 *
 *  This is deliberately not a `beforeAll` in a helper — it has to run before
 *  the first suite is collected, or the skips have already happened. */
import postgres from 'postgres'
import { runMigrations } from '../scripts/migrate'
import { loadDotEnvFile, loadEnv } from '../src/env'

/** The database this run created, and therefore owns. `null` when the name
 *  came from the environment and belongs to whoever set it. */
let ownedDatabase: string | null = null

/** The migrated template this run built (see `buildTemplate`). Always this
 *  run's own, whoever named the test database, so always dropped at the end. */
let ownedTemplate: string | null = null

/** PostgreSQL truncates identifiers past 63 bytes, so a longer name would
 *  silently refer to some other database. */
const MAX_IDENTIFIER = 63

function swapDatabase(url: string, database: string): string {
  const parsed = new URL(url)
  parsed.pathname = `/${database}`
  return parsed.toString()
}

/** A database name no other run can be holding.
 *
 *  The main process's pid plus a random suffix: the pid separates two runs
 *  happening at once, the suffix separates two runs that happen to reuse a pid
 *  after the first has exited. Postgres identifiers are letters, digits and
 *  underscores, capped at 63 bytes — this is well inside that. */
function runDatabaseName(): string {
  return `salis_auto_test_${process.pid.toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

export async function setup() {
  loadDotEnvFile()
  const env = loadEnv()
  const url = env.DATABASE_ADMIN_URL ?? env.DATABASE_URL
  const sql = postgres(url, { max: 1, connect_timeout: 5, onnotice: () => {} })
  try {
    await sql`select 1`
  } catch (cause) {
    const reason = cause instanceof Error ? cause.message : String(cause)
    throw new Error(
      `The server suite needs PostgreSQL and could not reach it: ${reason}\n` +
        `  tried: ${url.replace(/:[^:@/]*@/, ':***@')}\n` +
        `  start it with: pg_ctlcluster 16 main start\n` +
        `Refusing to run — without a database these suites report skips, not failures, ` +
        `and a mostly-skipped run looks far too much like a passing one.`
    )
  } finally {
    await sql.end({ timeout: 5 })
  }

  /* One database per run, so two runs on one machine cannot destroy each
   *  other. The harness drops, recreates, migrates and seeds the database for
   *  every test file, so two runs sharing a name interleave: one drops the
   *  database out from under the other's migration, and the symptoms read
   *  like a broken product rather than a collision — `write CONNECTION_CLOSED`,
   *  `database "salis_auto_test" does not exist`, `duplicate key value
   *  violates unique constraint "pg_database_datname_index"` — with the
   *  suites after the collision reported as *skipped*, which looks like a
   *  passing run with parts switched off.
   *
   *  Set before the workers are forked, so every worker in this run inherits
   *  the name and the files of one run still share a database. An explicit
   *  TEST_DATABASE still wins: that name belongs to whoever set it, and this
   *  run will not drop it. */
  if (!process.env.TEST_DATABASE) {
    const name = runDatabaseName()
    process.env.TEST_DATABASE = name
    ownedDatabase = name
  }

  await buildTemplate(url, process.env.TEST_DATABASE)
}

/** Applies the committed migrations once, into a template every test file
 *  then copies.
 *
 *  `resetDatabase()` used to drop the database, create it and apply every
 *  migration for each of the ~280 files that use the harness: 162 migrations,
 *  serially, before every file. The tests themselves add up to five to seven
 *  minutes of a 30-to-47-minute CI job; nearly all the rest was that rebuild,
 *  repeated, and it scaled with the runner's speed. `CREATE DATABASE …
 *  TEMPLATE` copies the migrated database at the file level instead, in a
 *  fraction of the time.
 *
 *  What a file gets is unchanged: a fresh database built from the committed
 *  migrations, by this same run, then seeded. Only the migrations are shared —
 *  the seed still runs per file, against the copy, so anything it derives from
 *  the clock is as fresh as it was. Everything the migrations and
 *  `runMigrations()` create lives inside the database (tables, policies,
 *  triggers, grants, default privileges) and is copied with it; the one thing
 *  outside it, the application role, is cluster-wide and is created here.
 *  Database-level settings are not copied, which is why `resetDatabase()`
 *  still pins the copy's time zone itself.
 *
 *  The template is built here, before any worker starts, so it is never being
 *  written while a file copies it: PostgreSQL refuses to copy a database that
 *  has open connections, and this one has none once this returns. Its name is
 *  handed to the workers the same way the test database's is. */
async function buildTemplate(adminUrl: string, testDatabase: string): Promise<void> {
  const template = `${testDatabase}_tpl`
  if (Buffer.byteLength(template) > MAX_IDENTIFIER) {
    /* No template, so the harness falls back to migrating each file. Slower,
     * never wrong. */
    return
  }

  const maintenance = postgres(swapDatabase(adminUrl, 'postgres'), { max: 1, onnotice: () => {} })
  try {
    await maintenance.unsafe(`drop database if exists ${template} with (force)`)
    /* UTF8 from template0 for the reasons `resetDatabase()` gives; a copy
     * inherits its template's encoding, so the files' databases are UTF8 too. */
    await maintenance.unsafe(`create database ${template} with template template0 encoding 'UTF8'`)
    await maintenance.unsafe(`alter database ${template} set timezone to 'UTC'`)
  } finally {
    await maintenance.end({ timeout: 5 })
  }
  ownedTemplate = template

  /* `runMigrations()` reads its target from the environment, so point the
   * environment at the template for the duration and put it back after: the
   * workers inherit this process's environment, and the harness derives each
   * file's URLs from the originals. */
  const saved = { DATABASE_URL: process.env.DATABASE_URL, DATABASE_ADMIN_URL: process.env.DATABASE_ADMIN_URL }
  const env = loadEnv()
  process.env.DATABASE_URL = swapDatabase(env.DATABASE_URL, template)
  process.env.DATABASE_ADMIN_URL = swapDatabase(adminUrl, template)
  try {
    await runMigrations()
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }

  process.env.TEST_TEMPLATE_DATABASE = template
}

/** Drops the databases this run created, so a run leaves nothing behind.
 *  A test database named by the environment is left alone — it is not ours.
 *  The template always is. */
export async function teardown() {
  const names = [ownedDatabase, ownedTemplate].filter((name): name is string => name !== null)
  ownedDatabase = null
  ownedTemplate = null
  if (names.length === 0) return

  loadDotEnvFile()
  const env = loadEnv()
  const url = env.DATABASE_ADMIN_URL ?? env.DATABASE_URL
  const maintenance = postgres(swapDatabase(url, 'postgres'), { max: 1, onnotice: () => {} })
  try {
    for (const name of names) {
      await maintenance.unsafe(`drop database if exists ${name} with (force)`).catch(() => {
        /* Best-effort: a database left behind costs a name, not a failure.
         * The run's own result was already decided by the time this runs. */
      })
    }
  } finally {
    await maintenance.end({ timeout: 5 })
  }
}
