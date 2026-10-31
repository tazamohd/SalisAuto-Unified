/** `drizzle/0047` migrates the existing invoice chain forward without
 *  rewriting it.
 *
 *  A scratch database is built to 0046 — the schema production runs today —
 *  and given a real v1 chain (three issued invoices, each hash_self the v1
 *  recipe over its parent) plus a draft. Then 0047 is applied on top, exactly
 *  as a deploy would, and the chain must: keep every hash byte-for-byte, gain
 *  ICVs 1..3 in chain order and `hash_scheme = 'v1'`, leave the draft alone,
 *  not bump any row's version, and verify end to end with `verifyChain`. */
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { loadDotEnvFile, loadEnv } from '../src/env'
import { v1Hash, verifyChain } from '../src/zatca/chain'
import type { Tx } from '../src/db/tenant'

/** The scratch database this file builds and migrates.
 *
 *  Named from `TEST_DATABASE`, the same variable `tests/harness.ts` honours,
 *  so two suite runs against one PostgreSQL instance do not collide on it.
 *  A fixed name did collide: this file creates its own database rather than
 *  using the harness's, because it needs the schema at 0046 before 0047 is
 *  applied — so it never went through the harness's per-run database, and it
 *  kept a hardcoded name. The second concurrent run reached
 *  `create database salis_zatca_migration_test` while the first still held
 *  it and failed with `duplicate key value violates unique constraint
 *  "pg_database_datname_index"` — a whole file of five tests, skipped.
 *
 *  The suffix keeps it distinct from the harness's own database, which the
 *  harness drops and rebuilds per file; the two must not be the same name.
 *  The base is folded to a bare identifier and clipped to PostgreSQL's
 *  63-byte limit, the same way `scratchDatabaseName` folds the drill's
 *  scratch name.
 */
function scratchDatabaseName(testDatabase: string): string {
  const suffix = '_zatca_migration'
  const base = testDatabase.toLowerCase().replace(/[^a-z0-9_]/g, '_')
  return `${base.slice(0, 63 - suffix.length)}${suffix}`
}

const DB = scratchDatabaseName(process.env.TEST_DATABASE ?? 'salis_auto_test')
const ORG = '01JMIGRATIONORG00000000001'
const here = fileURLToPath(new URL('.', import.meta.url))
const migrations = resolve(here, '..', 'drizzle')

let adminUrl = ''
let client: ReturnType<typeof postgres>

function swap(url: string, database: string): string {
  const parsed = new URL(url)
  parsed.pathname = `/${database}`
  return parsed.toString()
}

/** A copy of `drizzle/` whose journal stops at `lastIdx`. */
function migrationsUpTo(lastIdx: number): string {
  const dir = mkdtempSync(join(tmpdir(), 'zatca-mig-'))
  cpSync(migrations, dir, { recursive: true })
  const journalPath = join(dir, 'meta', '_journal.json')
  const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: { idx: number }[] }
  journal.entries = journal.entries.filter((e) => e.idx <= lastIdx)
  writeFileSync(journalPath, JSON.stringify(journal))
  return dir
}

const legacy = [
  { id: '01JMIGRATIONINV00000000001', code: 'INV-2026-0001', customer: 'First Customer', total: 11_500, tax: 1_500, at: '2026-01-05T09:00:00Z' },
  { id: '01JMIGRATIONINV00000000003', code: 'INV-2026-0002', customer: 'عميل ثانٍ', total: 23_000, tax: 3_000, at: '2026-01-06T09:00:00Z' },
  /* Chained third, but stamped a second BEFORE the second invoice: the clock
   * of the instance that issued it ran behind. Chain order is the linkage,
   * so it must still get ICV 3. */
  { id: '01JMIGRATIONINV00000000002', code: 'INV-2026-0003', customer: 'Third Customer', total: 3_450, tax: 450, at: '2026-01-06T08:59:59Z' },
]
const hashes: string[] = []

beforeAll(async () => {
  loadDotEnvFile()
  const env = loadEnv()
  const base = env.DATABASE_ADMIN_URL ?? env.DATABASE_URL
  const maintenance = postgres(swap(base, 'postgres'), { max: 1, onnotice: () => {} })
  await maintenance.unsafe(`drop database if exists ${DB} with (force)`)
  await maintenance.unsafe(`create database ${DB}`)
  await maintenance.end({ timeout: 5 })

  adminUrl = swap(base, DB)
  client = postgres(adminUrl, { max: 1, onnotice: () => {} })
  const db = drizzle(client)
  await migrate(db, { migrationsFolder: migrationsUpTo(46) })

  await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    await tx.execute(sql`insert into organizations (id, name, slug) values (${ORG}, 'Migration Garage', 'migration')`)
    let previous: string | null = null
    for (const inv of legacy) {
      const hash: string = v1Hash(
        { id: inv.id, code: inv.code, customerName: inv.customer, totalHalalas: inv.total, taxHalalas: inv.tax },
        previous,
      )
      hashes.push(hash)
      await tx.execute(sql`
        insert into invoices (id, org_id, code, customer_name, due_date, status, subtotal_halalas, tax_halalas, total_halalas, hash_prev, hash_self, issued_at)
        values (${inv.id}, ${ORG}, ${inv.code}, ${inv.customer}, '2026-12-31', 'unpaid', ${inv.total - inv.tax}, ${inv.tax}, ${inv.total}, ${previous}, ${hash}, ${inv.at})`)
      previous = hash
    }
    await tx.execute(sql`
      insert into invoices (id, org_id, code, customer_name, due_date, status, subtotal_halalas, tax_halalas, total_halalas)
      values ('01JMIGRATIONDRAFT000000001', ${ORG}, 'INV-2026-0004', 'Draft Customer', '2026-12-31', 'draft', 1000, 150, 1150)`)
    await tx.execute(sql`select document_sequences_resync()`)
  })

  /* The deploy: every migration, so 0047 applies on top of the data. */
  await migrate(db, { migrationsFolder: migrations })
}, 120_000)

afterAll(async () => {
  await client?.end({ timeout: 5 })
})

async function platform<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const db = drizzle(client)
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    return fn(tx as unknown as Tx)
  })
}

describe('0047 migrates the v1 chain forward', () => {
  it('assigns ICVs in chain (linkage) order — not clock order — and marks the recipe, keeping every hash and version', async () => {
    const rows = (await platform((tx) =>
      tx.execute(sql`select id, code, icv, hash_scheme, hash_prev, hash_self, version from invoices where org_id = ${ORG} order by code`),
    )) as unknown as { id: string; code: string; icv: string | null; hash_scheme: string | null; hash_prev: string | null; hash_self: string | null; version: number }[]
    expect(rows.map((r) => [r.code, r.icv === null ? null : Number(r.icv), r.hash_scheme])).toEqual([
      ['INV-2026-0001', 1, 'v1'],
      ['INV-2026-0002', 2, 'v1'],
      ['INV-2026-0003', 3, 'v1'],
      ['INV-2026-0004', null, null],
    ])
    expect(rows.slice(0, 3).map((r) => r.hash_self)).toEqual(hashes)
    expect(rows.every((r) => r.version === 1)).toBe(true)
  })

  it('the head hands out an ICV above every assigned one', async () => {
    const [head] = (await platform((tx) =>
      tx.execute(sql`select last_value from document_sequences where org_id = ${ORG} and doc_type = 'INV-CHAIN'`),
    )) as unknown as { last_value: string }[]
    expect(Number(head!.last_value)).toBe(3)
  })

  it('a chained row can no longer be re-pointed or re-hashed', async () => {
    await expect(
      platform((tx) => tx.execute(sql`update invoices set hash_self = ${'0'.repeat(64)} where code = 'INV-2026-0002' and org_id = ${ORG}`)),
    ).rejects.toThrow()
  })

  it('the migrated chain verifies, and its head counts three', async () => {
    const report = await platform((tx) => verifyChain(tx, ORG))
    expect(report.problems).toEqual([])
    expect(report).toMatchObject({ ok: true, length: 3, head: hashes[2], firstSignedIcv: null })
  })

  it('the new constraints hold the migrated rows to their recipe', async () => {
    await expect(
      platform((tx) => tx.execute(sql`update invoices set hash_scheme = null where code = 'INV-2026-0001' and org_id = ${ORG}`)),
    ).rejects.toThrow()
    await expect(
      platform((tx) => tx.execute(sql`update invoices set icv = 2 where code = 'INV-2026-0001' and org_id = ${ORG}`)),
    ).rejects.toThrow()
  })
})

/** The scratch database's name is a contract, not an implementation detail.
 *
 *  Two suite runs against one PostgreSQL instance must not land on the same
 *  database, or the second one fails to create it and loses the whole file.
 *  The name therefore comes from `TEST_DATABASE`, which the harness already
 *  uses to keep concurrent runs apart. */
describe('the scratch database name', () => {
  it('differs between two test databases, so concurrent runs do not collide', () => {
    expect(scratchDatabaseName('salis_auto_test')).not.toBe(scratchDatabaseName('salis_after1'))
  })

  it('is not the harness database, which the harness drops and rebuilds per file', () => {
    expect(scratchDatabaseName('salis_auto_test')).not.toBe('salis_auto_test')
  })

  it('is a bare identifier within PostgreSQL\'s 63-byte limit', () => {
    const name = scratchDatabaseName('salis_auto_test')
    expect(name).toMatch(/^[a-z0-9_]+$/)
    expect(name.length).toBeLessThanOrEqual(63)
    // A long TEST_DATABASE is clipped, not rejected: the suite must still run.
    expect(scratchDatabaseName('x'.repeat(200)).length).toBeLessThanOrEqual(63)
  })

  it('folds characters PostgreSQL would reject in an unquoted identifier', () => {
    expect(scratchDatabaseName('My Test-DB!')).toBe('my_test_db__zatca_migration')
  })
})
