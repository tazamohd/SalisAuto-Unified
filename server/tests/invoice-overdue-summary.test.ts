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

/** A day counted from today in Riyadh, the seeded organization's calendar. */
function dayFromToday(days: number): string {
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

  /** What one new invoice adds to the summary. */
  async function added(dueDate: string, status: string): Promise<Summary & { balance: number }> {
    const before = await summary()
    const row = await invoiceWith(dueDate, status, `Summary ${status} ${dueDate}`)
    const after = await summary()
    return {
      payableCount: after.payableCount - before.payableCount,
      payableOutstandingHalalas: after.payableOutstandingHalalas - before.payableOutstandingHalalas,
      overdueCount: after.overdueCount - before.overdueCount,
      overdueHalalas: after.overdueHalalas - before.overdueHalalas,
      balance: row.balanceHalalas,
    }
  }

  it.each(['unpaid', 'partial'])('counts a %s invoice as late the day after it was due, and not before', async (status) => {
    const late = await added(dayFromToday(-1), status)
    expect(late.balance).toBeGreaterThan(0)
    expect(late).toMatchObject({
      payableCount: 1,
      payableOutstandingHalalas: late.balance,
      overdueCount: 1,
      overdueHalalas: late.balance,
    })
    for (const day of [0, 1]) {
      expect(await added(dayFromToday(day), status)).toMatchObject({ payableCount: 1, overdueCount: 0, overdueHalalas: 0 })
    }
  })

  it('counts an invoice already marked overdue as late, whatever its due date', async () => {
    expect(await added(dayFromToday(1), 'overdue')).toMatchObject({ payableCount: 1, overdueCount: 1 })
  })

  it.each(['draft', 'paid', 'cancelled'])('leaves a %s invoice out of both figures, however old', async (status) => {
    expect(await added(dayFromToday(-5), status)).toMatchObject({
      payableCount: 0,
      payableOutstandingHalalas: 0,
      overdueCount: 0,
      overdueHalalas: 0,
    })
  })

  it('narrows both figures to the dates and the status asked for', async () => {
    await invoiceWith(dayFromToday(-1), 'unpaid', 'Ranged Customer')
    const ranged = async (query: Record<string, string>) =>
      expectStatus(await api('accountant').get('/api/v1/invoices/summary', undefined, { query }), 200) as Summary
    expect(await ranged({ from: '2001-01-01', to: '2001-01-31' })).toMatchObject({ payableCount: 0, overdueCount: 0 })
    expect(await ranged({ 'filter[status]': 'paid' })).toMatchObject({ payableCount: 0, overdueCount: 0 })
    expect((await ranged({ 'filter[status]': 'unpaid' })).overdueCount).toBeGreaterThan(0)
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

  it("judges a customer's own invoices on the organization's day, as it does for staff", async () => {
    /* Two zones a day apart from Riyadh for different halves of the clock:
     * between them, one always has a different date from Riyadh now. */
    const dayIn = (timeZone: string) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date())
    const zone = ['Pacific/Kiritimati', 'Pacific/Pago_Pago'].find((name) => dayIn(name) !== riyadhToday())!
    const orgToday = dayIn(zone)
    /* Due on the earlier of the two dates: late by one calendar, not by the other. */
    const dueDate = [orgToday, riyadhToday()].sort()[0]!
    const late = isInvoiceOverdue({ dueDate, status: 'unpaid', today: orgToday })
    expect(isInvoiceOverdue({ dueDate, status: 'unpaid', today: riyadhToday() })).toBe(!late)

    const customer = expectStatus(
      await api('owner').post('/api/v1/customers', undefined, { name: 'Time Zone Customer', phone: '+966500000557' }),
      201,
    ) as { _id: string }
    const row = await invoiceWith(dueDate, 'unpaid', 'Time Zone Customer')
    await admin`update invoices set customer_id = ${customer._id} where id = ${row._id}`

    const [before] = await admin<{ id: string; timezone: string | null }[]>`
      select id, timezone from org_settings where org_id = ${SEED.orgId} and branch_id is null and deleted_at is null`
    if (before) await admin`update org_settings set timezone = ${zone} where id = ${before.id}`
    else await admin`insert into org_settings (id, org_id, timezone) values ('01JSETTINGSOVERDUEZONE0001', ${SEED.orgId}, ${zone})`
    try {
      const own = expectStatus(
        await api('customer', { customerId: customer._id }).get('/api/v1/invoices/summary'),
        200,
      ) as Summary
      /* One invoice, their own: the widened lookup did not widen the invoices. */
      expect(own.payableCount).toBe(1)
      expect(own.overdueCount).toBe(late ? 1 : 0)
    } finally {
      if (before) await admin`update org_settings set timezone = ${before.timezone} where id = ${before.id}`
      else await admin`delete from org_settings where id = '01JSETTINGSOVERDUEZONE0001'`
    }
  })
})

/** A date range names whole calendar days. `to` used to be compared as the
 *  midnight that starts that day, so «today» was always zero on the dashboard
 *  and «month to date» always left today out. */
describe('GET /api/v1/invoices/summary over a date range', () => {
  const range = async (from: string, to: string) =>
    expectStatus(await api('accountant').get(`/api/v1/invoices/summary?from=${from}&to=${to}`), 200) as Summary & {
      count: number
      invoicedHalalas: number
    }

  it('counts an invoice raised today as today', async () => {
    const before = await range(riyadhToday(), riyadhToday())
    const row = await invoiceWith(dayFromToday(5), 'unpaid', 'Raised Today')
    const after = await range(riyadhToday(), riyadhToday())
    expect(after.count).toBe(before.count + 1)
    expect(after.invoicedHalalas).toBe(before.invoicedHalalas + row.totalHalalas)
    expect(after.payableCount).toBe(before.payableCount + 1)
  })

  it('runs from midnight to midnight on the organization\'s own clock', async () => {
    /* 10 May 2001 in Riyadh is 21:00 UTC on the 9th to 21:00 UTC on the 10th.
     * No seeded invoice is anywhere near it. */
    const at = async (instant: string, name: string) => {
      const row = await invoiceWith('2001-06-01', 'unpaid', name)
      await admin`update invoices set created_at = ${instant} where id = ${row._id}`
    }
    await at('2001-05-09T20:59:59Z', 'The Day Before')
    await at('2001-05-09T21:00:00Z', 'First Moment')
    await at('2001-05-10T20:59:59Z', 'Last Second')
    await at('2001-05-10T21:00:00Z', 'The Day After')

    const day = await range('2001-05-10', '2001-05-10')
    expect(day.count).toBe(2)
    expect(day.payableCount).toBe(2)
    expect(day.overdueCount).toBe(2)
    expect((await range('2001-05-09', '2001-05-11')).count).toBe(4)
    expect((await range('2001-05-11', '2001-05-11')).count).toBe(1)

    /* The same four invoices on a clock 14 hours ahead of UTC: its 11 May
     * starts at 10:00 UTC on the 10th, so two of them fall on it. */
    const [before] = await admin<{ id: string; timezone: string | null }[]>`
      select id, timezone from org_settings where org_id = ${SEED.orgId} and branch_id is null and deleted_at is null`
    if (before) await admin`update org_settings set timezone = 'Pacific/Kiritimati' where id = ${before.id}`
    else await admin`insert into org_settings (id, org_id, timezone) values ('01JSETTINGSRANGEZONE000001', ${SEED.orgId}, 'Pacific/Kiritimati')`
    try {
      expect((await range('2001-05-11', '2001-05-11')).count).toBe(2)
      expect((await range('2001-05-09', '2001-05-09')).count).toBe(0)
    } finally {
      if (before) await admin`update org_settings set timezone = ${before.timezone} where id = ${before.id}`
      else await admin`delete from org_settings where id = '01JSETTINGSRANGEZONE000001'`
    }
  })
})
