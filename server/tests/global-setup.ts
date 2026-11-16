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
import { loadDotEnvFile, loadEnv } from '../src/env'

/** The database this run created, and therefore owns. `null` when the name
 *  came from the environment and belongs to whoever set it. */
let ownedDatabase: string | null = null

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
}

/** Drops the database this run created, so a run leaves nothing behind.
 *  A database named by the environment is left alone — it is not ours. */
export async function teardown() {
  const name = ownedDatabase
  ownedDatabase = null
  if (!name) return

  loadDotEnvFile()
  const env = loadEnv()
  const url = env.DATABASE_ADMIN_URL ?? env.DATABASE_URL
  const maintenance = postgres(swapDatabase(url, 'postgres'), { max: 1, onnotice: () => {} })
  try {
    await maintenance.unsafe(`drop database if exists ${name} with (force)`)
  } catch {
    /* Best-effort: a database left behind costs a name, not a failure. The
     * run's own result was already decided by the time this runs. */
  } finally {
    await maintenance.end({ timeout: 5 })
  }
}
