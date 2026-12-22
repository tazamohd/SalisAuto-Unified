/** The finance summary's payable and overdue figures — one rule, counted on
 *  the server (tasks 1.1.2 and 1.2.1).
 *
 *  The overdue question used to have two answers: the invoice row's stored
 *  `overdue` status, and the due date. The stored status is written by an
 *  ageing job that does not exist, so an invoice that passed its due date
 *  last night was still `unpaid` and the dashboard said it was not late on
 *  the day it was.
 *
 *  These tests pin the one rule the contract now holds (`isInvoiceOverdue`):
 *  the due date has passed, and the invoice can still be paid. The summary is
 *  checked against the same rule applied to the rows it aggregates, so the
 *  server's count and the screen's badge cannot drift, and against the
 *  payable set (`INVOICE_PAYABLE_STATUSES`) that says what money is still
 *  owed.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { INVOICE_PAYABLE_STATUSES } from '@salis/contract'
import { isInvoiceOverdue, riyadhToday } from '@salis/contract/rules'
import { SEED, startHarness, type Harness } from './harness'
import { client, expectStatus, idemKey } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>
let admin: ReturnType<typeof postgres>

const LINES = [{ description: 'Diagnostic labour', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }]

interface InvoiceRow {
  _id: string
  status: string
  dueDate: string | null
  totalHalalas: number
  paidHalalas: number
  creditAppliedHalalas: number
  balanceHalalas: number
}

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
  admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
}, 120_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await harness?.close()
})

/**
 * A day relative to today, counted in the workshop's own calendar.
 *
 *  Not the browser's: Riyadh is three hours ahead of UTC, so between nine in
 *  the evening and midnight here the two calendars name different days, and
 *  that is exactly when a bill is judged a day late or a day early.
 */
function daysAgo(days: number): string {
  const date = new Date(`${riyadhToday()}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/**
 * A draft invoice with a due date and a status.
 *
 * The status is written straight to the row: the lifecycle is enforced in the
 * application, and these cases need a row the application will not produce —
 * an invoice that is overdue without an ageing job having run, for one.
 */
async function invoiceWith(dueDate: string, status: string, customerName: string): Promise<InvoiceRow> {
  const created = await api('accountant').post(
    '/api/v1/invoices',
    undefined,
    { customerName, dueDate, lines: LINES },
    { headers: { 'idempotency-key': idemKey('od') } },
  )
  const draft = expectStatus(created, 201) as InvoiceRow
  await admin`update invoices set status = ${status} where id = ${draft._id}`
  return { ...draft, status }
}

/** Every invoice the caller can see, as the list endpoint presents it. */
async function allInvoices(): Promise<InvoiceRow[]> {
  const res = await api('accountant').get('/api/v1/invoices', undefined, { query: { pageSize: 200 } })
  const rows = expectStatus(res, 200) as { rows: InvoiceRow[] }
  return rows.rows
}

interface Summary {
  payableCount: number
  payableOutstandingHalalas: number
  overdueCount: number
  overdueHalalas: number
}

async function summary(): Promise<Summary> {
  const res = await api('accountant').get('/api/v1/invoices/summary')
  return expectStatus(res, 200) as Summary
}

/** The payable set, and the part of it the shared rule calls late. */
function expected(rows: InvoiceRow[], today: string): { payable: InvoiceRow[]; overdue: InvoiceRow[] } {
  const payable = rows.filter((row) => (INVOICE_PAYABLE_STATUSES as readonly string[]).includes(row.status))
  const overdue = payable.filter((row) => isInvoiceOverdue({ dueDate: row.dueDate, status: row.status, today }))
  return { payable, overdue }
}

describe('GET /invoices/summary — the payable set and the overdue rule (1.1.2, 1.2.1)', () => {
  it('counts what is still owed, and the late part of it, by the one rule', async () => {
    const rows = await allInvoices()
    const today = riyadhToday()
    const { payable, overdue } = expected(rows, today)

    const s = await summary()
    expect(s.payableCount).toBe(payable.length)
    expect(s.payableOutstandingHalalas).toBe(payable.reduce((sum, row) => sum + row.balanceHalalas, 0))
    expect(s.overdueCount).toBe(overdue.length)
    expect(s.overdueHalalas).toBe(overdue.reduce((sum, row) => sum + row.balanceHalalas, 0))
    /* The late money is part of the money owed: it is never more. */
    expect(s.overdueHalalas).toBeLessThanOrEqual(s.payableOutstandingHalalas)
  })

  it('calls an invoice late when its due date has passed, and not before', async () => {
    const late = await invoiceWith(daysAgo(-1), 'unpaid', 'Late Customer')
    const dueToday = await invoiceWith(daysAgo(0), 'unpaid', 'Due Today Customer')
    const future = await invoiceWith(daysAgo(1), 'unpaid', 'Future Customer')

    const rows = await allInvoices()
    const { overdue } = expected(rows, riyadhToday())
    const overdueIds = overdue.map((row) => row._id)
    expect(overdueIds).toContain(late._id)
    expect(overdueIds).not.toContain(dueToday._id)
    expect(overdueIds).not.toContain(future._id)
  })

  it('takes the ageing job at its word: a row already marked overdue is late', async () => {
    /* The rule says so: an invoice the ageing job has marked is late whatever
     * the dates say — the job looked, and the board does not argue with it. */
    const marked = await invoiceWith(daysAgo(1), 'overdue', 'Ageing Job Customer')
    const rows = await allInvoices()
    const { overdue } = expected(rows, riyadhToday())
    expect(overdue.map((row) => row._id)).toContain(marked._id)
  })

  it('leaves a draft, a paid invoice and a cancelled invoice out of the payable set', async () => {
    const draft = await invoiceWith(daysAgo(-5), 'draft', 'Draft Customer')
    const paid = await invoiceWith(daysAgo(-5), 'paid', 'Paid Customer')
    const cancelled = await invoiceWith(daysAgo(-5), 'cancelled', 'Cancelled Customer')

    const rows = await allInvoices()
    const { payable, overdue } = expected(rows, riyadhToday())
    const payableIds = payable.map((row) => row._id)
    expect(payableIds).not.toContain(draft._id)
    expect(payableIds).not.toContain(paid._id)
    expect(payableIds).not.toContain(cancelled._id)
    /* And a draft is not late either, however old it is. */
    expect(overdue.map((row) => row._id)).not.toContain(draft._id)
  })

  it('answers the neighbouring tenant about its own invoices only', async () => {
    const other = await api('accountant', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }).get(
      '/api/v1/invoices',
      undefined,
      { query: { pageSize: 200 } },
    )
    const otherRows = (expectStatus(other, 200) as { rows: InvoiceRow[] }).rows
    const otherSummary = expectStatus(
      await api('accountant', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }).get('/api/v1/invoices/summary'),
      200,
    ) as Summary
    const { payable, overdue } = expected(otherRows, riyadhToday())
    expect(otherSummary.payableCount).toBe(payable.length)
    expect(otherSummary.overdueCount).toBe(overdue.length)
  })
})
