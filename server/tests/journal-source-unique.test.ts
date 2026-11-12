/** DEF-009: one ledger posting per business event, refused by PostgreSQL.
 *
 *  Replay protection used to be application-only — the document's row lock,
 *  its status guard and `alreadyPosted`. These tests go around all three: they
 *  write the second entry directly, or call `postJournalEntry` (which has no
 *  replay check of its own) twice for one source, and require the database to
 *  refuse it with 23505 on `journal_entries_source_uniq`.
 *
 *  The migration's data check is exercised too: with the index dropped inside
 *  a rolled-back transaction and a duplicate planted, the report block of
 *  drizzle/0048 must raise and name the event rather than let CREATE INDEX fail
 *  with a bare 23505. */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { postJournalEntry } from '../src/accounting/posting'
import { createDb, type DbHandle } from '../src/db/client'
import { systemPrincipal, withTenant, type Tx } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'

/* The demo chart's codes the default-account roles resolve to (finance
 * F1-03 removed the `ACCOUNT` constant; postings name roles now). */
const ACCOUNT = {
  cash: '1000',
  accountsReceivable: '1100',
  inventory: '1200',
  accountsPayable: '2000',
  vatPayable: '2100',
  revenue: '4000',
  operatingExpenses: '6000',
} as const

let harness: Harness
let admin: DbHandle

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 1)
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

function pgError(error: unknown): { code?: string; constraint_name?: string; message?: string } {
  let current: unknown = error
  for (let depth = 0; current && depth < 6; depth += 1) {
    const candidate = current as { code?: string; cause?: unknown }
    if (typeof candidate.code === 'string' && /^[0-9A-Z]{5}$/.test(candidate.code)) return candidate
    current = candidate.cause
  }
  return {}
}

/** Runs `fn` on the platform plane and reports the unique index that refused
 *  it, or `null` when it committed. */
async function refusedBy(fn: (tx: Tx) => Promise<unknown>): Promise<string | null> {
  try {
    await withAuthPlane(harness.handle.db, async (tx) => {
      await fn(tx)
    })
    return null
  } catch (error) {
    const e = pgError(error)
    if (e.code !== '23505') throw error
    return e.constraint_name ?? 'unknown'
  }
}

let n = 0
const id = () => `01TESTJSU${String(++n).padStart(17, '0')}`

function insertEntry(
  tx: Tx,
  entry: { org?: string; source: string | null; sourceId: string | null; deleted?: boolean },
) {
  const entryId = id()
  return tx.execute(sql`
    insert into journal_entries (id, org_id, code, entry_date, debit_halalas, credit_halalas,
                                 status, source, source_id, deleted_at)
    values (${entryId}, ${entry.org ?? SEED.orgId}, ${'JE-JSU-' + entryId.slice(-10)}, '2026-07-01',
            0, 0, 'posted', ${entry.source}, ${entry.sourceId},
            ${entry.deleted ? sql`now()` : sql`null`})`)
}

describe('journal_entries: one posting per (org, source, source_id)', () => {
  it('is a unique partial index with the alreadyPosted predicate', async () => {
    const [index] = await withAuthPlane(harness.handle.db, async (tx) =>
      (await tx.execute(sql`
        select indexdef from pg_indexes
         where schemaname = 'public' and indexname = 'journal_entries_source_uniq'`)) as unknown as {
        indexdef: string
      }[],
    )
    expect(index?.indexdef).toMatch(/CREATE UNIQUE INDEX journal_entries_source_uniq/)
    expect(index?.indexdef).toMatch(/\(org_id, source, source_id\)/)
    expect(index?.indexdef).toMatch(/source IS NOT NULL/)
    expect(index?.indexdef).toMatch(/deleted_at IS NULL/)
  })

  it('refuses a second entry for the same business event', async () => {
    const sourceId = id()
    expect(await refusedBy((tx) => insertEntry(tx, { source: 'invoice', sourceId }))).toBeNull()
    expect(await refusedBy((tx) => insertEntry(tx, { source: 'invoice', sourceId }))).toBe(
      'journal_entries_source_uniq',
    )
  })

  it('refuses a duplicate posting through postJournalEntry, which has no replay check of its own', async () => {
    const principal = systemPrincipal(SEED.orgId, SEED.systemUserId)
    const sourceId = id()
    const posting = {
      journal: 'CSH1',
      entryDate: '2026-07-01',
      ref: 'DEF-009',
      narration: 'duplicate posting probe',
      source: 'payment',
      sourceId,
      lines: [
        { accountCode: ACCOUNT.cash, debitHalalas: 100 },
        { accountCode: ACCOUNT.accountsReceivable, creditHalalas: 100 },
      ],
    }
    await withTenant(harness.handle.db, principal, (tx) => postJournalEntry(tx, principal, posting))

    let refused: { code?: string; constraint_name?: string } = {}
    try {
      await withTenant(harness.handle.db, principal, (tx) => postJournalEntry(tx, principal, posting))
    } catch (error) {
      refused = pgError(error)
    }
    expect(refused).toMatchObject({ code: '23505', constraint_name: 'journal_entries_source_uniq' })

    /* The refused transaction rolled back whole: one entry, one pair of lines. */
    const [count] = await withAuthPlane(harness.handle.db, async (tx) =>
      (await tx.execute(sql`
        select (select count(*)::int from journal_entries where source = 'payment' and source_id = ${sourceId}) as entries,
               (select count(*)::int from journal_lines l join journal_entries e on e.id = l.journal_entry_id
                 where e.source = 'payment' and e.source_id = ${sourceId}) as lines`)) as unknown as {
        entries: number
        lines: number
      }[],
    )
    expect(count).toEqual({ entries: 1, lines: 2 })
  })

  it('leaves manual entries (no source), soft-deleted entries and other tenants alone', async () => {
    const sourceId = id()
    expect(
      await refusedBy(async (tx) => {
        await insertEntry(tx, { source: null, sourceId: null })
        await insertEntry(tx, { source: null, sourceId: null })
        /* A reversed-out (soft-deleted) posting does not block the re-post. */
        await insertEntry(tx, { source: 'goods_receipt', sourceId, deleted: true })
        await insertEntry(tx, { source: 'goods_receipt', sourceId })
        /* The same event id in another tenant's books is that tenant's row. */
        await insertEntry(tx, { org: SEED.otherOrgId, source: 'goods_receipt', sourceId })
      }),
    ).toBeNull()
  })
})

describe('drizzle/0048 verifies existing data before building the index', () => {
  const migration = readFileSync(
    fileURLToPath(new URL('../drizzle/0048_journal_source_unique.sql', import.meta.url)),
    'utf8',
  )
  const [report] = migration.split('--> statement-breakpoint')

  it('raises and names the event when a duplicate posting already exists', async () => {
    const sourceId = id()
    let message = ''
    try {
      /* DDL is transactional: the dropped index and the planted duplicate are
       * rolled back by the throw, whatever it is. */
      await admin.db.transaction(async (tx) => {
        await tx.execute(sql`drop index journal_entries_source_uniq`)
        await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
        await insertEntry(tx as unknown as Tx, { source: 'payroll_run', sourceId })
        await insertEntry(tx as unknown as Tx, { source: 'payroll_run', sourceId })
        await tx.execute(sql`select set_config('app.scope', '', true)`)
        await tx.execute(sql.raw(report ?? ''))
      })
    } catch (error) {
      message = pgError(error).message ?? String(error)
    }
    expect(message).toContain('0048: 1 business event(s) are posted to the ledger more than once')
    expect(message).toContain(`${SEED.orgId}/payroll_run/${sourceId} x2`)
  })

  it('passes on the seeded ledger', async () => {
    await admin.db.transaction(async (tx) => {
      await tx.execute(sql.raw(report ?? ''))
    })
  })
})
