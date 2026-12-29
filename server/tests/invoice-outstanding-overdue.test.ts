/** 1.11.1 — the overdue and outstanding figures, through the real invoice
 *  lifecycle. PR #509 proved the balance sheet identity
 *  (`finance-statements-accounting-equation.test.ts`); PR #557 added what is
 *  owed and what is late to `GET /invoices/summary`.
 *
 *  The summary publishes five figures about money not yet collected:
 *
 *   - `outstandingHalalas` — what was billed and is not settled, leaving out
 *     the statuses that are not a sale (draft, pending clearance, rejected,
 *     cancelled);
 *   - `payableCount` / `payableOutstandingHalalas` — the invoices that can
 *     still be paid (unpaid, partial, overdue) and what they still owe;
 *   - `overdueCount` / `overdueHalalas` — the payable invoices whose due date
 *     has passed, by the shared contract rule (`isInvoiceOverdue`), and what
 *     those still owe.
 *
 *  PR #557's `invoice-overdue-summary.test.ts` pinned the rules against the
 *  invoice list, but wrote `partial` straight to the row with nothing paid, so
 *  a partly paid invoice still carried its full total as its balance. These
 *  cases take every invoice through the routes — create, issue, pay, credit,
 *  cancel — and check the server's exact figures, in halalas, for an invoice
 *  not yet due, one due today, one past its due date, a part payment before
 *  and after the due date, a full payment, a partial credit, a full credit,
 *  and a draft and a cancelled draft left out.
 *
 *  One step is not a route: letting time go by. An invoice cannot be raised or
 *  issued with a due date already behind it (`checkInvoiceDueDate`), so a late
 *  one here is billed due today and its due date then moved back.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { INVOICE_NON_SALE_STATUSES, INVOICE_PAYABLE_STATUSES } from '@salis/contract'
import { workshopToday } from '@salis/contract/rules'
import { withAuthPlane } from '../src/auth/context'
import { startHarness, type Harness } from './harness'
import { client, expectStatus, idemKey } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

/** Net 10,000 halalas + 15% VAT (1,500) = 11,500 halalas. */
const LINES = [{ description: 'Diagnostic labour', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }]
const TOTAL = 11_500

/** Four brake pads at 2,500 net each: 10,000 net, 1,500 VAT, 11,500 total. A
 *  credit of one pad is exactly 2,500 + 375 = 2,875 halalas. */
const FOUR_PADS = [{ description: 'Brake pads', kind: 'part', qty: 4, unitPriceHalalas: 2_500 }]
const ONE_PAD = 2_875

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/** A day counted from today in Riyadh, the seeded organization's calendar. */
function dayFromToday(days: number): string {
  const date = new Date(`${workshopToday()}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

interface Invoice {
  _id: string
  status: string
  dueDate: string | null
  totalHalalas: number
  paidHalalas: number
  creditedHalalas: number
  creditAppliedHalalas: number
  balanceHalalas: number
}

interface Summary {
  count: number
  invoicedHalalas: number
  outstandingHalalas: number
  payableCount: number
  payableOutstandingHalalas: number
  overdueCount: number
  overdueHalalas: number
  excludedStatuses: string[]
  byStatus: { status: string; count: number; invoicedHalalas: number; outstandingHalalas: number }[]
}

interface Figures {
  outstandingHalalas: number
  payableCount: number
  payableOutstandingHalalas: number
  overdueCount: number
  overdueHalalas: number
}

/** Nothing added to, or taken from, the owed and late figures. */
const NOTHING: Figures = {
  outstandingHalalas: 0,
  payableCount: 0,
  payableOutstandingHalalas: 0,
  overdueCount: 0,
  overdueHalalas: 0,
}

async function createDraft(dueDate: string, lines: unknown[] = LINES): Promise<Invoice> {
  const created = await api('accountant').post(
    '/api/v1/invoices',
    undefined,
    { customerName: `Owed and late ${dueDate}`, dueDate, lines },
    { headers: { 'idempotency-key': idemKey('ol') } },
  )
  const row = expectStatus(created, 201) as Invoice
  expect(row.status).toBe('draft')
  expect(row.totalHalalas).toBe(TOTAL)
  return row
}

async function issue(row: Invoice): Promise<Invoice> {
  return expectStatus(await api('accountant').post('/api/v1/invoices/:id/issue', { id: row._id }), 200) as Invoice
}

/** The same invoice once its due date is `days` from today (negative: behind it). */
async function aged(row: Invoice, days: number): Promise<Invoice> {
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`update invoices set due_date = ${dayFromToday(days)} where id = ${row._id}`),
  )
  return readInvoice(row)
}

/** An invoice issued on time, whose due date has since gone by. */
async function issuedAndAged(days: number, lines: unknown[] = LINES): Promise<Invoice> {
  return aged(await issue(await createDraft(dayFromToday(0), lines)), days)
}

async function pay(row: Invoice, amountHalalas: number): Promise<Invoice> {
  const res = await api('accountant').post(
    '/api/v1/invoices/:id/payments',
    { id: row._id },
    { amountHalalas, method: 'Cash' },
    { headers: { 'idempotency-key': idemKey('olp') } },
  )
  return (expectStatus(res, 201) as { invoice: Invoice }).invoice
}

async function readInvoice(row: Invoice): Promise<Invoice> {
  return expectStatus(await api('accountant').get('/api/v1/invoices/:id', { id: row._id }), 200) as Invoice
}

async function credit(row: Invoice, body: Record<string, unknown>): Promise<{ _id: string; totalHalalas: number }> {
  const created = await api('accountant').post(
    '/api/v1/invoices/:id/credit-notes',
    { id: row._id },
    { reasonCode: 'returned', reason: 'Credit raised in the owed-and-late test', ...body },
  )
  const cn = expectStatus(created, 201) as { _id: string; totalHalalas: number }
  expectStatus(await api('accountant').post('/api/v1/credit-notes/:id/issue', { id: cn._id }), 200)
  return cn
}

async function summary(query?: Record<string, string>): Promise<Summary> {
  const res = await api('accountant').get('/api/v1/invoices/summary', undefined, query ? { query } : undefined)
  return expectStatus(res, 200) as Summary
}

function figures(s: Summary): Figures {
  return {
    outstandingHalalas: s.outstandingHalalas,
    payableCount: s.payableCount,
    payableOutstandingHalalas: s.payableOutstandingHalalas,
    overdueCount: s.overdueCount,
    overdueHalalas: s.overdueHalalas,
  }
}

/** What one step added to, or took from, each figure. */
function delta(before: Summary, after: Summary): Figures {
  const a = figures(before)
  const b = figures(after)
  return {
    outstandingHalalas: b.outstandingHalalas - a.outstandingHalalas,
    payableCount: b.payableCount - a.payableCount,
    payableOutstandingHalalas: b.payableOutstandingHalalas - a.payableOutstandingHalalas,
    overdueCount: b.overdueCount - a.overdueCount,
    overdueHalalas: b.overdueHalalas - a.overdueHalalas,
  }
}

describe('GET /invoices/summary — what is owed (outstanding) and what is late (overdue), by the figure (1.11.1)', () => {
  it('leaves a draft out of what is owed and what is late, however old its due date', async () => {
    const before = await summary()
    const row = await aged(await createDraft(dayFromToday(0)), -10)
    expect(row.balanceHalalas).toBe(TOTAL)

    const afterDraft = await summary()
    expect(delta(before, afterDraft)).toEqual(NOTHING)
    /* The split still lists the draft and what it would owe — the headline
     * leaves it out because it is not a sale, not because the row is lost. */
    const draftOutstanding = (s: Summary) =>
      s.byStatus.find((r) => r.status === 'draft')?.outstandingHalalas ?? 0
    expect(draftOutstanding(afterDraft) - draftOutstanding(before)).toBe(TOTAL)

    const cancelled = await api('accountant').patch('/api/v1/invoices/:id', { id: row._id }, { status: 'cancelled' })
    expect((expectStatus(cancelled, 200) as Invoice).status).toBe('cancelled')
    expect(delta(before, await summary())).toEqual(NOTHING)
  })

  it('counts an issued invoice not yet due as owed in full, and not late', async () => {
    const before = await summary()
    const row = await issue(await createDraft(dayFromToday(5)))
    expect(row).toMatchObject({ status: 'unpaid', totalHalalas: TOTAL, paidHalalas: 0, balanceHalalas: TOTAL })
    expect(delta(before, await summary())).toEqual({
      outstandingHalalas: TOTAL,
      payableCount: 1,
      payableOutstandingHalalas: TOTAL,
      overdueCount: 0,
      overdueHalalas: 0,
    })
  })

  it('is owed but not late on its due date, and late from the day after', async () => {
    const before = await summary()
    const dueToday = await issue(await createDraft(dayFromToday(0)))
    expect(dueToday).toMatchObject({ status: 'unpaid', balanceHalalas: TOTAL })
    expect(delta(before, await summary())).toEqual({
      outstandingHalalas: TOTAL,
      payableCount: 1,
      payableOutstandingHalalas: TOTAL,
      overdueCount: 0,
      overdueHalalas: 0,
    })

    const mid = await summary()
    const dueYesterday = await issuedAndAged(-1)
    expect(dueYesterday).toMatchObject({ status: 'unpaid', balanceHalalas: TOTAL })
    expect(delta(mid, await summary())).toEqual({
      outstandingHalalas: TOTAL,
      payableCount: 1,
      payableOutstandingHalalas: TOTAL,
      overdueCount: 1,
      overdueHalalas: TOTAL,
    })
  })

  it('owes only the remainder after a part payment, and none of it is late before the due date', async () => {
    const before = await summary()
    const row = await issue(await createDraft(dayFromToday(6)))
    const paid = await pay(row, 4_000)
    expect(paid).toMatchObject({ status: 'partial', paidHalalas: 4_000, balanceHalalas: TOTAL - 4_000 })
    expect(delta(before, await summary())).toEqual({
      outstandingHalalas: TOTAL - 4_000,
      payableCount: 1,
      payableOutstandingHalalas: TOTAL - 4_000,
      overdueCount: 0,
      overdueHalalas: 0,
    })
  })

  it('counts only the remainder of a partly paid invoice as late once the due date has passed', async () => {
    const before = await summary()
    const row = await issuedAndAged(-2)
    const mid = await summary()
    /* Unpaid and past due: the whole total is late. */
    expect(delta(before, mid)).toEqual({
      outstandingHalalas: TOTAL,
      payableCount: 1,
      payableOutstandingHalalas: TOTAL,
      overdueCount: 1,
      overdueHalalas: TOTAL,
    })

    const paid = await pay(row, 4_000)
    expect(paid).toMatchObject({ status: 'partial', paidHalalas: 4_000, balanceHalalas: 7_500 })
    const after = await summary()
    /* The payment lowers what is owed and what is late by exactly the money
     * received; the invoice stays owed and stays late for its remainder. */
    expect(delta(mid, after)).toEqual({
      outstandingHalalas: -4_000,
      payableCount: 0,
      payableOutstandingHalalas: -4_000,
      overdueCount: 0,
      overdueHalalas: -4_000,
    })
    expect(delta(before, after)).toEqual({
      outstandingHalalas: 7_500,
      payableCount: 1,
      payableOutstandingHalalas: 7_500,
      overdueCount: 1,
      overdueHalalas: 7_500,
    })
  })

  it('removes an invoice from what is owed and what is late once it is paid in full', async () => {
    const before = await summary()
    const row = await issuedAndAged(-3)
    const mid = await summary()
    expect(delta(before, mid)).toEqual({
      outstandingHalalas: TOTAL,
      payableCount: 1,
      payableOutstandingHalalas: TOTAL,
      overdueCount: 1,
      overdueHalalas: TOTAL,
    })

    const paid = await pay(row, TOTAL)
    expect(paid).toMatchObject({ status: 'paid', paidHalalas: TOTAL, balanceHalalas: 0 })
    expect(delta(mid, await summary())).toEqual({
      outstandingHalalas: -TOTAL,
      payableCount: -1,
      payableOutstandingHalalas: -TOTAL,
      overdueCount: -1,
      overdueHalalas: -TOTAL,
    })
    expect(delta(before, await summary())).toEqual(NOTHING)
  })

  it('lowers what is owed and what is late by a credit note, with no payment made', async () => {
    const before = await summary()
    const row = await issuedAndAged(-4, FOUR_PADS)
    const mid = await summary()
    expect(delta(before, mid)).toEqual({
      outstandingHalalas: TOTAL,
      payableCount: 1,
      payableOutstandingHalalas: TOTAL,
      overdueCount: 1,
      overdueHalalas: TOTAL,
    })

    const invoiceLines = expectStatus(
      await api('accountant').get('/api/v1/invoices/:id/lines', { id: row._id }),
      200,
    ) as { rows: { _id: string }[] }
    expect(invoiceLines.rows).toHaveLength(1)
    const cn = await credit(row, { lines: [{ invoiceLineId: invoiceLines.rows[0]!._id, qty: 1 }] })
    expect(cn.totalHalalas).toBe(ONE_PAD)

    const credited = await readInvoice(row)
    expect(credited).toMatchObject({
      status: 'unpaid',
      creditedHalalas: ONE_PAD,
      creditAppliedHalalas: ONE_PAD,
      paidHalalas: 0,
      balanceHalalas: TOTAL - ONE_PAD,
    })

    const after = await summary()
    expect(delta(mid, after)).toEqual({
      outstandingHalalas: -ONE_PAD,
      payableCount: 0,
      payableOutstandingHalalas: -ONE_PAD,
      overdueCount: 0,
      overdueHalalas: -ONE_PAD,
    })
    expect(delta(before, after)).toEqual({
      outstandingHalalas: TOTAL - ONE_PAD,
      payableCount: 1,
      payableOutstandingHalalas: TOTAL - ONE_PAD,
      overdueCount: 1,
      overdueHalalas: TOTAL - ONE_PAD,
    })
  })

  it('removes a fully credited invoice from what is owed and what is late', async () => {
    const before = await summary()
    const row = await issuedAndAged(-5)
    const mid = await summary()
    expect(delta(before, mid)).toEqual({
      outstandingHalalas: TOTAL,
      payableCount: 1,
      payableOutstandingHalalas: TOTAL,
      overdueCount: 1,
      overdueHalalas: TOTAL,
    })

    const cn = await credit(row, { reasonCode: 'cancellation', reason: 'Supply cancelled' })
    expect(cn.totalHalalas).toBe(TOTAL)
    expect(await readInvoice(row)).toMatchObject({ status: 'credited', creditedHalalas: TOTAL, balanceHalalas: 0 })
    expect(delta(before, await summary())).toEqual(NOTHING)
  })

  it('reports the same figures from the rollup and the live aggregate, and the split adds up', async () => {
    const rollup = await summary()
    const live = await summary({ from: '1970-01-01' })
    expect(figures(live)).toEqual(figures(rollup))

    const nonSale = new Set<string>(INVOICE_NON_SALE_STATUSES)
    const payable = new Set<string>(INVOICE_PAYABLE_STATUSES)
    expect(rollup.excludedStatuses).toEqual([...INVOICE_NON_SALE_STATUSES])
    const split = (keep: (status: string) => boolean) =>
      rollup.byStatus.filter((row) => keep(row.status)).reduce((sum, row) => sum + row.outstandingHalalas, 0)
    expect(rollup.outstandingHalalas).toBe(split((status) => !nonSale.has(status)))
    expect(rollup.payableOutstandingHalalas).toBe(split((status) => payable.has(status)))
    expect(rollup.overdueHalalas).toBeLessThanOrEqual(rollup.payableOutstandingHalalas)
    expect(rollup.payableOutstandingHalalas).toBeLessThanOrEqual(rollup.outstandingHalalas)
  })
})
