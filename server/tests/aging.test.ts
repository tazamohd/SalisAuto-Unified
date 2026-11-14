/** Aging on both sides of the ledger, and the partner ledger (finance F2-09).
 *
 *   - the receivable side's SQL buckets agree with the contract's
 *     `apAgingBucket` over every open invoice, including invoices placed
 *     exactly on each boundary (0, 1, 30, 31, 60, 61, 90, 91 days past due);
 *   - the payable side's buckets are the payables summary's own buckets, to
 *     the halala — the two read one CASE, so they cannot drift;
 *   - a draft invoice and a paid one are not owed and do not appear, while an
 *     invoice raised against a name with no customer record keeps its own
 *     partner row rather than being folded into an "unknown" bucket;
 *   - the per-partner rows add up to the report's total, and the worst-aged
 *     partner is first;
 *   - the partner ledger's running balance walks from the opening balance to
 *     the closing one, a window that starts late carries the earlier movement
 *     as its opening balance rather than starting at zero, and the residuals
 *     come from the matching engine's own state;
 *   - a partner id from nowhere is a 404, a non-reconcilable account is a 400,
 *     and a Billing role is refused both reports.
 *
 *  Documents are inserted on the auth plane so their due dates sit exactly on
 *  the bucket boundaries; every figure is then read back through the API. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { AP_AGING_BUCKETS, type AgingReport, type PartnerLedgerReport } from '@salis/contract'
import { apAgingBucket } from '@salis/contract/rules'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
  await seedBoundaryInvoices()
}, 180_000)

afterAll(async () => {
  await harness?.close()
})

const API = '/api/v1'
/** A fixed as-of date, so "31 days past due" is the same number of days on
 *  every run whatever the clock says. */
const AS_OF = '2026-06-30'

function call(method: 'GET', url: string, bearer: string) {
  return harness.app.inject({ method, url: `${API}${url}`, headers: { authorization: `Bearer ${bearer}` } })
}

function post(url: string, bearer: string, body: unknown = {}, headers: Record<string, string> = {}) {
  return harness.app.inject({
    method: 'POST',
    url: `${API}${url}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json', ...headers },
    payload: body as Record<string, unknown>,
  })
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

async function report(side: 'receivable' | 'payable', asOf = AS_OF): Promise<AgingReport> {
  const res = await call('GET', `/accounting/reports/aging?side=${side}&asOf=${asOf}`, await harness.token('accountant'))
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as AgingReport
}

/** Days past due, as whole days before `AS_OF`. One invoice per boundary and
 *  one just past it, so an off-by-one in either the SQL or the rule shows up
 *  as a disagreement rather than as two matching mistakes. */
const BOUNDARIES = [0, 1, 30, 31, 60, 61, 90, 91] as const

function dueDateFor(daysPastDue: number): string {
  const asOf = Date.parse(`${AS_OF}T00:00:00Z`)
  return new Date(asOf - daysPastDue * 86_400_000).toISOString().slice(0, 10)
}

/** The invoices this test owns: one per boundary (unpaid, 100.00 each), plus a
 *  draft and a paid one that must not be aged, plus one with no customer
 *  record behind the name. Inserted rather than raised through the invoice
 *  routes because what is under test is the bucket arithmetic, and only a
 *  direct insert can place a due date exactly 31 days before a fixed as-of
 *  date. */
const MINE = 'F2-09-AGING'

async function seedBoundaryInvoices(): Promise<void> {
  const values = [
    ...BOUNDARIES.map((days) => ({
      code: `${MINE}-D${days}`,
      status: 'unpaid',
      dueDate: dueDateFor(days),
      total: 100_00,
      paid: 0,
      customerName: 'Aging Fixture Customer',
    })),
    /* Not owed: nobody has been billed yet. */
    { code: `${MINE}-DRAFT`, status: 'draft', dueDate: dueDateFor(45), total: 500_00, paid: 0, customerName: 'Aging Fixture Customer' },
    /* Nothing left to age. */
    { code: `${MINE}-PAID`, status: 'paid', dueDate: dueDateFor(45), total: 500_00, paid: 500_00, customerName: 'Aging Fixture Customer' },
    /* A walk-in: a name with no customer row behind it, 61 days late, so it
     * must surface as its own partner row and not be merged with another. */
    { code: `${MINE}-WALKIN`, status: 'overdue', dueDate: dueDateFor(61), total: 250_00, paid: 0, customerName: 'Aging Fixture Walk-in' },
    /* Part paid: the balance is what is aged, not the total. */
    { code: `${MINE}-PARTIAL`, status: 'partial', dueDate: dueDateFor(5), total: 400_00, paid: 150_00, customerName: 'Aging Fixture Customer' },
  ]

  for (const row of values) {
    await withAuthPlane(harness.handle.db, async (tx) => {
      await tx.execute(sql`
        insert into invoices (id, org_id, branch_id, code, customer_name, due_date, status,
                              subtotal_halalas, tax_halalas, total_halalas, paid_halalas)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${row.code}, ${row.customerName},
                ${row.dueDate}::date, ${row.status}, ${row.total}, 0, ${row.total}, ${row.paid})`)
    })
  }
}

interface OpenInvoice {
  code: string
  due_date: string
  balance: string | number
  customer_id: string | null
  customer_name: string
}

/** Every open invoice as the database holds it — the same predicate the report
 *  uses, read independently of it, so the expectation is not the report's own
 *  answer restated. */
async function openInvoices(): Promise<OpenInvoice[]> {
  return rows<OpenInvoice>(sql`
    select code, due_date::text as due_date, customer_id, customer_name,
           (total_halalas - paid_halalas - credit_applied_halalas) as balance
      from invoices
     where org_id = ${SEED.orgId}
       and deleted_at is null
       and status in ('unpaid', 'partial', 'overdue')`)
}

describe('the aging report, receivable side', () => {
  it('buckets every open invoice exactly where the contract rule puts it', async () => {
    const open = await openInvoices()
    expect(open.length, 'the fixture invoices must be in the report').toBeGreaterThanOrEqual(BOUNDARIES.length)

    const expected = new Map<string, { count: number; balance: number }>()
    for (const invoice of open) {
      const bucket = apAgingBucket(invoice.due_date, AS_OF)
      const cur = expected.get(bucket) ?? { count: 0, balance: 0 }
      expected.set(bucket, { count: cur.count + 1, balance: cur.balance + Number(invoice.balance) })
    }

    const aging = await report('receivable')
    expect(aging.asOf).toBe(AS_OF)
    for (const bucket of aging.buckets) {
      expect({ count: bucket.count, balance: bucket.balanceHalalas }, bucket.bucket).toEqual(
        expected.get(bucket.bucket) ?? { count: 0, balance: 0 },
      )
    }
    expect(aging.buckets.map((b) => b.bucket)).toEqual([...AP_AGING_BUCKETS])
    expect(aging.openCount).toBe(open.length)
    expect(aging.totalHalalas).toBe(open.reduce((sum, i) => sum + Number(i.balance), 0))
  })

  it('places each boundary invoice in its own bucket, one day either side', async () => {
    const aging = await report('receivable')
    /* The fixture's own invoices, by the bucket each day count must land in. */
    const landings: Record<number, string> = {
      0: 'current',
      1: 'd1_30',
      30: 'd1_30',
      31: 'd31_60',
      60: 'd31_60',
      61: 'd61_90',
      90: 'd61_90',
      91: 'd90_plus',
    }
    for (const days of BOUNDARIES) {
      expect(apAgingBucket(dueDateFor(days), AS_OF), `${days} days past due`).toBe(landings[days])
    }
    /* And the report carries at least the fixture's 100.00 in each of those
     * buckets, which is the SQL side of the same claim. */
    for (const bucket of new Set(Object.values(landings))) {
      const found = aging.buckets.find((b) => b.bucket === bucket)
      expect(found?.balanceHalalas, bucket).toBeGreaterThanOrEqual(100_00)
    }
  })

  it('ages the balance, not the total, and leaves draft and paid invoices out', async () => {
    const aging = await report('receivable')
    /* The part-paid invoice is 5 days past due with 250.00 left. */
    const current = aging.buckets.find((b) => b.bucket === 'd1_30')
    expect(current?.balanceHalalas).toBeGreaterThanOrEqual(250_00)

    const open = await openInvoices()
    expect(open.map((i) => i.code)).not.toContain(`${MINE}-DRAFT`)
    expect(open.map((i) => i.code)).not.toContain(`${MINE}-PAID`)
    expect(aging.totalHalalas).toBe(open.reduce((sum, i) => sum + Number(i.balance), 0))
  })

  it('keeps a walk-in its own partner row and adds the partners up to the total', async () => {
    const aging = await report('receivable')
    const walkIn = aging.partners.find((p) => p.partnerName === 'Aging Fixture Walk-in')
    expect(walkIn, 'the walk-in keeps its own row').toBeDefined()
    expect(walkIn?.partnerId).toBeNull()
    expect(walkIn?.totalHalalas).toBe(250_00)
    expect(walkIn?.buckets.find((b) => b.bucket === 'd61_90')?.balanceHalalas).toBe(250_00)

    const summed = aging.partners.reduce((sum, p) => sum + p.totalHalalas, 0)
    expect(summed).toBe(aging.totalHalalas)
    for (const partner of aging.partners) {
      expect(partner.buckets.reduce((sum, b) => sum + b.balanceHalalas, 0)).toBe(partner.totalHalalas)
    }
  })

  it('puts the worst-aged partner first', async () => {
    const aging = await report('receivable')
    const oldest = (row: AgingReport['partners'][number]) =>
      row.buckets.find((b) => b.bucket === 'd90_plus')?.balanceHalalas ?? 0
    const first = aging.partners[0]
    expect(first).toBeDefined()
    for (const partner of aging.partners.slice(1)) {
      expect(oldest(first!)).toBeGreaterThanOrEqual(oldest(partner))
    }
  })
})

describe('the aging report, payable side', () => {
  it('matches the payables summary to the halala, because both read one CASE', async () => {
    const accountant = await harness.token('accountant')
    const summaryRes = await call('GET', `/accounting/payables/summary?asOf=${AS_OF}`, accountant)
    expect(summaryRes.statusCode, summaryRes.body).toBe(200)
    const summary = summaryRes.json() as {
      buckets: { bucket: string; count: number; balanceHalalas: number }[]
      openCount: number
      outstandingHalalas: number
    }

    const aging = await report('payable')
    expect(aging.buckets).toEqual(summary.buckets)
    expect(aging.openCount).toBe(summary.openCount)
    expect(aging.totalHalalas).toBe(summary.outstandingHalalas)
  })
})

describe('the partner ledger', () => {
  let fixture: { id: string; lines: number } | null = null

  /** The partner this suite builds its own ledger for.
   *
   *  Built rather than discovered: a partner ledger needs posted lines on a
   *  reconcilable account that name a partner, and the only way to get those
   *  is the real path — a supplier bill, posted (Cr 2000 with the partner on
   *  the payable line), then part paid (Dr 2000 with the same partner). That
   *  also gives the one shape worth asserting on: a line the matching engine
   *  has partly settled beside one it has not. The manual journal-entry route
   *  cannot stand in: `journalEntryCreate` carries no partner. */
  async function partnerWithLines(): Promise<{ id: string; lines: number }> {
    if (fixture) return fixture
    const accountant = await harness.token('accountant')
    const owner = await harness.token('owner')

    const supplier = await post('/procurement/suppliers', owner, { name: 'Aging Fixture Supplier' })
    expect(supplier.statusCode, supplier.body).toBe(201)
    const supplierId = (supplier.json() as { _id: string })._id

    /* Two bills on different dates, so a window can start between them and
     * the opening balance has something to carry. */
    const bills: string[] = []
    for (const [index, billDate] of ['2025-02-01', '2025-03-01'].entries()) {
      const created = await post('/accounting/supplier-bills', accountant, {
        supplierId,
        supplierBillNumber: `AGING-FIXTURE-${index}-${Date.now()}`,
        billDate,
        dueDate: '2031-03-03',
        netHalalas: 100_000,
        vatHalalas: 0,
      })
      expect(created.statusCode, created.body).toBe(201)
      const bill = (created.json() as { _id: string })._id
      const posted = await post(`/accounting/supplier-bills/${bill}/post`, owner)
      expect(posted.statusCode, posted.body).toBe(200)
      bills.push(bill)
    }

    /* A part payment on the first bill: the payable line it matches is left
     * with a residual, and the payment's own line carries the partner too. */
    const paid = await post(
      `/accounting/supplier-bills/${bills[0]}/payments`,
      accountant,
      { amountHalalas: 40_000, method: 'Bank transfer' },
      { 'idempotency-key': `aging-fixture-pay-${crypto.randomUUID()}` },
    )
    expect(paid.statusCode, paid.body).toBe(201)

    const [partner] = await rows<{ id: string }>(sql`
      select id from partners where org_id = ${SEED.orgId} and supplier_id = ${supplierId} limit 1`)
    expect(partner, 'posting a supplier bill must create or find the supplier\'s partner').toBeDefined()

    const [counted] = await rows<{ lines: number }>(sql`
      select count(*)::int as lines
        from journal_lines l
        join journal_entries e on e.org_id = l.org_id and e.id = l.journal_entry_id
        join chart_of_accounts a on a.org_id = l.org_id and a.id = l.account_id
       where l.org_id = ${SEED.orgId}
         and l.partner_id = ${partner!.id}
         and l.deleted_at is null
         and e.deleted_at is null
         and e.status = 'posted'
         and a.reconcile`)
    expect(Number(counted?.lines ?? 0), 'the fixture must post reconcilable partner lines').toBeGreaterThan(1)
    fixture = { id: partner!.id, lines: Number(counted!.lines) }
    return fixture
  }

  async function ledger(query: string): Promise<PartnerLedgerReport> {
    const res = await call('GET', `/accounting/reports/partner-ledger?${query}`, await harness.token('accountant'))
    expect(res.statusCode, res.body).toBe(200)
    return res.json() as PartnerLedgerReport
  }

  it('walks the running balance from the opening balance to the closing one', async () => {
    const partner = await partnerWithLines()
    const report = await ledger(`partnerId=${partner.id}`)
    expect(report.partnerId).toBe(partner.id)
    expect(report.partnerName.length).toBeGreaterThan(0)
    expect(report.rows.length).toBe(partner.lines)
    /* With no `from`, nothing precedes the window. */
    expect(report.openingBalanceHalalas).toBe(0)

    let walked = report.openingBalanceHalalas
    for (const row of report.rows) {
      walked += row.debitHalalas - row.creditHalalas
      expect(row.balanceHalalas, row.entryCode).toBe(walked)
    }
    expect(report.closingBalanceHalalas).toBe(walked)
  })

  it('reads oldest first, and keeps that order stable between reads', async () => {
    const partner = await partnerWithLines()
    const first = await ledger(`partnerId=${partner.id}`)
    const second = await ledger(`partnerId=${partner.id}`)
    expect(second.rows.map((r) => r.lineId)).toEqual(first.rows.map((r) => r.lineId))
    for (let i = 1; i < first.rows.length; i += 1) {
      expect(first.rows[i]!.entryDate >= first.rows[i - 1]!.entryDate).toBe(true)
    }
  })

  it('carries earlier movement as the opening balance rather than starting at zero', async () => {
    const partner = await partnerWithLines()
    const whole = await ledger(`partnerId=${partner.id}`)
    expect(whole.rows.length, 'needs at least two dated lines to split').toBeGreaterThan(1)
    /* Split on the last row's date, so something precedes the window. */
    const cut = whole.rows[whole.rows.length - 1]!.entryDate
    const tail = await ledger(`partnerId=${partner.id}&from=${cut}`)
    const before = whole.rows.filter((r) => r.entryDate < cut)
    expect(tail.openingBalanceHalalas).toBe(
      before.reduce((sum, r) => sum + r.debitHalalas - r.creditHalalas, 0),
    )
    /* The window's own closing balance is still the whole ledger's, because
     * the opening balance put the earlier lines back. */
    expect(tail.closingBalanceHalalas).toBe(whole.closingBalanceHalalas)
    expect(tail.from).toBe(cut)
  })

  it('reads the residual from the matching engine, not from the amounts', async () => {
    const partner = await partnerWithLines()
    const report = await ledger(`partnerId=${partner.id}`)
    for (const row of report.rows) {
      const [state] = await rows<{ residual: string | number; matching: string | null }>(sql`
        select amount_residual_halalas as residual, matching_number as matching
          from journal_line_reconcile_state
         where org_id = ${SEED.orgId} and journal_line_id = ${row.lineId}`)
      expect(state, `line ${row.lineId} has reconcile state`).toBeDefined()
      expect(row.residualHalalas).toBe(Number(state!.residual))
      expect(row.matchingNumber).toBe(state!.matching)
    }
    expect(report.residualHalalas).toBe(report.rows.reduce((sum, r) => sum + r.residualHalalas, 0))
  })

  it('refuses a partner from nowhere, and an account that carries no partner position', async () => {
    const accountant = await harness.token('accountant')
    const missing = await call('GET', `/accounting/reports/partner-ledger?partnerId=${ulid()}`, accountant)
    expect(missing.statusCode).toBe(404)

    const [unreconciled] = await rows<{ id: string }>(sql`
      select id from chart_of_accounts
       where org_id = ${SEED.orgId} and deleted_at is null and not reconcile
       limit 1`)
    expect(unreconciled).toBeDefined()
    const partner = await partnerWithLines()
    const wrong = await call(
      'GET',
      `/accounting/reports/partner-ledger?partnerId=${partner.id}&accountId=${unreconciled!.id}`,
      accountant,
    )
    expect(wrong.statusCode, wrong.body).toBe(400)
  })

  it('refuses a from later than its to', async () => {
    const partner = await partnerWithLines()
    const res = await call(
      'GET',
      `/accounting/reports/partner-ledger?partnerId=${partner.id}&from=2026-06-30&to=2026-01-01`,
      await harness.token('accountant'),
    )
    expect(res.statusCode, res.body).toBe(400)
  })

  it('refuses a from, to or asOf that is not a real calendar day', async () => {
    const accountant = await harness.token('accountant')
    const partner = await partnerWithLines()
    /* `2026-02-30` has the right shape and is not a day. Reaching the report
     * it becomes a `::date` cast and the driver's error becomes a 500, where
     * the caller should get a 400 naming the field it got wrong. */
    for (const query of [`partnerId=${partner.id}&from=2026-02-30`, `partnerId=${partner.id}&to=2026-13-01`]) {
      const res = await call('GET', `/accounting/reports/partner-ledger?${query}`, accountant)
      expect(res.statusCode, `${query}: ${res.body}`).toBe(400)
    }
    const aged = await call('GET', '/accounting/reports/aging?side=payable&asOf=2026-02-30', accountant)
    expect(aged.statusCode, aged.body).toBe(400)
    /* And a real day on the same route still works, so the refusal is about
     * the date and not about the parameter. */
    const fine = await call('GET', '/accounting/reports/aging?side=payable&asOf=2026-02-28', accountant)
    expect(fine.statusCode, fine.body).toBe(200)
  })

  /* Last in this block on purpose: it posts one more line for the fixture
   * partner, which the row counts above are taken before. */
  it('includes lines that carry the legacy supplier id rather than the partner id', async () => {
    const partner = await partnerWithLines()
    const before = await ledger(`partnerId=${partner.id}`)

    /* The partner's back-reference. A line posted before F1-05 carries this
     * id, and `drizzle/0151` kept it on the posted line deliberately — a
     * posted line is frozen — making it the reader's job to resolve. */
    const [back] = await rows<{ supplier_id: string | null }>(sql`
      select supplier_id from partners where org_id = ${SEED.orgId} and id = ${partner.id}`)
    expect(back?.supplier_id, 'the fixture partner was created from a supplier').toBeTruthy()
    expect(back!.supplier_id, 'and that id is not the partner id').not.toBe(partner.id)

    const [payable] = await rows<{ id: string; code: string }>(sql`
      select id, code from chart_of_accounts
       where org_id = ${SEED.orgId} and deleted_at is null and reconcile and code = '2000' limit 1`)
    const [cash] = await rows<{ id: string; code: string }>(sql`
      select id, code from chart_of_accounts
       where org_id = ${SEED.orgId} and deleted_at is null and code = '1000' limit 1`)
    expect(payable, 'the seeded chart carries 2000').toBeDefined()
    expect(cash, 'the seeded chart carries 1000').toBeDefined()

    const entryId = ulid()
    const legacyLineId = ulid()
    const AMOUNT = 25_000
    await withAuthPlane(harness.handle.db, async (tx) => {
      /* Written directly because no route can produce it: the posting
       * gateway stamps the partner id, which is the whole point — these
       * lines predate it. Both legs go in one statement, because the
       * balance rule is a constraint trigger that fires at statement end. */
      await tx.execute(sql`
        insert into journal_entries (id, org_id, branch_id, code, entry_date, status, debit_halalas, credit_halalas)
        values (${entryId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${'JE-LEGACY-AGING-' + entryId.slice(-6)},
                '2025-01-15', 'draft', ${AMOUNT}, ${AMOUNT})`)
      await tx.execute(sql`
        insert into journal_lines (id, org_id, branch_id, journal_entry_id, account_id, account_code,
                                   debit_halalas, credit_halalas, sort, partner_id)
        values (${legacyLineId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${entryId}, ${payable!.id}, ${payable!.code},
                ${AMOUNT}, 0, 0, ${back!.supplier_id}),
               (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${entryId}, ${cash!.id}, ${cash!.code},
                0, ${AMOUNT}, 1, null)`)
      await tx.execute(sql`update journal_entries set status = 'posted' where id = ${entryId}`)
    })

    const after = await ledger(`partnerId=${partner.id}`)
    expect(after.rows.map((row) => row.lineId), 'the legacy line is the partner\'s movement').toContain(legacyLineId)
    /* A debit on a payable account: the balance moves by the amount, and the
     * closing balance is the one a settlement would later be judged against.
     * Before the fix this line was absent from the rows and from the opening
     * balance alike, so the closing balance was short by exactly it. */
    expect(after.closingBalanceHalalas).toBe(before.closingBalanceHalalas + AMOUNT)
    /* It is the oldest line, so it is first and the running balance starts
     * from it. */
    expect(after.rows[0]!.lineId).toBe(legacyLineId)
    expect(after.rows[0]!.balanceHalalas).toBe(AMOUNT)
    /* No matching state was written for it, which is what a line the engine
     * has never seen looks like — not an error. */
    expect(after.rows[0]!.residualHalalas).toBe(0)
  })
})

describe('who may read the two reports', () => {
  it('refuses a Billing role both, and lets an Auditor read them', async () => {
    const cashier = await harness.token('frontdesk')
    expect((await call('GET', `/accounting/reports/aging?side=receivable`, cashier)).statusCode).toBe(403)
    expect((await call('GET', `/accounting/reports/partner-ledger?partnerId=${ulid()}`, cashier)).statusCode).toBe(403)

    const auditor = await harness.token('manager')
    expect((await call('GET', `/accounting/reports/aging?side=payable`, auditor)).statusCode).toBe(200)
  })

  it('refuses a side it does not have', async () => {
    const res = await call('GET', '/accounting/reports/aging?side=sideways', await harness.token('accountant'))
    expect(res.statusCode, res.body).toBe(400)
  })
})
