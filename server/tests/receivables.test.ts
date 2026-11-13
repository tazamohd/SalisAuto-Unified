/** Receivables and payables as an accountant sees them — Phase 2 of
 *  docs/plans/FINANCE_ODOO_PARITY_PLAN.md, over HTTP against PostgreSQL.
 *
 *  What is pinned here:
 *
 *   - **payment terms** derive the existing `invoices.due_date`: the term is
 *     stored, the date is the contract's `dueDateFor` of the day the invoice is
 *     raised, re-terming a draft re-derives it, and an invoice with neither a
 *     date nor a term is refused;
 *   - **aging** returns the same five buckets on both sides, and the payables
 *     side of the new report is **identical** to what
 *     `GET /accounting/payables/summary` has always returned — which is the
 *     assertion that proves the computation was reused and not rewritten;
 *   - **the partner ledger** runs the same endpoint for a customer and a
 *     supplier, with a server-computed running balance that starts from a
 *     server-computed opening balance;
 *   - **allocation** splits one payment across several invoices, never
 *     recognises the cash twice (Dr 1000/Cr 2400 once, then Dr 2400/Cr 1100 per
 *     slice), leaves an unallocated balance that can be allocated later, is
 *     idempotent, and cannot over-allocate or allocate twice to one invoice;
 *   - **internal transfers** post one entry between two liquid accounts and
 *     refuse any account outside that block;
 *   - the authority split, and tenant isolation.
 *
 *  Every money and ledger figure is read back out of PostgreSQL on the auth
 *  plane, as `credit-notes.test.ts` and `supplier-bills.test.ts` do — not from
 *  the response the route produced.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { dueDateFor, PAYMENT_TERM_DAYS, AP_AGING_BUCKETS } from '@salis/contract'
import { apAgingBucket } from '@salis/contract/rules'
import { withAuthPlane } from '../src/auth/context'
import { CUSTOMER_ADVANCES_ACCOUNT } from '../src/routes/receivables'
import { ACCOUNT } from '../src/accounting/posting'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const API = '/api/v1'
const freshKey = (prefix: string) => `${prefix}-${crypto.randomUUID()}`

function inject(
  method: 'GET' | 'POST' | 'PATCH',
  url: string,
  bearer: string,
  body?: unknown,
  key?: string,
) {
  return harness.app.inject({
    method,
    url: `${API}${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(key === undefined ? {} : { 'idempotency-key': key }),
    },
    ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
  })
}

const post = (url: string, bearer: string, body: unknown = {}, key?: string) =>
  inject('POST', url, bearer, body, key)
const patch = (url: string, bearer: string, body: unknown) => inject('PATCH', url, bearer, body)
const get = (url: string, bearer: string) => inject('GET', url, bearer)

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

async function accountBalance(code: string): Promise<number> {
  const [row] = await rows<{ balance_halalas: string }>(
    sql`select balance_halalas from chart_of_accounts
         where code = ${code} and org_id = ${SEED.orgId} and deleted_at is null`,
  )
  return Number(row?.balance_halalas ?? 0)
}

async function invoiceRow(id: string) {
  const [row] = await rows<{
    status: string
    due_date: string
    payment_term: string | null
    total_halalas: string
    paid_halalas: string
  }>(sql`select status, due_date::text as due_date, payment_term, total_halalas, paid_halalas
           from invoices where id = ${id}`)
  return {
    status: row!.status,
    dueDate: row!.due_date,
    paymentTerm: row!.payment_term,
    total: Number(row!.total_halalas),
    paid: Number(row!.paid_halalas),
  }
}

/** Every journal line of every entry for a (source, sourceId), by account. */
async function linesFor(source: string, sourceId: string) {
  return rows<{ account_code: string; debit_halalas: string; credit_halalas: string }>(
    sql`select l.account_code, l.debit_halalas, l.credit_halalas
          from journal_lines l
          join journal_entries e on e.id = l.journal_entry_id
         where e.source = ${source} and e.source_id = ${sourceId}
           and e.deleted_at is null and l.deleted_at is null
         order by l.sort`,
  )
}

const LINES = [{ description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas: 100_000 }]

/** Riyadh's calendar date — the day a payment term starts running, and the
 *  same clock the route uses. */
function riyadhToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Riyadh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

/** A draft invoice. Returns its id and the wire row. */
async function draftInvoice(bearer: string, body: Record<string, unknown>) {
  const res = await post('/invoices', bearer, { customerName: 'Phase 2 Customer', lines: LINES, ...body }, freshKey('inv'))
  return { status: res.statusCode, body: res.json() as Record<string, unknown> }
}

/** An issued invoice, so it is a receivable. */
async function issuedInvoice(
  bearer: string,
  body: Record<string, unknown> = {},
): Promise<{ id: string; totalHalalas: number; code: string }> {
  const draft = await draftInvoice(bearer, { dueDate: '2026-12-31', ...body })
  expect(draft.status, JSON.stringify(draft.body)).toBe(201)
  const id = draft.body._id as string
  const issued = await post(`/invoices/${id}/issue`, bearer, {})
  expect(issued.statusCode, issued.body).toBe(200)
  const wire = issued.json() as { id: string; totalHalalas: number }
  return { id, totalHalalas: wire.totalHalalas, code: wire.id }
}

/* ======================================================= payment terms */

describe('payment terms derive the due date that already existed', () => {
  it('stores the term and derives the date from the day the invoice is raised', async () => {
    const owner = await harness.token('owner')
    const today = riyadhToday()
    for (const term of ['on_receipt', 'net_15', 'net_30'] as const) {
      const draft = await draftInvoice(owner, { paymentTerm: term })
      expect(draft.status, JSON.stringify(draft.body)).toBe(201)
      const db = await invoiceRow(draft.body._id as string)
      expect(db.paymentTerm).toBe(term)
      /* The contract's own derivation, not a number restated here: if
       * `PAYMENT_TERM_DAYS` ever changes, this follows it. */
      expect(db.dueDate).toBe(dueDateFor(today, term))
    }
    /* And the three terms really are 0, 15 and 30 days apart — otherwise the
     * assertion above would pass against any derivation at all. */
    expect(PAYMENT_TERM_DAYS).toEqual({ on_receipt: 0, net_15: 15, net_30: 30 })
  })

  it('a term sent with a due date wins; a date alone leaves the term null', async () => {
    const owner = await harness.token('owner')
    const both = await draftInvoice(owner, { paymentTerm: 'net_15', dueDate: '2030-01-01' })
    expect(both.status).toBe(201)
    const withTerm = await invoiceRow(both.body._id as string)
    expect(withTerm.dueDate).toBe(dueDateFor(riyadhToday(), 'net_15'))
    expect(withTerm.dueDate).not.toBe('2030-01-01')

    /* An invoice raised before Phase 2 looks exactly like this one: a date
     * somebody typed, and no claim about why. */
    const dateOnly = await draftInvoice(owner, { dueDate: '2030-01-01' })
    expect(dateOnly.status).toBe(201)
    const typed = await invoiceRow(dateOnly.body._id as string)
    expect(typed.dueDate).toBe('2030-01-01')
    expect(typed.paymentTerm).toBeNull()
  })

  it('re-terming a draft re-derives its due date', async () => {
    const owner = await harness.token('owner')
    const draft = await draftInvoice(owner, { dueDate: '2030-01-01' })
    const id = draft.body._id as string
    const res = await patch(`/invoices/${id}`, owner, { paymentTerm: 'net_30' })
    expect(res.statusCode, res.body).toBe(200)
    const db = await invoiceRow(id)
    expect(db.paymentTerm).toBe('net_30')
    expect(db.dueDate).toBe(dueDateFor(riyadhToday(), 'net_30'))
  })

  it('neither a due date nor a term is a 400 that names the field', async () => {
    const owner = await harness.token('owner')
    const res = await draftInvoice(owner, {})
    expect(res.status).toBe(400)
    expect((res.body as { error: { message: string; field?: string } }).error.message).toMatch(
      /due date, or a payment term/,
    )
  })

  it('a term the product does not offer is refused', async () => {
    const owner = await harness.token('owner')
    const res = await draftInvoice(owner, { paymentTerm: 'net_60' })
    expect(res.status).toBe(400)
  })
})

/* ============================================================== aging */

describe('aging: five buckets, both sides, server-computed', () => {
  it('returns the five contract buckets for each side', async () => {
    const accountant = await harness.token('accountant')
    const res = await get('/accounting/reports/aging', accountant)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as {
      asOf: string
      buckets: string[]
      receivable: { buckets: { bucket: string }[] }
      payable: { buckets: { bucket: string }[] }
    }
    expect(body.buckets).toEqual([...AP_AGING_BUCKETS])
    expect(body.receivable.buckets.map((b) => b.bucket)).toEqual([...AP_AGING_BUCKETS])
    expect(body.payable.buckets.map((b) => b.bucket)).toEqual([...AP_AGING_BUCKETS])
    expect(body.asOf).toBe(riyadhToday())
  })

  it('the payable side is identical to GET /accounting/payables/summary', async () => {
    /* This is the assertion that the AP computation was reused rather than
     * rewritten. `accounting/aging.ts` holds the one CASE both endpoints call,
     * so if a future change moved a boundary in one, this fails. */
    const accountant = await harness.token('accountant')
    const asOf = '2026-08-15'
    const report = (await get(`/accounting/reports/aging?side=payable&asOf=${asOf}`, accountant)).json() as {
      payable: {
        openCount: number
        outstandingHalalas: number
        overdueHalalas: number
        dueNext7DaysHalalas: number
        buckets: { bucket: string; count: number; balanceHalalas: number }[]
      }
      receivable: null
    }
    const summary = (await get(`/accounting/payables/summary?asOf=${asOf}`, accountant)).json() as {
      openCount: number
      outstandingHalalas: number
      overdueHalalas: number
      dueNext7DaysHalalas: number
      buckets: { bucket: string; count: number; balanceHalalas: number }[]
    }
    expect(report.receivable).toBeNull()
    expect(report.payable.openCount).toBe(summary.openCount)
    expect(report.payable.outstandingHalalas).toBe(summary.outstandingHalalas)
    expect(report.payable.overdueHalalas).toBe(summary.overdueHalalas)
    expect(report.payable.dueNext7DaysHalalas).toBe(summary.dueNext7DaysHalalas)
    expect(report.payable.buckets.map((b) => ({ ...b, balance: undefined }))).toEqual(
      summary.buckets.map((b) => ({ ...b, balance: undefined })),
    )
  })

  it('an issued invoice lands in the bucket the contract puts it in, and in the outstanding total', async () => {
    const owner = await harness.token('owner')
    const accountant = await harness.token('accountant')
    /* Due 45 days before the as-of date: `d31_60` by `apAgingBucket`. */
    const asOf = '2026-08-15'
    const dueDate = '2026-07-01'
    expect(apAgingBucket(dueDate, asOf)).toBe('d31_60')

    const before = (await get(`/accounting/reports/aging?side=receivable&asOf=${asOf}`, accountant)).json() as {
      receivable: { outstandingHalalas: number; buckets: { bucket: string; balanceHalalas: number }[] }
    }
    const bucketBefore =
      before.receivable.buckets.find((b) => b.bucket === 'd31_60')?.balanceHalalas ?? 0

    const invoice = await issuedInvoice(owner, { dueDate })
    const after = (await get(`/accounting/reports/aging?side=receivable&asOf=${asOf}`, accountant)).json() as {
      receivable: { outstandingHalalas: number; buckets: { bucket: string; balanceHalalas: number }[] }
    }
    expect(after.receivable.buckets.find((b) => b.bucket === 'd31_60')?.balanceHalalas).toBe(
      bucketBefore + invoice.totalHalalas,
    )
    expect(after.receivable.outstandingHalalas).toBe(
      before.receivable.outstandingHalalas + invoice.totalHalalas,
    )
  })

  it('a mistyped as-of date is a 400 naming the field, not a report about today', async () => {
    const accountant = await harness.token('accountant')
    const res = await get('/accounting/reports/aging?asOf=15-08-2026', accountant)
    expect(res.statusCode).toBe(400)
    expect(res.json().error.field).toBe('asOf')
  })

  it('a technician cannot read it', async () => {
    const res = await get('/accounting/reports/aging', await harness.token('technician'))
    expect(res.statusCode).toBe(403)
  })
})

/* ==================================================== partner ledger */

describe('partner ledger: one endpoint, both sides, server running balance', () => {
  async function seededCustomerId(): Promise<string> {
    const [row] = await rows<{ id: string }>(
      sql`select id from customers where org_id = ${SEED.orgId} and deleted_at is null order by id limit 1`,
    )
    return row!.id
  }

  it("a customer's statement carries a running balance that starts from the opening balance", async () => {
    const owner = await harness.token('owner')
    const accountant = await harness.token('accountant')
    const customerId = await seededCustomerId()
    const invoice = await issuedInvoice(owner, { customerId, dueDate: '2026-06-30' })

    const res = await get(
      `/accounting/reports/partner-ledger?partnerKind=customer&partnerId=${customerId}&from=2000-01-01&to=2099-12-31`,
      accountant,
    )
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as {
      partnerKind: string
      partnerName: string
      totals: { openingHalalas: number; chargedHalalas: number; settledHalalas: number; closingHalalas: number }
      rows: { kind: string; docCode: string | null; signedHalalas: number; balanceHalalas: number }[]
    }
    expect(body.partnerKind).toBe('customer')
    expect(body.partnerName).toBeTruthy()
    /* The invoice is a charge, positive, and it is in the list. */
    const line = body.rows.find((r) => r.docCode === invoice.code)
    expect(line, JSON.stringify(body.rows)).toBeTruthy()
    expect(line!.kind).toBe('invoice')
    expect(line!.signedHalalas).toBe(invoice.totalHalalas)

    /* The running balance is the opening balance plus every signed amount up
     * to and including each row — which is what the window function computes
     * and what a client summing a page could not. */
    let running = body.totals.openingHalalas
    for (const row of body.rows) {
      running += row.signedHalalas
      expect(row.balanceHalalas).toBe(running)
    }
    expect(body.totals.closingHalalas).toBe(
      body.totals.openingHalalas + body.totals.chargedHalalas - body.totals.settledHalalas,
    )
  })

  it('a payment against an invoice appears as a negative line and lowers the balance', async () => {
    const owner = await harness.token('owner')
    const accountant = await harness.token('accountant')
    const customerId = await seededCustomerId()
    const invoice = await issuedInvoice(owner, { customerId, dueDate: '2026-06-30' })
    const paid = await post(
      `/invoices/${invoice.id}/payments`,
      owner,
      { amountHalalas: 25_000, method: 'Cash' },
      freshKey('pay'),
    )
    expect(paid.statusCode, paid.body).toBe(201)

    const body = (
      await get(
        `/accounting/reports/partner-ledger?partnerKind=customer&partnerId=${customerId}&from=2000-01-01&to=2099-12-31`,
        accountant,
      )
    ).json() as { rows: { kind: string; signedHalalas: number }[] }
    const payments = body.rows.filter((r) => r.kind === 'payment' && r.signedHalalas === -25_000)
    expect(payments.length).toBeGreaterThanOrEqual(1)
  })

  it("a supplier's statement uses the same endpoint and the same sign convention", async () => {
    const accountant = await harness.token('accountant')
    const [supplier] = await rows<{ id: string }>(
      sql`select id from suppliers where org_id = ${SEED.orgId} and deleted_at is null order by id limit 1`,
    )
    const res = await get(
      `/accounting/reports/partner-ledger?partnerKind=supplier&partnerId=${supplier!.id}&from=2000-01-01&to=2099-12-31`,
      accountant,
    )
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as {
      partnerKind: string
      totals: { openingHalalas: number; closingHalalas: number }
      rows: { kind: string; signedHalalas: number; balanceHalalas: number }[]
    }
    expect(body.partnerKind).toBe('supplier')
    /* A bill is positive (we owe), a payment to them negative. */
    for (const row of body.rows) {
      if (row.kind === 'supplier_bill') expect(row.signedHalalas).toBeGreaterThan(0)
      if (row.kind === 'supplier_payment') expect(row.signedHalalas).toBeLessThan(0)
    }
  })

  it('a partner in another organization is a 404, not a 403', async () => {
    const accountant = await harness.token('accountant')
    const [other] = await rows<{ id: string }>(
      sql`select id from customers where org_id = ${SEED.otherOrgId} and deleted_at is null limit 1`,
    )
    if (!other) return
    const res = await get(
      `/accounting/reports/partner-ledger?partnerKind=customer&partnerId=${other.id}`,
      accountant,
    )
    expect(res.statusCode).toBe(404)
  })

  it('a missing partnerKind or partnerId is a 400 that names the field', async () => {
    const accountant = await harness.token('accountant')
    expect((await get('/accounting/reports/partner-ledger', accountant)).json().error.field).toBe('partnerKind')
    expect(
      (await get('/accounting/reports/partner-ledger?partnerKind=customer', accountant)).json().error.field,
    ).toBe('partnerId')
  })
})

/* ================================================= payment allocation */

describe('one payment settling several invoices', () => {
  it('recognises the cash once and moves it out of advances per slice', async () => {
    const owner = await harness.token('owner')
    const a = await issuedInvoice(owner, { dueDate: '2026-09-30' })
    const b = await issuedInvoice(owner, { dueDate: '2026-09-30' })

    const cashBefore = await accountBalance(ACCOUNT.cash)
    const arBefore = await accountBalance(ACCOUNT.accountsReceivable)

    const amount = a.totalHalalas + b.totalHalalas + 40_000
    const res = await post(
      '/accounting/customer-payments',
      owner,
      {
        customerName: 'Fleet payer',
        amountHalalas: amount,
        method: 'Bank transfer',
        allocations: [
          { invoiceId: a.id, amountHalalas: a.totalHalalas },
          { invoiceId: b.id, amountHalalas: b.totalHalalas },
        ],
      },
      freshKey('cpay'),
    )
    expect(res.statusCode, res.body).toBe(201)
    const body = res.json() as {
      payment: { _id: string; amountHalalas: number; allocatedHalalas: number; unallocatedHalalas: number; state: string }
      allocations: { invoiceId: string; amountHalalas: number }[]
    }
    expect(body.payment.amountHalalas).toBe(amount)
    expect(body.payment.allocatedHalalas).toBe(a.totalHalalas + b.totalHalalas)
    expect(body.payment.unallocatedHalalas).toBe(40_000)
    expect(body.payment.state).toBe('partially_allocated')
    expect(body.allocations).toHaveLength(2)

    /* Both invoices are paid, from the one writer of that figure. */
    expect((await invoiceRow(a.id)).status).toBe('paid')
    expect((await invoiceRow(b.id)).paid).toBe(b.totalHalalas)

    /* Cash moved ONCE, by the full amount received — not by the allocated
     * part and then again by each slice. */
    expect(await accountBalance(ACCOUNT.cash)).toBe(cashBefore + amount)
    /* Receivables fell by exactly what was allocated. */
    expect(await accountBalance(ACCOUNT.accountsReceivable)).toBe(
      arBefore - a.totalHalalas - b.totalHalalas,
    )
    /* 2400 holds precisely the money not yet applied. */
    expect(await accountBalance(CUSTOMER_ADVANCES_ACCOUNT.code)).toBe(40_000)

    /* The receipt entry is Dr 1000 / Cr 2400 for the whole amount. */
    const receipt = await linesFor('customer_payment', body.payment._id)
    expect(receipt).toHaveLength(2)
    const cashLine = receipt.find((l) => l.account_code === ACCOUNT.cash)
    const advanceLine = receipt.find((l) => l.account_code === CUSTOMER_ADVANCES_ACCOUNT.code)
    expect(Number(cashLine!.debit_halalas)).toBe(amount)
    expect(Number(advanceLine!.credit_halalas)).toBe(amount)
  })

  it('leaves an unallocated balance that can be allocated later, out of advances and not out of cash again', async () => {
    const owner = await harness.token('owner')
    const received = await post(
      '/accounting/customer-payments',
      owner,
      { customerName: 'On account', amountHalalas: 300_000, method: 'Bank transfer' },
      freshKey('cpay'),
    )
    expect(received.statusCode, received.body).toBe(201)
    const paymentId = (received.json() as { payment: { _id: string } }).payment._id
    expect((received.json() as { payment: { state: string } }).payment.state).toBe('unallocated')

    const invoice = await issuedInvoice(owner, { dueDate: '2026-09-30' })
    const cashBefore = await accountBalance(ACCOUNT.cash)
    const advancesBefore = await accountBalance(CUSTOMER_ADVANCES_ACCOUNT.code)
    const arBefore = await accountBalance(ACCOUNT.accountsReceivable)

    const slice = 50_000
    const res = await post(
      `/accounting/customer-payments/${paymentId}/allocations`,
      owner,
      { allocations: [{ invoiceId: invoice.id, amountHalalas: slice }] },
      freshKey('alloc'),
    )
    expect(res.statusCode, res.body).toBe(201)
    const after = (res.json() as { payment: { allocatedHalalas: number; unallocatedHalalas: number } }).payment
    expect(after.allocatedHalalas).toBe(slice)
    expect(after.unallocatedHalalas).toBe(250_000)

    /* No new cash: the money arrived earlier. */
    expect(await accountBalance(ACCOUNT.cash)).toBe(cashBefore)
    expect(await accountBalance(CUSTOMER_ADVANCES_ACCOUNT.code)).toBe(advancesBefore - slice)
    expect(await accountBalance(ACCOUNT.accountsReceivable)).toBe(arBefore - slice)
    expect((await invoiceRow(invoice.id)).paid).toBe(slice)
    expect((await invoiceRow(invoice.id)).status).toBe('partial')

    /* The allocation is linked to the settlement payment the one writer made. */
    const [link] = await rows<{ n: number }>(
      sql`select count(*)::int as n from payment_allocations
           where payment_id = ${paymentId} and invoice_id = ${invoice.id}
             and settlement_payment_id <> ${paymentId}`,
    )
    expect(Number(link!.n)).toBe(1)
  })

  it('allocating more than is left is refused, and nothing is written', async () => {
    const owner = await harness.token('owner')
    const received = await post(
      '/accounting/customer-payments',
      owner,
      { customerName: 'Small payer', amountHalalas: 10_000, method: 'Cash' },
      freshKey('cpay'),
    )
    const paymentId = (received.json() as { payment: { _id: string } }).payment._id
    const invoice = await issuedInvoice(owner, { dueDate: '2026-09-30' })
    const arBefore = await accountBalance(ACCOUNT.accountsReceivable)

    const res = await post(
      `/accounting/customer-payments/${paymentId}/allocations`,
      owner,
      { allocations: [{ invoiceId: invoice.id, amountHalalas: 10_001 }] },
      freshKey('alloc'),
    )
    expect(res.statusCode, res.body).toBe(422)
    expect(res.json().error.message).toMatch(/left to allocate/)
    expect(await accountBalance(ACCOUNT.accountsReceivable)).toBe(arBefore)
    expect((await invoiceRow(invoice.id)).paid).toBe(0)
  })

  it('the same invoice twice in one request is refused before anything moves', async () => {
    const owner = await harness.token('owner')
    const invoice = await issuedInvoice(owner, { dueDate: '2026-09-30' })
    const res = await post(
      '/accounting/customer-payments',
      owner,
      {
        customerName: 'Duplicate lines',
        amountHalalas: 200_000,
        method: 'Cash',
        allocations: [
          { invoiceId: invoice.id, amountHalalas: 1_000 },
          { invoiceId: invoice.id, amountHalalas: 2_000 },
        ],
      },
      freshKey('cpay'),
    )
    expect(res.statusCode, res.body).toBe(422)
    expect(res.json().error.message).toMatch(/listed twice/)
    expect((await invoiceRow(invoice.id)).paid).toBe(0)
  })

  it('a second allocation of the same payment to the same invoice is refused', async () => {
    const owner = await harness.token('owner')
    const invoice = await issuedInvoice(owner, { dueDate: '2026-09-30' })
    const received = await post(
      '/accounting/customer-payments',
      owner,
      {
        customerName: 'Twice over',
        amountHalalas: 200_000,
        method: 'Cash',
        allocations: [{ invoiceId: invoice.id, amountHalalas: 1_000 }],
      },
      freshKey('cpay'),
    )
    expect(received.statusCode, received.body).toBe(201)
    const paymentId = (received.json() as { payment: { _id: string } }).payment._id
    const paidAfterFirst = (await invoiceRow(invoice.id)).paid

    /* The unique index is the database's own guarantee; a double-click is a
     * conflict, not a doubled paid total. */
    const again = await post(
      `/accounting/customer-payments/${paymentId}/allocations`,
      owner,
      { allocations: [{ invoiceId: invoice.id, amountHalalas: 1_000 }] },
      freshKey('alloc'),
    )
    expect(again.statusCode).toBe(409)
    expect((await invoiceRow(invoice.id)).paid).toBe(paidAfterFirst)
  })

  it('the money move is idempotent: the same key replays the stored response', async () => {
    const owner = await harness.token('owner')
    const invoice = await issuedInvoice(owner, { dueDate: '2026-09-30' })
    const key = freshKey('cpay')
    const body = {
      customerName: 'Retrying client',
      amountHalalas: 120_000,
      method: 'Bank transfer',
      allocations: [{ invoiceId: invoice.id, amountHalalas: 20_000 }],
    }
    const first = await post('/accounting/customer-payments', owner, body, key)
    expect(first.statusCode, first.body).toBe(201)
    const second = await post('/accounting/customer-payments', owner, body, key)
    expect(second.statusCode).toBe(201)
    expect(second.json()).toEqual(first.json())
    /* One payment, one allocation, one receipt entry — not two of each. */
    const [counted] = await rows<{ n: number }>(
      sql`select count(*)::int as n from payment_allocations where invoice_id = ${invoice.id}`,
    )
    expect(Number(counted!.n)).toBe(1)
    expect((await invoiceRow(invoice.id)).paid).toBe(20_000)
  })

  it('without an Idempotency-Key it is a 400 that names the header', async () => {
    const owner = await harness.token('owner')
    const res = await post('/accounting/customer-payments', owner, {
      customerName: 'No key',
      amountHalalas: 1_000,
      method: 'Cash',
    })
    expect(res.statusCode).toBe(400)
    expect(res.json().error.field).toBe('Idempotency-Key')
  })

  it('the unallocated queue reports a server total, and a technician cannot read it', async () => {
    const owner = await harness.token('owner')
    await post(
      '/accounting/customer-payments',
      owner,
      { customerName: 'Queue payer', amountHalalas: 77_000, method: 'Cash' },
      freshKey('cpay'),
    )
    const res = await get('/accounting/customer-payments', await harness.token('accountant'))
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as { openCount: number; unallocatedHalalas: number; rows: unknown[] }
    expect(body.openCount).toBeGreaterThanOrEqual(1)
    /* The aggregate is the server's, over every open payment — so it is at
     * least the one just taken and matches the database. */
    const [db] = await rows<{ total: string }>(
      sql`select coalesce(sum(amount_halalas - allocated_halalas), 0)::bigint as total
            from payments
           where org_id = ${SEED.orgId} and deleted_at is null and invoice_id is null
             and allocated_halalas < amount_halalas`,
    )
    expect(body.unallocatedHalalas).toBe(Number(db!.total))

    expect((await get('/accounting/customer-payments', await harness.token('technician'))).statusCode).toBe(403)
  })

  it("one customer's money cannot settle another customer's invoice", async () => {
    const owner = await harness.token('owner')
    const [a, b] = await rows<{ id: string }>(
      sql`select id from customers where org_id = ${SEED.orgId} and deleted_at is null order by id limit 2`,
    )
    /* An invoice belonging to the SECOND customer... */
    const theirs = await issuedInvoice(owner, { customerId: b!.id, dueDate: '2026-09-30' })
    /* ...and money received from the FIRST. */
    const res = await post(
      '/accounting/customer-payments',
      owner,
      {
        customerId: a!.id,
        customerName: 'Wrong customer',
        amountHalalas: 200_000,
        method: 'Cash',
        allocations: [{ invoiceId: theirs.id, amountHalalas: 1_000 }],
      },
      freshKey('cpay'),
    )
    expect(res.statusCode, res.body).toBe(422)
    expect(res.json().error.message).toMatch(/not an invoice of the customer/)
    expect((await invoiceRow(theirs.id)).paid).toBe(0)
  })

  it('a walk-in payment, with no customer row behind it, may still be allocated', async () => {
    const owner = await harness.token('owner')
    const [some] = await rows<{ id: string }>(
      sql`select id from customers where org_id = ${SEED.orgId} and deleted_at is null order by id limit 1`,
    )
    const invoice = await issuedInvoice(owner, { customerId: some!.id, dueDate: '2026-09-30' })
    /* No `customerId` on the payment: there is nothing to compare, and the
     * invoice's own balance check is the control. */
    const res = await post(
      '/accounting/customer-payments',
      owner,
      {
        customerName: 'Walk-in payer',
        amountHalalas: 5_000,
        method: 'Cash',
        allocations: [{ invoiceId: invoice.id, amountHalalas: 5_000 }],
      },
      freshKey('cpay'),
    )
    expect(res.statusCode, res.body).toBe(201)
    expect((await invoiceRow(invoice.id)).paid).toBe(5_000)
  })

  it('a future-dated payment is refused', async () => {
    const owner = await harness.token('owner')
    const res = await post(
      '/accounting/customer-payments',
      owner,
      { customerName: 'Tomorrow', amountHalalas: 1_000, method: 'Cash', receivedOn: '2099-01-01' },
      freshKey('cpay'),
    )
    expect(res.statusCode).toBe(422)
    expect(res.json().error.field).toBe('receivedOn')
  })
})

/* ================================================== internal transfers */

describe('internal transfers between cash and bank', () => {
  /** A second liquid account. Out of the box the chart has only 1000, which is
   *  the honest starting point — Phase 1 made the chart writable so an
   *  organization can open its own bank account, and this is that. */
  async function bankAccount(): Promise<string> {
    const owner = await harness.token('owner')
    const existing = await get('/accounting/internal-transfers', owner)
    const accounts = (existing.json() as { accounts: { code: string }[] }).accounts
    const found = accounts.find((a) => a.code !== ACCOUNT.cash)
    if (found) return found.code
    /* The accountant, not the owner: `POST /accounting/coa` is `accounting:c`
     * (Phase 1), and the matrix gives the owner `vax` with no `c`. */
    /* `accountType`, not `type`: F1-01 replaced the five-class field with
     * Odoo's technical type and derives the class from it in
     * `chart_of_accounts_sync_class()` (drizzle/0147). `asset_cash` is
     * "Bank and Cash" — the same type 0147 backfills onto 1000 — which is
     * what puts this account in the liquid-funds block a transfer needs. */
    const created = await post('/accounting/coa', await harness.token('accountant'), {
      code: '1010',
      name: 'Bank — current account',
      accountType: 'asset_cash',
    })
    expect(created.statusCode, created.body).toBe(201)
    return '1010'
  }

  it('posts one entry: debit where the money went, credit where it came from', async () => {
    const owner = await harness.token('owner')
    const bank = await bankAccount()
    const cashBefore = await accountBalance(ACCOUNT.cash)
    const bankBefore = await accountBalance(bank)

    const res = await post(
      '/accounting/internal-transfers',
      owner,
      {
        fromAccountCode: ACCOUNT.cash,
        toAccountCode: bank,
        amountHalalas: 150_000,
        reference: 'TILL-CLOSE-1',
      },
      freshKey('xfer'),
    )
    expect(res.statusCode, res.body).toBe(201)
    const body = res.json() as { _id: string; code: string; journalEntryId: string }
    expect(body.code).toMatch(/^XFER-\d{4}-\d{4}$/)

    expect(await accountBalance(ACCOUNT.cash)).toBe(cashBefore - 150_000)
    expect(await accountBalance(bank)).toBe(bankBefore + 150_000)

    const lines = await linesFor('internal_transfer', body._id)
    expect(lines).toHaveLength(2)
    expect(Number(lines.find((l) => l.account_code === bank)!.debit_halalas)).toBe(150_000)
    expect(Number(lines.find((l) => l.account_code === ACCOUNT.cash)!.credit_halalas)).toBe(150_000)

    /* One transfer per entry, in both directions. */
    const [linked] = await rows<{ n: number }>(
      sql`select count(*)::int as n from internal_transfers
           where id = ${body._id} and journal_entry_id = ${body.journalEntryId}`,
    )
    expect(Number(linked!.n)).toBe(1)
  })

  it('an account outside the liquid-funds block is refused, and the refusal names the range', async () => {
    const owner = await harness.token('owner')
    const bank = await bankAccount()
    const res = await post(
      '/accounting/internal-transfers',
      owner,
      { fromAccountCode: ACCOUNT.revenue, toAccountCode: bank, amountHalalas: 1_000 },
      freshKey('xfer'),
    )
    expect(res.statusCode, res.body).toBe(422)
    expect(res.json().error.field).toBe('fromAccountCode')
    expect(res.json().error.message).toMatch(/1000–1099/)
  })

  it('a transfer to the same account is refused by the schema', async () => {
    const owner = await harness.token('owner')
    const res = await post(
      '/accounting/internal-transfers',
      owner,
      { fromAccountCode: ACCOUNT.cash, toAccountCode: ACCOUNT.cash, amountHalalas: 1_000 },
      freshKey('xfer'),
    )
    expect(res.statusCode).toBe(400)
  })

  it('a retry with the same key posts once', async () => {
    const owner = await harness.token('owner')
    const bank = await bankAccount()
    const key = freshKey('xfer')
    const body = { fromAccountCode: bank, toAccountCode: ACCOUNT.cash, amountHalalas: 20_000 }
    const cashBefore = await accountBalance(ACCOUNT.cash)
    const first = await post('/accounting/internal-transfers', owner, body, key)
    expect(first.statusCode, first.body).toBe(201)
    const second = await post('/accounting/internal-transfers', owner, body, key)
    expect(second.statusCode).toBe(201)
    expect(second.json()).toEqual(first.json())
    expect(await accountBalance(ACCOUNT.cash)).toBe(cashBefore + 20_000)
  })

  it('a technician may neither list nor post one', async () => {
    const tech = await harness.token('technician')
    expect((await get('/accounting/internal-transfers', tech)).statusCode).toBe(403)
    const res = await post(
      '/accounting/internal-transfers',
      tech,
      { fromAccountCode: ACCOUNT.cash, toAccountCode: '1010', amountHalalas: 100 },
      freshKey('xfer'),
    )
    expect(res.statusCode).toBe(403)
  })
})
