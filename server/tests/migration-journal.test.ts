/** The migration journal's timestamps, and the repair for databases recorded
 *  under the old ones (scripts/migration-journal.ts).
 *
 *  Drizzle applies an entry only when its `when` is above the newest recorded
 *  row's. Entries 0138–0155 (and a few older ones) were committed below an
 *  earlier entry's `when`, so:
 *   - a database that held 0137 skipped every one of them on upgrade;
 *   - a database built from empty recorded them under those low values, so
 *     re-stamping the journal alone would make it run them a second time.
 *  One scratch database is put through both, in that order, with the same two
 *  calls `runMigrations()` makes on an upgrade: reconcile, then drizzle's
 *  migrator. `applyMigrations`, which chooses how many transactions to use, is
 *  tested at the end on small folders of its own. */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadDotEnvFile, loadEnv } from '../src/env'
import { runMigrations } from '../scripts/migrate'
import {
  MIGRATIONS_FOLDER,
  applyMigrations,
  installUnfinished,
  journalMigrations,
  pendingMigrations,
  reconcileJournalTimestamps,
  recordedMigrations,
} from '../scripts/migration-journal'

const DB = 'salis_migration_journal_test'
const UPGRADE_FROM = 137
/** Where 0138 sat before the re-stamp: below 0137's `when`. */
const OLD_0138_WHEN = 1792845860435

let base = ''
let client: ReturnType<typeof postgres>
const journal = journalMigrations()

function swap(url: string, database: string): string {
  const parsed = new URL(url)
  parsed.pathname = `/${database}`
  return parsed.toString()
}

/** A copy of `drizzle/` with its journal entries passed through `edit`. */
function migrationsFolderWith(edit: (entries: { idx: number; when: number }[]) => { idx: number; when: number }[]) {
  const dir = mkdtempSync(join(tmpdir(), 'migration-journal-'))
  cpSync(MIGRATIONS_FOLDER, dir, { recursive: true })
  const path = join(dir, 'meta', '_journal.json')
  const parsed = JSON.parse(readFileSync(path, 'utf8')) as { entries: { idx: number; when: number }[] }
  parsed.entries = edit(parsed.entries)
  writeFileSync(path, JSON.stringify(parsed))
  return dir
}

const db = () => drizzle(client)
const rowCount = async () => (await recordedMigrations(client)).length
const tableExists = async (name: string) =>
  Boolean((await client<{ ok: boolean }[]>`select to_regclass(${`public.${name}`}) is not null as ok`)[0]?.ok)

beforeAll(async () => {
  loadDotEnvFile()
  const env = loadEnv()
  base = env.DATABASE_ADMIN_URL ?? env.DATABASE_URL
  const maintenance = postgres(swap(base, 'postgres'), { max: 1, onnotice: () => {} })
  await maintenance.unsafe(`drop database if exists ${DB} with (force)`)
  await maintenance.unsafe(`create database ${DB}`)
  await maintenance.end({ timeout: 5 })
  client = postgres(swap(base, DB), { max: 1, onnotice: () => {} })
}, 60_000)

afterAll(async () => {
  await client?.end({ timeout: 5 })
  const maintenance = postgres(swap(base, 'postgres'), { max: 1, onnotice: () => {} })
  await maintenance.unsafe(`drop database if exists ${DB} with (force)`)
  await maintenance.end({ timeout: 5 })
})

describe('the journal', () => {
  it('gives every entry a `when` above every entry before it', () => {
    journal.forEach((entry, i) => {
      if (i > 0) expect(entry.when, entry.tag).toBeGreaterThan(journal[i - 1]!.when)
    })
  })

  it('reads pending through recorded hashes, not their stale timestamps', () => {
    const recorded = journal.slice(0, 140).map((entry, i) => ({ hash: entry.hash, createdAt: i >= 138 ? 1 : entry.when }))
    expect(pendingMigrations(journal, recorded).map((e) => e.tag)).toEqual(journal.slice(140).map((e) => e.tag))
    expect(pendingMigrations(journal, [])).toHaveLength(journal.length)
  })
})

describe('a database upgraded from 0137, then one recorded under the old timestamps', () => {
  it('applies 0138 onwards to a database that holds 0137', async () => {
    await migrate(db(), { migrationsFolder: migrationsFolderWith((e) => e.filter((x) => x.idx <= UPGRADE_FROM)) })
    expect(await rowCount()).toBe(UPGRADE_FROM + 1)
    expect(await tableExists('payment_terms')).toBe(false)

    /* The defect, reproduced: with 0138 back at its old `when`, drizzle skips it. */
    await migrate(db(), {
      migrationsFolder: migrationsFolderWith((e) =>
        e.filter((x) => x.idx <= 138).map((x) => (x.idx === 138 ? { ...x, when: OLD_0138_WHEN } : x)),
      ),
    })
    expect(await rowCount()).toBe(UPGRADE_FROM + 1)

    /* The fix: the committed journal, as runMigrations() applies it. */
    expect(pendingMigrations(journal, await recordedMigrations(client))).toHaveLength(journal.length - UPGRADE_FROM - 1)
    expect(await reconcileJournalTimestamps(client, journal)).toBe(0)
    await migrate(db(), { migrationsFolder: MIGRATIONS_FOLDER })
    expect(await rowCount()).toBe(journal.length)
    expect(await tableExists('payment_terms')).toBe(true)
  }, 240_000)

  it('runs nothing twice on a database that recorded 0138 onwards under their old, low timestamps', async () => {
    const late = journal.slice(UPGRADE_FROM + 1).map((e) => e.hash)
    await client`
      update drizzle.__drizzle_migrations set created_at = created_at - 3000000000 where hash = any(${late})`
    /* Unreconciled, the newest row is 0137's and every later entry looks new. */
    const stale = await recordedMigrations(client)
    expect(Math.max(...stale.map((r) => r.createdAt))).toBe(journal[UPGRADE_FROM]!.when)
    expect(pendingMigrations(journal, stale)).toEqual([])

    expect(await reconcileJournalTimestamps(client, journal)).toBe(late.length)
    await migrate(db(), { migrationsFolder: MIGRATIONS_FOLDER })
    expect(await rowCount()).toBe(journal.length)
    const recorded = new Map((await recordedMigrations(client)).map((r) => [r.hash, r.createdAt]))
    for (const entry of journal) expect(recorded.get(entry.hash), entry.tag).toBe(entry.when)

    /* Idempotent: a second pass finds nothing to change. */
    expect(await reconcileJournalTimestamps(client, journal)).toBe(0)
  }, 240_000)
})

describe('applyMigrations', () => {
  const SMALL = 'salis_migration_apply_test'
  const ok = [
    'create table apply_a (id int primary key)',
    'create table apply_b (id int primary key)',
    'create table apply_c (id int primary key)',
  ]
  const BROKEN = 'create table apply_c (id int primary key);\n--> statement-breakpoint\nselect * from no_such_table'
  let small: ReturnType<typeof postgres>

  /** A migrations folder holding exactly these files, in order. */
  function folderOf(files: string[]): string {
    const dir = mkdtempSync(join(tmpdir(), 'migration-apply-'))
    mkdirSync(join(dir, 'meta'))
    const entries = files.map((body, idx) => {
      const tag = `000${idx}_step`
      writeFileSync(join(dir, `${tag}.sql`), body)
      return { idx, version: '7', when: 1000 + idx, tag, breakpoints: true }
    })
    writeFileSync(join(dir, 'meta', '_journal.json'), JSON.stringify({ version: '7', dialect: 'postgresql', entries }))
    return dir
  }

  const present = async () => {
    const rows = await small<{ name: string }[]>`
      select tablename as name from pg_tables where schemaname = 'public' order by 1`
    return rows.map((row) => row.name)
  }
  /** `xmin` is the transaction that wrote a row, so distinct values count the
   *  transactions the migrations were recorded in. */
  const transactions = async () => {
    const [row] = await small<{ n: number }[]>`
      select count(distinct xmin::text)::int as n from drizzle.__drizzle_migrations`
    return row!.n
  }

  beforeEach(async () => {
    const maintenance = postgres(swap(base, 'postgres'), { max: 1, onnotice: () => {} })
    await maintenance.unsafe(`drop database if exists ${SMALL} with (force)`)
    await maintenance.unsafe(`create database ${SMALL}`)
    await maintenance.end({ timeout: 5 })
    small = postgres(swap(base, SMALL), { max: 1, onnotice: () => {} })
  }, 60_000)

  afterEach(async () => {
    await small?.end({ timeout: 5 })
    const maintenance = postgres(swap(base, 'postgres'), { max: 1, onnotice: () => {} })
    await maintenance.unsafe(`drop database if exists ${SMALL} with (force)`)
    await maintenance.end({ timeout: 5 })
  })

  it('commits each migration on its own when the database is empty, so no install holds every lock at once', async () => {
    await applyMigrations(small, folderOf(ok))
    expect(await present()).toEqual(['apply_a', 'apply_b', 'apply_c'])
    expect(await recordedMigrations(small)).toHaveLength(3)
    expect(await transactions()).toBe(3)
  })

  it('keeps what finished when an install stops, undoes the one that failed, and carries on next time', async () => {
    const broken = 'create table apply_b (id int primary key);\n--> statement-breakpoint\nselect * from no_such_table'
    expect(await installUnfinished(small)).toBe(true)
    await expect(applyMigrations(small, folderOf([ok[0]!, broken, ok[2]!]))).rejects.toThrow()
    expect(await present()).toEqual(['apply_a'])
    expect(await recordedMigrations(small)).toHaveLength(1)
    expect(await installUnfinished(small)).toBe(true)

    await applyMigrations(small, folderOf(ok))
    expect(await present()).toEqual(['apply_a', 'apply_b', 'apply_c'])
    /* Two were left, and each still had its own transaction. */
    expect(await transactions()).toBe(3)
    expect(await installUnfinished(small)).toBe(false)
  })

  it('applies all of an upgrade or none of it', async () => {
    await applyMigrations(small, folderOf([ok[0]!]))
    await expect(applyMigrations(small, folderOf([ok[0]!, ok[1]!, BROKEN]))).rejects.toThrow()
    expect(await present()).toEqual(['apply_a'])
    expect(await recordedMigrations(small)).toHaveLength(1)

    await applyMigrations(small, folderOf(ok))
    expect(await present()).toEqual(['apply_a', 'apply_b', 'apply_c'])
    /* The first install's, and one for the two upgraded together. */
    expect(await transactions()).toBe(2)
  })

  it('makes a second run wait for the first, so nothing is applied or recorded twice', async () => {
    vi.stubEnv('DATABASE_ADMIN_URL', swap(base, SMALL))
    vi.stubEnv('DATABASE_URL', swap(loadEnv().DATABASE_URL, SMALL))
    try {
      await Promise.all([runMigrations(), runMigrations()])
    } finally {
      vi.unstubAllEnvs()
    }
    expect(await recordedMigrations(small)).toHaveLength(journal.length)
    expect(await transactions()).toBe(journal.length)
  }, 120_000)
})
