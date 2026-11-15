/** S2-T9 — the ledger invariants, enforced by PostgreSQL (drizzle/0031).
 *
 *  `paid ≤ total` and "debits equal credits" were true only because the two
 *  routes that write those rows check them first (`checkPayment`,
 *  `checkJournalBalanced`). These tests go around the routes on purpose — raw
 *  SQL on the platform plane, or a hand-set branch principal — so that what
 *  they prove is that the *storage* refuses. The last block in each section
 *  then proves the ordinary API path is untouched, because an invariant that
 *  also rejects the correct writes is a outage, not a safeguard.
 *
 *  The journal balance is a DEFERRED constraint trigger: its rejection arrives
 *  at COMMIT, as the error `db.transaction` throws, not from the statement.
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

/** See db-invariants.test.ts: drizzle 0.45 hangs the PostgresError off
 *  `.cause`, so the SQLSTATE is looked for down the chain. */
function pgError(error: unknown): { code?: string; constraint_name?: string; message?: string } {
  let current: unknown = error
  for (let depth = 0; current && depth < 5; depth += 1) {
    const candidate = current as { code?: string; cause?: unknown }
    if (typeof candidate.code === 'string') return candidate
    current = candidate.cause
  }
  return (error ?? {}) as { code?: string; constraint_name?: string; message?: string }
}

/** Runs `fn` in one platform-plane transaction and reports the constraint that
 *  rejected it — at a statement or at COMMIT — or `null` when it committed. */
async function rejectedBy(fn: (tx: Tx) => Promise<unknown>): Promise<string | null> {
  try {
    await withAuthPlane(harness.handle.db, async (tx) => {
      await fn(tx)
    })
    return null
  } catch (error) {
    const e = pgError(error)
    if (e.code !== '23514') throw error
    return e.constraint_name ?? e.message ?? 'unknown'
  }
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

let n = 0
const id = () => `01TESTLDG${String(++n).padStart(17, '0')}`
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

/* ═════════════════════════════════════════ invoices: 0 ≤ paid ≤ total ═══ */

describe('invoices: paid stays within 0..total', () => {
  it('has the two CHECKs', async () => {
    const found = await rows<{ conname: string }>(
      sql`select conname from pg_constraint
           where conrelid = 'public.invoices'::regclass and contype = 'c'
             and conname in ('invoices_paid_within_total', 'invoices_paid_non_negative')
           order by conname`,
    )
    expect(found.map((row) => row.conname)).toEqual([
      'invoices_paid_non_negative',
      'invoices_paid_within_total',
    ])
  })

  it('the seed already satisfies it', async () => {
    const [row] = await rows<{ bad: number }>(
      sql`select count(*)::int as bad from invoices
           where paid_halalas > total_halalas or paid_halalas < 0`,
    )
    expect(row!.bad).toBe(0)
  })

  it('rejects a paid figure above the total', async () => {
    expect(
      await rejectedBy((tx) =>
        tx.execute(sql`update invoices set paid_halalas = total_halalas + 1
                        where org_id = ${org()} and code = ${SEED.invoiceWithDetail}`),
      ),
    ).toBe('invoices_paid_within_total')
  })

  it('rejects a negative paid figure', async () => {
    expect(
      await rejectedBy((tx) =>
        tx.execute(sql`update invoices set paid_halalas = -1
                        where org_id = ${org()} and code = ${SEED.invoiceWithDetail}`),
      ),
    ).toBe('invoices_paid_non_negative')
  })

  it('accepts an invoice paid exactly in full', async () => {
    expect(
      await rejectedBy((tx) =>
        tx.execute(sql`
          insert into invoices (id, org_id, code, customer_name, due_date, status,
                                subtotal_halalas, total_halalas, paid_halalas)
          values (${id()}, ${org()}, ${'INV-T9-' + id().slice(-12)}, 'Paid in full', '2026-12-31', 'paid',
                  1000, 1000, 1000)`),
      ),
    ).toBeNull()
  })

  /** The rule fires first, so an overpayment through the API is the 422 it
   *  always was — the CHECK is behind it, not in front of it. */
  it('leaves the payment route working: pay in full, then refuse one halala more', async () => {
    const accountant = await harness.token('accountant')
    const created = await post('/invoices', accountant, {
      customerName: 'Ledger Invariant Customer',
      dueDate: '2026-12-31',
      lines: [{ description: 'Labour', kind: 'labour', qty: 1, unitPriceHalalas: 100_000 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    const invoice = created.json() as { _id: string; totalHalalas: number }
    const issued = await post(`/invoices/${invoice._id}/issue`, accountant, {})
    expect(issued.statusCode, issued.body).toBe(200)

    const paid = await post(
      `/invoices/${invoice._id}/payments`,
      accountant,
      { amountHalalas: invoice.totalHalalas, method: 'Cash' },
      `pay-${id()}`,
    )
    expect(paid.statusCode, paid.body).toBe(201)
    const body = paid.json() as { invoice: { status: string; paidHalalas: number } }
    expect(body.invoice.status).toBe('paid')
    expect(body.invoice.paidHalalas).toBe(invoice.totalHalalas)

    const over = await post(
      `/invoices/${invoice._id}/payments`,
      accountant,
      { amountHalalas: 1, method: 'Cash' },
      `pay-${id()}`,
    )
    expect(over.statusCode, over.body).toBe(422)
    expect((over.json() as { error: { code: string } }).error.code).toBe('rule_violated')

    // And the entry that payment posted balances too.
    const [payment] = await rows<{ d: string; c: string; lines: number }>(
      sql`select coalesce(sum(l.debit_halalas), 0) as d, coalesce(sum(l.credit_halalas), 0) as c,
                 count(l.id)::int as lines
            from journal_entries e
            join journal_lines l on l.journal_entry_id = e.id and l.org_id = e.org_id
           where e.source = 'payment' and l.deleted_at is null
             and e.source_id in (select id from payments where invoice_id = ${invoice._id})`,
    )
    expect(payment!.lines).toBeGreaterThanOrEqual(2)
    expect(Number(payment!.d)).toBe(Number(payment!.c))
    expect(Number(payment!.d)).toBe(invoice.totalHalalas)
  })
})

/* ══════════════════════════════════ journal entries: debits = credits ═══ */

interface LineSpec {
  entry: string
  debit?: number
  credit?: number
  branch?: string | null
  id?: string
}

/* 0137 (money and stock reference integrity) ties every ledger line to its
 * organization's own entry header and account row, so the raw writes below
 * create the parents they need instead of fabricated ids. */
const accountOfOrg = new Map<string, string>()
async function accountId(orgId: string): Promise<string> {
  const cached = accountOfOrg.get(orgId)
  if (cached) return cached
  const [row] = await rows<{ id: string }>(
    sql`select id from chart_of_accounts where org_id = ${orgId} and code = '1000' limit 1`,
  )
  const found = row?.id ?? id()
  if (!row) {
    await withAuthPlane(harness.handle.db, async (tx) => {
      await tx.execute(sql`
        insert into chart_of_accounts (id, org_id, code, name, type)
        values (${found}, ${orgId}, '1000', 'Invariants Test Cash', 'Assets')`)
    })
  }
  accountOfOrg.set(orgId, found)
  return found
}

/** A draft header for an entry the tests below assemble line by line. The
 *  header totals are not what is asserted — `journal_lines_balanced` sums the
 *  live lines — but the row must exist for the reference integrity to hold. */
async function draftEntry(orgId: string, entryId: string): Promise<void> {
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`
      insert into journal_entries (id, org_id, code, entry_date, debit_halalas, credit_halalas, status)
      values (${entryId}, ${orgId}, ${'JE-T9-' + entryId.slice(-12)}, '2026-07-01', 0, 0, 'draft')`)
  })
}

async function insertLines(tx: Tx, lines: LineSpec[]) {
  const account = await accountId(SEED.orgId)
  const values = lines.map(
    (line) =>
      sql`(${line.id ?? id()}, ${org()}, ${line.branch ?? null}, ${line.entry}, ${account}, '1000',
           ${line.debit ?? 0}, ${line.credit ?? 0})`,
  )
  return tx.execute(sql`
    insert into journal_lines (id, org_id, branch_id, journal_entry_id, account_id, account_code,
                               debit_halalas, credit_halalas)
    values ${sql.join(values, sql`, `)}`)
}

/** A committed, balanced two-line entry: D100 / C100.
 *
 *  Draft, not posted. The blocks below edit and delete this entry's lines to
 *  show the *balance* rule rejecting them, and OC-01 (drizzle/0106) froze a
 *  posted entry against UPDATE and DELETE outright — on a posted entry those
 *  statements would now be refused by the immutability trigger with 42501
 *  before the balance trigger ever ran at COMMIT, and this file would be
 *  testing 0103 rather than 0031. A draft entry is the shape 0031 governs:
 *  editable, and still obliged to balance. The posted case has its own file,
 *  `ledger-immutability.test.ts`. */
async function balancedEntry(): Promise<{ entry: string; debitLine: string; creditLine: string }> {
  const entry = id()
  const debitLine = id()
  const creditLine = id()
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`
      insert into journal_entries (id, org_id, code, entry_date, debit_halalas, credit_halalas, status)
      values (${entry}, ${org()}, ${'JE-T9-' + entry.slice(-12)}, '2026-07-01', 100, 100, 'draft')`)
    await insertLines(tx, [
      { entry, debit: 100, id: debitLine },
      { entry, credit: 100, id: creditLine },
    ])
  })
  return { entry, debitLine, creditLine }
}

describe('journal entries: the lines balance', () => {
  it('is a deferrable, initially deferred constraint trigger', async () => {
    const [trigger] = await rows<{ is_constraint: boolean; tgdeferrable: boolean; tginitdeferred: boolean }>(
      sql`select tgconstraint <> 0 as is_constraint, tgdeferrable, tginitdeferred
            from pg_trigger
           where tgrelid = 'public.journal_lines'::regclass and tgname = 'journal_lines_balanced'`,
    )
    expect(trigger).toEqual({ is_constraint: true, tgdeferrable: true, tginitdeferred: true })
  })

  it('rejects an unbalanced entry written in one statement, with SQLSTATE 23514', async () => {
    const entry = id()
    await draftEntry(SEED.orgId, entry)
    expect(
      await rejectedBy((tx) => insertLines(tx, [{ entry, debit: 100 }, { entry, credit: 90 }])),
    ).toBe('journal_lines_balanced')
  })

  /** The reason the trigger is deferred: a hand-written correction adds one
   *  line per statement, and the entry is unbalanced between them. */
  it('accepts a balanced entry written one line per statement', async () => {
    const entry = id()
    await draftEntry(SEED.orgId, entry)
    expect(
      await rejectedBy(async (tx) => {
        await insertLines(tx, [{ entry, debit: 100 }])
        await insertLines(tx, [{ entry, credit: 100 }])
      }),
    ).toBeNull()
    const [row] = await rows<{ lines: number }>(
      sql`select count(*)::int as lines from journal_lines where journal_entry_id = ${entry}`,
    )
    expect(row!.lines).toBe(2)
  })

  it('checks at the statement when a caller asks for IMMEDIATE', async () => {
    const entry = id()
    await draftEntry(SEED.orgId, entry)
    let reachedAfterInsert = false
    expect(
      await rejectedBy(async (tx) => {
        await tx.execute(sql`set constraints journal_lines_balanced immediate`)
        await insertLines(tx, [{ entry, debit: 100 }])
        reachedAfterInsert = true
      }),
    ).toBe('journal_lines_balanced')
    // Deferrable, not merely deferred: the statement itself threw.
    expect(reachedAfterInsert).toBe(false)
  })

  it('rejects changing one side of a committed balanced entry', async () => {
    const { debitLine } = await balancedEntry()
    expect(
      await rejectedBy((tx) =>
        tx.execute(sql`update journal_lines set debit_halalas = 150 where id = ${debitLine}`),
      ),
    ).toBe('journal_lines_balanced')
  })

  it('rejects deleting one line of it', async () => {
    const { creditLine } = await balancedEntry()
    expect(
      await rejectedBy((tx) => tx.execute(sql`delete from journal_lines where id = ${creditLine}`)),
    ).toBe('journal_lines_balanced')
  })

  it('rejects soft-deleting one line of it — reports sum only live lines', async () => {
    const { creditLine } = await balancedEntry()
    expect(
      await rejectedBy((tx) =>
        tx.execute(sql`update journal_lines set deleted_at = now() where id = ${creditLine}`),
      ),
    ).toBe('journal_lines_balanced')
  })

  it('accepts soft-deleting every line of it together', async () => {
    const { entry } = await balancedEntry()
    expect(
      await rejectedBy((tx) =>
        tx.execute(sql`update journal_lines set deleted_at = now() where journal_entry_id = ${entry}`),
      ),
    ).toBeNull()
  })

  it('rejects moving a line to another entry, which unbalances both', async () => {
    const { debitLine } = await balancedEntry()
    const other = await balancedEntry()
    expect(
      await rejectedBy((tx) =>
        tx.execute(sql`update journal_lines set journal_entry_id = ${other.entry} where id = ${debitLine}`),
      ),
    ).toBe('journal_lines_balanced')
  })

  /** The scenario the function-level `SET app.scope` exists for. r_branch
   *  admits NULL-branch rows to every branch, so a branch-B2 writer can add a
   *  NULL-branch line to an entry whose other line sits in branch B1, which it
   *  cannot see. Summed under its own RLS view the entry balances; the ledger
   *  does not. The trigger must sum what is actually there. */
  it('cannot be fooled by the invoker’s RLS view of the entry', async () => {
    const B1 = '01TESTBRANCHAAAAAAAAAAAAB1'
    const B2 = '01TESTBRANCHAAAAAAAAAAAAB2'
    const entry = id()
    await draftEntry(SEED.orgId, entry)
    await withAuthPlane(harness.handle.db, (tx) =>
      insertLines(tx, [
        { entry, debit: 100, branch: null },
        { entry, credit: 100, branch: B1 },
      ]),
    )

    let invokerView: { d: string; c: string } | undefined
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
          await insertLines(tx, [{ entry, credit: 100, branch: null }])
          // Positive control: what this caller can see does balance —
          // D100 (NULL) against its own C100 (NULL); B1's C100 is hidden.
          const [view] = (await tx.execute(
            sql`select sum(debit_halalas) as d, sum(credit_halalas) as c
                  from journal_lines where journal_entry_id = ${entry}`,
          )) as unknown as { d: string; c: string }[]
          invokerView = view
        },
      )
    } catch (error) {
      caught = error
    }
    expect(invokerView).toBeDefined()
    expect(Number(invokerView!.d)).toBe(100)
    expect(Number(invokerView!.c)).toBe(100)
    // …and the real ledger (D100 against C200) is refused anyway.
    const e = pgError(caught)
    expect(e.code, String(caught)).toBe('23514')
    expect(e.constraint_name).toBe('journal_lines_balanced')

    // Nothing leaked: the entry still holds its two original lines.
    const [row] = await rows<{ lines: number }>(
      sql`select count(*)::int as lines from journal_lines where journal_entry_id = ${entry}`,
    )
    expect(row!.lines).toBe(2)
  })

  it('does not leave the platform scope raised after the trigger returns', async () => {
    const entry = id()
    await draftEntry(SEED.orgId, entry)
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
        await tx.execute(sql`set constraints journal_lines_balanced immediate`)
        await insertLines(tx, [
          { entry, debit: 100, branch: SEED.mainBranchId },
          { entry, credit: 100, branch: SEED.mainBranchId },
        ])
        const [row] = (await tx.execute(
          sql`select current_setting('app.scope', true) as scope`,
        )) as unknown as { scope: string }[]
        return row!.scope
      },
    )
    expect(scope).toBe('branch')
  })

  it('checks each entry within its own org: a balanced entry elsewhere is unaffected', async () => {
    const entry = id()
    await draftEntry(SEED.otherOrgId, entry)
    const otherAccount = await accountId(SEED.otherOrgId)
    expect(
      await rejectedBy(async (tx) => {
        const account = id()
        /* The other organization's own parents. The reference keys are
         * tenant-scoped, so the seeded org's account and entry would not
         * satisfy a line written here — which is the point of the test. */
        await tx.execute(sql`
          insert into chart_of_accounts (id, org_id, code, name, type)
          values (${account}, ${SEED.otherOrgId}, ${'T9-' + account.slice(-8)},
                  'Ledger invariants fixture', 'asset')`)
        await tx.execute(sql`
          insert into journal_entries (id, org_id, code, entry_date, debit_halalas, credit_halalas, status)
          values (${entry}, ${SEED.otherOrgId}, ${'JE-T9-' + entry.slice(-12)}, '2026-07-01', 0, 0, 'draft')`)
        await tx.execute(sql`
          insert into journal_lines (id, org_id, journal_entry_id, account_id, account_code,
                                     debit_halalas, credit_halalas)
          values (${id()}, ${SEED.otherOrgId}, ${entry}, ${otherAccount}, '1000', 250, 0),
                 (${id()}, ${SEED.otherOrgId}, ${entry}, ${otherAccount}, '4000', 0, 250)`)
      }),
    ).toBeNull()
  })

  it('admits the normal posting path: an issued invoice posts a balanced entry', async () => {
    const accountant = await harness.token('accountant')
    const created = await post('/invoices', accountant, {
      customerName: 'Posting Path Customer',
      dueDate: '2026-12-31',
      lines: [
        { description: 'Pads', kind: 'part', qty: 1, unitPriceHalalas: 45_000 },
        { description: 'Labour, 1.5h', kind: 'labour', qty: 1.5, unitPriceHalalas: 15_000 },
      ],
    })
    expect(created.statusCode, created.body).toBe(201)
    const invoice = created.json() as { _id: string; totalHalalas: number }
    const issued = await post(`/invoices/${invoice._id}/issue`, accountant, {})
    expect(issued.statusCode, issued.body).toBe(200)

    const [entry] = await rows<{ d: string; c: string; hd: string; hc: string; lines: number }>(
      sql`select coalesce(sum(l.debit_halalas), 0) as d, coalesce(sum(l.credit_halalas), 0) as c,
                 e.debit_halalas as hd, e.credit_halalas as hc, count(l.id)::int as lines
            from journal_entries e
            join journal_lines l on l.journal_entry_id = e.id and l.org_id = e.org_id
           where e.source = 'invoice' and e.source_id = ${invoice._id} and l.deleted_at is null
           group by e.id`,
    )
    expect(entry, 'issuing must post an entry').toBeTruthy()
    expect(entry!.lines).toBeGreaterThanOrEqual(2)
    expect(Number(entry!.d)).toBe(Number(entry!.c))
    expect(Number(entry!.d)).toBe(Number(entry!.hd))
    expect(Number(entry!.c)).toBe(Number(entry!.hc))
    expect(Number(entry!.d)).toBe(invoice.totalHalalas)

    const paid = await post(
      `/invoices/${invoice._id}/payments`,
      accountant,
      { amountHalalas: 10_000, method: 'Cash' },
      `pay-${id()}`,
    )
    expect(paid.statusCode, paid.body).toBe(201)
  })
})
