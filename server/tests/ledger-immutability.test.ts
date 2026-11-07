/** OC-01 — a posted journal entry is append-only, enforced by PostgreSQL
 *  (drizzle/0106).
 *
 *  `drizzle/0031` made the ledger's arithmetic the database's business: an
 *  entry whose debits do not equal its credits cannot commit. It says nothing
 *  about a change that keeps the books balanced — swapping a posted line's
 *  account, or deleting a posted entry and its lines together — and both leave
 *  a trial balance that still foots and no longer means what it says.
 *
 *  These tests go around the routes on purpose: raw SQL on the platform plane,
 *  or a hand-set branch principal, so what they prove is that the *storage*
 *  refuses rather than that a route happens not to ask. The refusal is
 *  SQLSTATE 42501, the code `audit_log_is_immutable` has used since 0001 —
 *  this is a refusal of permission, not a failed check, and that distinguishes
 *  it from the 23514 the balance trigger raises.
 *
 *  The last two blocks are the other half of the rule: a draft entry is still
 *  ordinary editable data, and a correction still works — by posting a
 *  reversing entry, which is what `accounting/credit-effects.ts` already does.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { withTenant, type Tx } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/** See ledger-invariants.test.ts: drizzle 0.45 hangs the PostgresError off
 *  `.cause`, so the SQLSTATE is looked for down the chain. */
function pgError(error: unknown): { code?: string; message?: string } {
  let current: unknown = error
  for (let depth = 0; current && depth < 5; depth += 1) {
    const candidate = current as { code?: string; cause?: unknown }
    if (typeof candidate.code === 'string') return candidate
    current = candidate.cause
  }
  return (error ?? {}) as { code?: string; message?: string }
}

/** Runs `fn` in one platform-plane transaction and reports the SQLSTATE and
 *  message that rejected it, or `null` when it committed. Any error that is
 *  neither the immutability refusal (42501) nor the balance rule (23514) is
 *  re-thrown rather than reported, so a typo in a statement cannot read as a
 *  passing test. */
async function refusedBy(fn: (tx: Tx) => Promise<unknown>): Promise<{ code: string; message: string } | null> {
  try {
    await withAuthPlane(harness.handle.db, async (tx) => {
      await fn(tx)
    })
    return null
  } catch (error) {
    const e = pgError(error)
    if (e.code !== '42501' && e.code !== '23514') throw error
    return { code: e.code, message: e.message ?? '' }
  }
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

let n = 0
const id = () => `01TESTIMM${String(++n).padStart(17, '0')}`
const org = () => sql.raw(`'${SEED.orgId}'`)

function post(url: string, bearer: string, body: unknown, key?: string) {
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      'content-type': 'application/json',
      ...(key ? { 'idempotency-key': key } : {}),
    },
    payload: body as Record<string, unknown>,
  })
}

function get(url: string, bearer: string) {
  return harness.app.inject({ method: 'GET', url: `/api/v1${url}`, headers: { authorization: `Bearer ${bearer}` } })
}

interface Entry {
  entry: string
  code: string
  debitLine: string
  creditLine: string
}

/** A committed, balanced two-line entry at `status`: D100 / C100.
 *
 *  Written on the platform plane rather than through a route, because no route
 *  writes a draft entry with lines — `postJournalEntry` only ever writes a
 *  posted one — and the draft case is half of what is under test. */
async function entryAt(status: 'posted' | 'draft', branch: string | null = null): Promise<Entry> {
  const entry = id()
  const code = `JE-IMM-${entry.slice(-12)}`
  const debitLine = id()
  const creditLine = id()
  /* The lines' account: a real `chart_of_accounts` row, since 0137 made
   * `journal_lines.account_id` a composite, tenant-scoped foreign key — a
   * line against no account is precisely what the key refuses. */
  const account = id()
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`
      insert into chart_of_accounts (id, org_id, code, name, type)
      values (${account}, ${org()}, ${'IMM-' + account.slice(-8)}, 'Immutability fixture', 'asset')`)
    /* Draft header, then lines, then the status — the same order
     * `postJournalEntry` uses, and for the same reason: lines cannot be
     * inserted into an entry that is already posted. A fixture that wrote
     * `status = 'posted'` up front would be refused by the rule under test. */
    await tx.execute(sql`
      insert into journal_entries (id, org_id, branch_id, code, entry_date,
                                   debit_halalas, credit_halalas, status)
      values (${entry}, ${org()}, ${branch}, ${code}, '2026-07-01', 100, 100, 'draft')`)
    await tx.execute(sql`
      insert into journal_lines (id, org_id, branch_id, journal_entry_id, account_id, account_code,
                                 debit_halalas, credit_halalas)
      values (${debitLine}, ${org()}, ${branch}, ${entry}, ${account}, '1000', 100, 0),
             (${creditLine}, ${org()}, ${branch}, ${entry}, ${account}, '4000', 0, 100)`)
    if (status === 'posted') {
      await tx.execute(sql`update journal_entries set status = 'posted' where id = ${entry}`)
    }
  })
  return { entry, code, debitLine, creditLine }
}

/** A real `chart_of_accounts` row in the fixture org, for tests that write
 *  lines of their own — `journal_lines_account_fk` (0137) refuses an account
 *  that is not there. */
async function insertAccount(): Promise<string> {
  const account = id()
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`
      insert into chart_of_accounts (id, org_id, code, name, type)
      values (${account}, ${org()}, ${'IMM-' + account.slice(-8)}, 'Immutability fixture', 'asset')`)
  })
  return account
}

async function liveLines(entry: string): Promise<number> {
  const [row] = await rows<{ lines: number }>(
    sql`select count(*)::int as lines from journal_lines
         where journal_entry_id = ${entry} and deleted_at is null`,
  )
  return row!.lines
}

/* ════════════════════════════════════════════════════ the triggers exist ═══ */

describe('the ledger immutability triggers', () => {
  it('are row-level BEFORE UPDATE/DELETE on both journal tables', async () => {
    const found = await rows<{ table: string; name: string; row_level: boolean; before: boolean }>(
      sql`select c.relname as table, t.tgname as name,
                 (t.tgtype & 1) <> 0 as row_level, (t.tgtype & 2) <> 0 as before
            from pg_trigger t join pg_class c on c.oid = t.tgrelid
           where c.relname in ('journal_entries', 'journal_lines')
             and t.tgname like '%\_no\_%\_posted'
           order by t.tgname`,
    )
    expect(found).toEqual([
      { table: 'journal_entries', name: 'journal_entries_no_delete_posted', row_level: true, before: true },
      { table: 'journal_entries', name: 'journal_entries_no_update_posted', row_level: true, before: true },
      { table: 'journal_lines', name: 'journal_lines_no_delete_posted', row_level: true, before: true },
      { table: 'journal_lines', name: 'journal_lines_no_insert_posted', row_level: true, before: true },
      { table: 'journal_lines', name: 'journal_lines_no_update_posted', row_level: true, before: true },
    ])
  })

  /** Statement-level, not row-level: TRUNCATE produces no row for a row
   *  trigger to see, which is the whole reason it needs its own. */
  it('are statement-level BEFORE TRUNCATE on both journal tables', async () => {
    const found = await rows<{ name: string; statement_level: boolean }>(
      sql`select t.tgname as name, (t.tgtype & 1) = 0 as statement_level
            from pg_trigger t join pg_class c on c.oid = t.tgrelid
           where c.relname in ('journal_entries', 'journal_lines')
             and t.tgname like '%\_no\_truncate'
           order by t.tgname`,
    )
    expect(found).toEqual([
      { name: 'journal_entries_no_truncate', statement_level: true },
      { name: 'journal_lines_no_truncate', statement_level: true },
    ])
  })
})

/* ═════════════════════════════════════ a posted entry cannot be changed ═══ */

describe('a posted journal entry is frozen', () => {
  it('refuses an UPDATE of the header', async () => {
    const { entry, code } = await entryAt('posted')
    const refusal = await refusedBy((tx) =>
      tx.execute(sql`update journal_entries set narration = 'edited after the fact' where id = ${entry}`),
    )
    expect(refusal?.code).toBe('42501')
    expect(refusal?.message).toContain(code)
    expect(refusal?.message).toMatch(/reversing entry/)
  })

  it('refuses a DELETE of the header', async () => {
    const { entry } = await entryAt('posted')
    expect((await refusedBy((tx) => tx.execute(sql`delete from journal_entries where id = ${entry}`)))?.code).toBe(
      '42501',
    )
    const [row] = await rows<{ found: number }>(
      sql`select count(*)::int as found from journal_entries where id = ${entry}`,
    )
    expect(row!.found).toBe(1)
  })

  /** The change 0031 cannot see: the entry still balances afterwards, and it
   *  has moved revenue into expenses. */
  it('refuses re-pointing a line at another account, which still balances', async () => {
    const { entry, creditLine } = await entryAt('posted')
    expect(
      (
        await refusedBy((tx) =>
          tx.execute(sql`update journal_lines set account_code = '6000' where id = ${creditLine}`),
        )
      )?.code,
    ).toBe('42501')
    const [row] = await rows<{ code: string }>(
      sql`select account_code as code from journal_lines where id = ${creditLine}`,
    )
    expect(row!.code).toBe('4000')
    expect(await liveLines(entry)).toBe(2)
  })

  it('refuses changing an amount on a line', async () => {
    const { debitLine } = await entryAt('posted')
    expect(
      (await refusedBy((tx) => tx.execute(sql`update journal_lines set debit_halalas = 150 where id = ${debitLine}`)))
        ?.code,
    ).toBe('42501')
  })

  it('refuses deleting one line', async () => {
    const { creditLine } = await entryAt('posted')
    expect((await refusedBy((tx) => tx.execute(sql`delete from journal_lines where id = ${creditLine}`)))?.code).toBe(
      '42501',
    )
  })

  /** 0031 permitted this — soft-deleting every line together is a balanced
   *  removal, and balance was the only rule. It is the erasure this migration
   *  exists to refuse. */
  it('refuses soft-deleting every line together', async () => {
    const { entry } = await entryAt('posted')
    expect(
      (
        await refusedBy((tx) =>
          tx.execute(sql`update journal_lines set deleted_at = now() where journal_entry_id = ${entry}`),
        )
      )?.code,
    ).toBe('42501')
    expect(await liveLines(entry)).toBe(2)
  })

  it('refuses deleting the whole entry: lines first, then the header', async () => {
    const { entry } = await entryAt('posted')
    expect(
      (
        await refusedBy(async (tx) => {
          await tx.execute(sql`delete from journal_lines where journal_entry_id = ${entry}`)
          await tx.execute(sql`delete from journal_entries where id = ${entry}`)
        })
      )?.code,
    ).toBe('42501')
    expect(await liveLines(entry)).toBe(2)
  })

  /** Both ends of a move are checked: a line must not be lifted out of a
   *  posted entry, and must not be dropped into one either. */
  it('refuses moving a line out of a posted entry', async () => {
    const posted = await entryAt('posted')
    const draft = await entryAt('draft')
    expect(
      (
        await refusedBy((tx) =>
          tx.execute(
            sql`update journal_lines set journal_entry_id = ${draft.entry} where id = ${posted.debitLine}`,
          ),
        )
      )?.code,
    ).toBe('42501')
  })

  it('refuses moving a line into a posted entry', async () => {
    const posted = await entryAt('posted')
    const draft = await entryAt('draft')
    expect(
      (
        await refusedBy((tx) =>
          tx.execute(
            sql`update journal_lines set journal_entry_id = ${posted.entry} where id = ${draft.debitLine}`,
          ),
        )
      )?.code,
    ).toBe('42501')
    expect(await liveLines(posted.entry)).toBe(2)
  })

  /** The hole UPDATE and DELETE triggers alone leave open, and the reason the
   *  posting path writes its lines before marking the entry posted. A balanced
   *  pair of *new* lines satisfies `journal_lines_balanced` completely — the
   *  deferred check sees only the balanced final state — while rewriting the
   *  accounts and amounts the posted entry reports. Caught in review of this
   *  migration's first draft, which registered only UPDATE and DELETE. */
  it('refuses inserting a balanced pair of new lines into a posted entry', async () => {
    const { entry, code } = await entryAt('posted')
    const refusal = await refusedBy((tx) =>
      tx.execute(sql`
        insert into journal_lines (id, org_id, journal_entry_id, account_id, account_code,
                                   debit_halalas, credit_halalas)
        values (${id()}, ${org()}, ${entry}, ${id()}, '6000', 5000, 0),
               (${id()}, ${org()}, ${entry}, ${id()}, '1000', 0, 5000)`),
    )
    expect(refusal?.code).toBe('42501')
    expect(refusal?.message).toContain(code)
    expect(await liveLines(entry)).toBe(2)
  })

  it('refuses inserting even a single zero-value line into a posted entry', async () => {
    const { entry } = await entryAt('posted')
    expect(
      (
        await refusedBy((tx) =>
          tx.execute(sql`
            insert into journal_lines (id, org_id, journal_entry_id, account_id, account_code,
                                       debit_halalas, credit_halalas)
            values (${id()}, ${org()}, ${entry}, ${id()}, '6000', 0, 0)`),
        )
      )?.code,
    ).toBe('42501')
  })

  /** Inserting into a draft entry is the path `postJournalEntry` relies on. */
  it('accepts inserting lines into a draft entry', async () => {
    const { entry } = await entryAt('draft')
    const account = await insertAccount()
    expect(
      await refusedBy((tx) =>
        tx.execute(sql`
          insert into journal_lines (id, org_id, journal_entry_id, account_id, account_code,
                                     debit_halalas, credit_halalas)
          values (${id()}, ${org()}, ${entry}, ${account}, '6000', 5000, 0),
                 (${id()}, ${org()}, ${entry}, ${account}, '1000', 0, 5000)`),
      ),
    ).toBeNull()
    expect(await liveLines(entry)).toBe(4)
  })

  it('refuses TRUNCATE on either table', async () => {
    expect((await refusedBy((tx) => tx.execute(sql`truncate table journal_lines`)))?.code).toBe('42501')
    expect((await refusedBy((tx) => tx.execute(sql`truncate table journal_entries`)))?.code).toBe('42501')
    const [row] = await rows<{ entries: number }>(
      sql`select count(*)::int as entries from journal_entries`,
    )
    expect(row!.entries).toBeGreaterThan(0)
  })

  /** The scenario the function-level `SET app.scope = 'platform'` exists for,
   *  and the reason journal_lines needs it where journal_entries does not: the
   *  line's parent is a different row in a different table, and `r_branch`
   *  hides an entry in another branch. A branch-B2 caller soft-deleting a
   *  NULL-branch line of a posted entry whose header sits in B1 sees no parent
   *  at all. Without the raise the trigger would see none either, read "not
   *  posted", and let the line go. */
  it('cannot be evaded by a caller who cannot see the parent entry', async () => {
    const B1 = '01TESTBRANCHAAAAAAAAAAAAB1'
    const B2 = '01TESTBRANCHAAAAAAAAAAAAB2'
    const entry = id()
    const line = id()
    const account = await insertAccount()
    await withAuthPlane(harness.handle.db, async (tx) => {
      await tx.execute(sql`
        insert into journal_entries (id, org_id, branch_id, code, entry_date,
                                     debit_halalas, credit_halalas, status)
        values (${entry}, ${org()}, ${B1}, ${`JE-IMM-${entry.slice(-12)}`}, '2026-07-01', 100, 100, 'draft')`)
      await tx.execute(sql`
        insert into journal_lines (id, org_id, branch_id, journal_entry_id, account_id, account_code,
                                   debit_halalas, credit_halalas)
        values (${line}, ${org()}, ${null}, ${entry}, ${account}, '1000', 100, 0),
               (${id()}, ${org()}, ${B1}, ${entry}, ${account}, '4000', 0, 100)`)
      await tx.execute(sql`update journal_entries set status = 'posted' where id = ${entry}`)
    })

    let parentsVisible = -1
    let caught: unknown = null
    try {
      await withTenant(
        harness.handle.db,
        {
          userId: SEED.systemUserId,
          orgId: SEED.orgId,
          branchId: B2,
          role: 'accountant',
          scope: 'branch',
          name: 'branch-scoped writer',
        },
        async (tx) => {
          // Positive control: this caller cannot see the parent entry at all.
          const [view] = (await tx.execute(
            sql`select count(*)::int as found from journal_entries where id = ${entry}`,
          )) as unknown as { found: number }[]
          parentsVisible = view!.found
          await tx.execute(sql`update journal_lines set deleted_at = now() where id = ${line}`)
        },
      )
    } catch (error) {
      caught = error
    }
    expect(parentsVisible).toBe(0)
    expect(pgError(caught).code, String(caught)).toBe('42501')
    expect(await liveLines(entry)).toBe(2)
  })

  it('does not leave the platform scope raised after the trigger returns', async () => {
    const { debitLine } = await entryAt('draft', SEED.mainBranchId)
    const scope = await withTenant(
      harness.handle.db,
      {
        userId: SEED.systemUserId,
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        role: 'accountant',
        scope: 'branch',
        name: 'branch-scoped writer',
      },
      async (tx) => {
        await tx.execute(sql`update journal_lines set narration = 'draft note' where id = ${debitLine}`)
        const [row] = (await tx.execute(
          sql`select current_setting('app.scope', true) as scope`,
        )) as unknown as { scope: string }[]
        return row!.scope
      },
    )
    expect(scope).toBe('branch')
  })
})

/* ════════════════════════════ a draft entry is still ordinary data ═══ */

describe('a draft entry is still editable, and still has to balance', () => {
  it('accepts editing and deleting its lines', async () => {
    const { entry, debitLine, creditLine } = await entryAt('draft')
    expect(
      await refusedBy(async (tx) => {
        await tx.execute(sql`update journal_lines set debit_halalas = 250 where id = ${debitLine}`)
        await tx.execute(sql`update journal_lines set credit_halalas = 250 where id = ${creditLine}`)
      }),
    ).toBeNull()
    expect(
      await refusedBy((tx) => tx.execute(sql`delete from journal_lines where journal_entry_id = ${entry}`)),
    ).toBeNull()
  })

  it('accepts deleting the header', async () => {
    const { entry } = await entryAt('draft')
    expect(
      await refusedBy(async (tx) => {
        await tx.execute(sql`delete from journal_lines where journal_entry_id = ${entry}`)
        await tx.execute(sql`delete from journal_entries where id = ${entry}`)
      }),
    ).toBeNull()
  })

  /** The transition the rule must not block: it is an UPDATE whose OLD row is
   *  not yet posted, so it is permitted — and the row it produces is frozen. */
  it('accepts being posted, and is frozen from then on', async () => {
    const { entry } = await entryAt('draft')
    expect(
      await refusedBy((tx) => tx.execute(sql`update journal_entries set status = 'posted' where id = ${entry}`)),
    ).toBeNull()
    expect(
      (
        await refusedBy((tx) =>
          tx.execute(sql`update journal_entries set status = 'draft' where id = ${entry}`),
        )
      )?.code,
    ).toBe('42501')
  })

  /** 0031 still governs the arithmetic, and still at COMMIT: the immutability
   *  triggers did not displace it, they sit beside it. An unbalanced draft is
   *  rejected with 23514, not 42501. */
  it('refuses an unbalanced draft at commit, with 23514', async () => {
    const { debitLine } = await entryAt('draft')
    const refusal = await refusedBy((tx) =>
      tx.execute(sql`update journal_lines set debit_halalas = 150 where id = ${debitLine}`),
    )
    expect(refusal?.code).toBe('23514')
    expect(refusal?.message).toMatch(/does not balance/)
  })
})

/* ══════════════════════════════ corrections: a reversing entry ═══ */

describe('the posting path writes its lines before the entry is posted', () => {
  /** The ordering drizzle/0106 forces on `postJournalEntry`, asserted through
   *  the API rather than by reading the function: if the header were written as
   *  `'posted'` up front, the function's own line insert would be the first
   *  thing the INSERT rule rejected and issuing an invoice would 500. */
  it('an issued invoice posts a frozen, balanced entry through the ordinary route', async () => {
    const accountant = await harness.token('accountant')
    const created = await post(
      '/invoices',
      accountant,
      {
        customerName: 'Posting Order Customer',
        dueDate: '2026-12-31',
        lines: [{ description: 'Labour', kind: 'labour', qty: 1, unitPriceHalalas: 30_000 }],
      },
      `inv-${id()}`,
    )
    expect(created.statusCode, created.body).toBe(201)
    const invoice = created.json() as { _id: string; totalHalalas: number }
    const issued = await post(`/invoices/${invoice._id}/issue`, accountant, {})
    expect(issued.statusCode, issued.body).toBe(200)

    const [entry] = await rows<{ id: string; status: string; lines: number; d: string; c: string }>(
      sql`select e.id, e.status, count(l.id)::int as lines,
                 coalesce(sum(l.debit_halalas), 0) as d, coalesce(sum(l.credit_halalas), 0) as c
            from journal_entries e
            join journal_lines l on l.journal_entry_id = e.id and l.org_id = e.org_id
           where e.source = 'invoice' and e.source_id = ${invoice._id} and l.deleted_at is null
           group by e.id, e.status`,
    )
    expect(entry, 'issuing must post an entry').toBeTruthy()
    // It ends up posted, not left as the draft it was written as.
    expect(entry!.status).toBe('posted')
    expect(entry!.lines).toBeGreaterThanOrEqual(2)
    expect(Number(entry!.d)).toBe(Number(entry!.c))
    expect(Number(entry!.d)).toBe(invoice.totalHalalas)

    // And it is frozen the moment it is visible: no later line can join it.
    expect(
      (
        await refusedBy((tx) =>
          tx.execute(sql`
            insert into journal_lines (id, org_id, journal_entry_id, account_id, account_code,
                                       debit_halalas, credit_halalas)
            values (${id()}, ${org()}, ${entry!.id}, ${id()}, '6000', 100, 0),
                   (${id()}, ${org()}, ${entry!.id}, ${id()}, '1000', 0, 100)`),
        )
      )?.code,
    ).toBe('42501')
  })
})

describe('the correction path still works', () => {
  /** The rule is only safe if the ledger can still be corrected. It can: a
   *  credit note posts a *second*, reversing entry through
   *  `accounting/credit-effects.ts` and leaves the invoice's original entry
   *  exactly as it was. */
  it('a credit note posts a reversing entry and leaves the original untouched', async () => {
    const accountant = await harness.token('accountant')
    const created = await post(
      '/invoices',
      accountant,
      {
        customerName: 'Immutability Correction Customer',
        dueDate: '2026-12-31',
        lines: [{ description: 'Brake pads', kind: 'part', qty: 2, unitPriceHalalas: 20_000 }],
      },
      `inv-${id()}`,
    )
    expect(created.statusCode, created.body).toBe(201)
    const invoice = created.json() as { _id: string }
    expect((await post(`/invoices/${invoice._id}/issue`, accountant, {})).statusCode).toBe(200)

    const original = await rows<{ id: string; lines: number; d: string; c: string }>(
      sql`select e.id, count(l.id)::int as lines,
                 coalesce(sum(l.debit_halalas), 0) as d, coalesce(sum(l.credit_halalas), 0) as c
            from journal_entries e
            join journal_lines l on l.journal_entry_id = e.id and l.org_id = e.org_id
           where e.source = 'invoice' and e.source_id = ${invoice._id} and l.deleted_at is null
           group by e.id`,
    )
    expect(original).toHaveLength(1)
    const before = original[0]!

    const lines = get(`/invoices/${invoice._id}/lines`, accountant)
    const invoiceLineId = ((await lines).json() as { rows: { _id: string }[] }).rows[0]!._id
    const note = await post(`/invoices/${invoice._id}/credit-notes`, accountant, {
      reasonCode: 'returned',
      reason: 'Customer returned one part',
      lines: [{ invoiceLineId, qty: 1 }],
    })
    expect(note.statusCode, note.body).toBe(201)
    const issued = await post(`/credit-notes/${(note.json() as { _id: string })._id}/issue`, accountant, {})
    expect(issued.statusCode, issued.body).toBe(200)

    // The reversal is a new entry of its own…
    const reversal = await rows<{ id: string; d: string; c: string; lines: number }>(
      sql`select e.id, coalesce(sum(l.debit_halalas), 0) as d, coalesce(sum(l.credit_halalas), 0) as c,
                 count(l.id)::int as lines
            from journal_entries e
            join journal_lines l on l.journal_entry_id = e.id and l.org_id = e.org_id
           where e.source = 'credit_note' and l.deleted_at is null
             and e.ref is not null and e.id <> ${before.id}
           group by e.id
           order by e.id desc
           limit 1`,
    )
    expect(reversal, 'issuing a credit note must post a reversing entry').toHaveLength(1)
    expect(Number(reversal[0]!.d)).toBe(Number(reversal[0]!.c))
    expect(reversal[0]!.lines).toBeGreaterThanOrEqual(2)

    // …and the invoice's own entry is byte-for-byte what it was.
    const [after] = await rows<{ lines: number; d: string; c: string }>(
      sql`select count(l.id)::int as lines,
                 coalesce(sum(l.debit_halalas), 0) as d, coalesce(sum(l.credit_halalas), 0) as c
            from journal_lines l
           where l.journal_entry_id = ${before.id} and l.deleted_at is null`,
    )
    expect(after!.lines).toBe(before.lines)
    expect(Number(after!.d)).toBe(Number(before.d))
    expect(Number(after!.c)).toBe(Number(before.c))
  })
})

describe('a payment is canceled by a mirror entry (finance F1-07)', () => {
  /** `POST /accounting/payments/:id/cancel` undoes the matches on the mutable
   *  twins and posts a reversal; the payment's own posted entry keeps every
   *  line, amount and account it had, and still refuses an UPDATE. */
  it('cancels a Register Payment without touching its posted entry', async () => {
    const accountant = await harness.token('accountant')
    const created = await post(
      '/invoices',
      accountant,
      { customerName: 'Immutability Payment Customer', dueDate: '2026-12-31', lines: [{ description: 'Oil', kind: 'part', qty: 1, unitPriceHalalas: 10_000 }] },
      `inv-${id()}`,
    )
    expect(created.statusCode, created.body).toBe(201)
    const invoiceId = (created.json() as { _id: string })._id
    expect((await post(`/invoices/${invoiceId}/issue`, accountant, {})).statusCode).toBe(200)
    const paid = await post('/accounting/payments', accountant, { paymentType: 'inbound', invoiceIds: [invoiceId], method: 'Cash' }, `pay-${id()}`)
    expect(paid.statusCode, paid.body).toBe(201)
    const { _id: paymentId, moveId } = paid.json() as { _id: string; moveId: string }

    const snapshot = () =>
      rows<{ id: string; account_id: string; debit_halalas: string; credit_halalas: string; deleted_at: unknown }>(
        sql`select id, account_id, debit_halalas, credit_halalas, deleted_at from journal_lines where journal_entry_id = ${moveId} order by sort`,
      )
    const header = () => rows<{ status: string; state: string; version: number }>(sql`select status, state, version from journal_entries where id = ${moveId}`)
    const linesBefore = await snapshot()
    const headerBefore = await header()

    const canceled = await post(`/accounting/payments/${paymentId}/cancel`, accountant, {}, `cancel-${id()}`)
    expect(canceled.statusCode, canceled.body).toBe(200)

    expect(await snapshot()).toEqual(linesBefore)
    expect(await header()).toEqual(headerBefore)
    const [reversal] = await rows<{ id: string; reversed_entry_id: string }>(
      sql`select id, reversed_entry_id from journal_entries where source = 'account_payment_cancel' and source_id = ${paymentId}`,
    )
    expect(reversal!.reversed_entry_id).toBe(moveId)
    expect((await refusedBy((tx) => tx.execute(sql`update journal_lines set debit_halalas = 0 where journal_entry_id = ${moveId}`)))?.code).toBe('42501')
  })
})

/* ═══════════════════════════ the twin tables are the mutable half (F1-04) ═══ */

describe('the mutable twins of a posted entry and its lines (drizzle/0149)', () => {
  /** The payment-state twin of an entry and the reconcile-state twin of one of
   *  its lines, written on the platform plane. */
  async function withTwins(): Promise<Entry> {
    const posted = await entryAt('posted')
    await withAuthPlane(harness.handle.db, async (tx) => {
      await tx.execute(sql`
        insert into journal_entry_payment_state (org_id, journal_entry_id, amount_residual_halalas)
        values (${org()}, ${posted.entry}, 100)`)
      await tx.execute(sql`
        insert into journal_line_reconcile_state (org_id, journal_line_id, amount_residual_halalas)
        values (${org()}, ${posted.debitLine}, 100)`)
    })
    return posted
  }

  it('can be updated — payment state, residual, matching number — while the entry and its lines still refuse', async () => {
    const { entry, debitLine } = await withTwins()
    await withAuthPlane(harness.handle.db, async (tx) => {
      await tx.execute(sql`
        update journal_entry_payment_state
           set payment_state = 'partial', amount_residual_halalas = 40
         where journal_entry_id = ${entry}`)
      await tx.execute(sql`
        update journal_line_reconcile_state
           set amount_residual_halalas = 0, matching_number = 'A1'
         where journal_line_id = ${debitLine}`)
    })
    const [payment] = await rows<{ payment_state: string; amount_residual_halalas: string }>(
      sql`select payment_state, amount_residual_halalas from journal_entry_payment_state where journal_entry_id = ${entry}`,
    )
    expect(payment).toEqual({ payment_state: 'partial', amount_residual_halalas: '40' })
    const [item] = await rows<{ amount_residual_halalas: string; matching_number: string }>(
      sql`select amount_residual_halalas, matching_number from journal_line_reconcile_state where journal_line_id = ${debitLine}`,
    )
    expect(item).toEqual({ amount_residual_halalas: '0', matching_number: 'A1' })

    // The frozen rows are exactly as strict as before.
    expect((await refusedBy((tx) => tx.execute(sql`update journal_entries set ref = 'x' where id = ${entry}`)))?.code).toBe('42501')
    expect((await refusedBy((tx) => tx.execute(sql`update journal_lines set debit_halalas = 1 where id = ${debitLine}`)))?.code).toBe('42501')
    expect((await refusedBy((tx) => tx.execute(sql`update journal_lines set partner_id = 'X' where id = ${debitLine}`)))?.code).toBe('42501')
    expect((await refusedBy((tx) => tx.execute(sql`delete from journal_lines where id = ${debitLine}`)))?.code).toBe('42501')
  })

  it('a posted entry’s state cannot be flipped by an UPDATE', async () => {
    const { entry } = await entryAt('posted')
    expect((await refusedBy((tx) => tx.execute(sql`update journal_entries set state = 'cancel' where id = ${entry}`)))?.code).toBe('42501')
    const [row] = await rows<{ state: string }>(sql`select state from journal_entries where id = ${entry}`)
    expect(row!.state).toBe('posted')
  })

  it('keep a payment state inside the five Odoo words', async () => {
    const { entry } = await withTwins()
    let code: string | undefined
    try {
      await withAuthPlane(harness.handle.db, async (tx) => {
        await tx.execute(sql`update journal_entry_payment_state set payment_state = 'settled' where journal_entry_id = ${entry}`)
      })
    } catch (error) {
      code = pgError(error).code
    }
    expect(code).toBe('23514')
  })
})
