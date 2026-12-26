/** The migration journal as drizzle's migrator reads it, and the repair that
 *  keeps its timestamps honest.
 *
 *  Drizzle decides what is pending by timestamp alone: it reads the newest
 *  `created_at` in `drizzle.__drizzle_migrations` and applies every journal
 *  entry whose `when` is greater (drizzle-orm `pg-core/dialect.js`). It never
 *  compares hashes. So an entry whose `when` is not above every earlier entry's
 *  is silently skipped on any database that already holds the earlier one.
 *
 *  Entries 0138–0155 were committed with `when` values below 0137's. A
 *  database built from empty applied them all (they were above nothing yet);
 *  a database that already held 0137 skipped every one. The journal now gives
 *  them strictly increasing values above 0137's, and `check-migrations` refuses
 *  any entry that is not above all before it.
 *
 *  Re-stamping alone would break the other kind of database: one built from
 *  empty recorded 0138–0155 under their old, low values, so the newest row it
 *  holds is 0137's and every re-stamped entry would look pending and run
 *  twice. `reconcileJournalTimestamps` closes that before the migrator runs:
 *  each recorded row whose hash is a journal entry's (drizzle stores the
 *  SHA-256 of the file) takes that entry's `when`. Rows already right are left
 *  alone, so on a correct database it changes nothing. A row whose file was
 *  edited after it ran matches no entry and keeps its value; that is the same
 *  as before, and is not something a timestamp repair can settle.
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { PgDialect } from 'drizzle-orm/pg-core'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import type { Sql } from 'postgres'

export const MIGRATIONS_FOLDER = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'drizzle')

export interface JournalMigration {
  tag: string
  when: number
  /** SHA-256 of the SQL file, exactly as drizzle's `readMigrationFiles` computes it. */
  hash: string
}

export function journalMigrations(folder: string = MIGRATIONS_FOLDER): JournalMigration[] {
  const journal = JSON.parse(readFileSync(resolve(folder, 'meta', '_journal.json'), 'utf8')) as {
    entries: { tag: string; when: number }[]
  }
  return journal.entries.map((entry) => ({
    tag: entry.tag,
    when: entry.when,
    hash: createHash('sha256')
      .update(readFileSync(resolve(folder, `${entry.tag}.sql`)).toString())
      .digest('hex'),
  }))
}

/** Hash → `when`, leaving out any hash two entries share: which `when` such a
 *  row belongs to cannot be told, so it is not touched. */
function whenByHash(journal: readonly JournalMigration[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const entry of journal) counts.set(entry.hash, (counts.get(entry.hash) ?? 0) + 1)
  return new Map(journal.filter((entry) => counts.get(entry.hash) === 1).map((entry) => [entry.hash, entry.when]))
}

/** The journal entries drizzle will apply to a database holding `recorded`,
 *  once its rows have been reconciled: those whose `when` is above the newest
 *  recorded row's (read through the journal where its hash is known). */
export function pendingMigrations(
  journal: readonly JournalMigration[],
  recorded: readonly { hash: string; createdAt: number }[],
): JournalMigration[] {
  const known = whenByHash(journal)
  const newest = recorded.reduce((max, row) => Math.max(max, known.get(row.hash) ?? row.createdAt), -1)
  return journal.filter((entry) => entry.when > newest)
}

async function journalTablePresent(sql: Sql): Promise<boolean> {
  const [row] = await sql<{ ok: boolean }[]>`select to_regclass('drizzle.__drizzle_migrations') is not null as ok`
  return Boolean(row?.ok)
}

export async function recordedMigrations(sql: Sql): Promise<{ hash: string; createdAt: number }[]> {
  if (!(await journalTablePresent(sql))) return []
  const rows = await sql<{ hash: string; created_at: string }[]>`
    select hash, created_at::text as created_at from drizzle.__drizzle_migrations`
  return rows.map((row) => ({ hash: row.hash, createdAt: Number(row.created_at) }))
}

/** Gives every recorded row whose hash is a journal entry's that entry's
 *  `when`. Returns how many rows changed. One statement, so it is all or
 *  nothing; a database without the journal table is left alone. */
export async function reconcileJournalTimestamps(
  sql: Sql,
  journal: readonly JournalMigration[] = journalMigrations(),
): Promise<number> {
  if (!(await journalTablePresent(sql))) return 0
  const pairs = [...whenByHash(journal)].map(([hash, when]) => ({ hash, when }))
  const changed = await sql`
    update drizzle.__drizzle_migrations as m
       set created_at = j."when"
      from jsonb_to_recordset(${JSON.stringify(pairs)}::jsonb) as j(hash text, "when" bigint)
     where m.hash = j.hash
       and m.created_at is distinct from j."when"`
  return changed.count
}

/** True while a first install is under way: nothing is recorded yet, or an
 *  earlier run began one and did not finish. A database that was upgraded, or
 *  installed before this marker existed, never has it. */
export async function installUnfinished(sql: Sql): Promise<boolean> {
  const [row] = await sql<{ ok: boolean }[]>`
    select to_regclass('drizzle.__install_in_progress') is not null as ok`
  return Boolean(row?.ok) || (await recordedMigrations(sql)).length === 0
}

/** Applies every pending migration: one transaction each while installing into
 *  an empty database, one transaction for all of them on any other.
 *
 *  A transaction holds every lock it takes until it commits, and creating the
 *  whole schema in one takes a lock for each table, index and constraint. The
 *  server's lock table is shared by every connection and sized by
 *  `max_locks_per_transaction` x `max_connections` (6,400 on a default install,
 *  plus a little slack). At 213 migrations a single-transaction install took
 *  about 6,700 of those, so two installs at once, or a schema that grew a
 *  little more, ended in "out of shared memory".
 *
 *  An upgrade keeps drizzle's single transaction on purpose. When a deploy's
 *  migration fails, the previous release goes on serving the schema it knows
 *  (deploy/stack/deploy.sh); stopping halfway through the pending list would
 *  leave it on a schema no release was built for. An empty database has no
 *  release to protect: if an install stops, what committed is recorded, and
 *  the next run carries on from there, still one migration at a time. The
 *  marker table is what tells that half-built database from an upgrade. */
export async function applyMigrations(sql: Sql, migrationsFolder: string = MIGRATIONS_FOLDER): Promise<void> {
  const db = drizzle(sql)
  if (!(await installUnfinished(sql))) {
    await migrate(db, { migrationsFolder })
    return
  }
  await sql`create schema if not exists drizzle`
  await sql`create table if not exists drizzle.__install_in_progress ()`
  const dialect = new PgDialect()
  for (const migration of readMigrationFiles({ migrationsFolder })) {
    await dialect.migrate([migration], db._.session, { migrationsFolder })
  }
  await sql`drop table drizzle.__install_in_progress`
}
