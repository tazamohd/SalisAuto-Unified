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
import { isInvoiceOverdue, workshopToday } from '@salis/contract/rules'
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
  const date = new Date(`${workshopToday()}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/**
 * A draft invoice with a due date and a status.
 *
 * Both are written straight to the row: the lifecycle and the due-date rule are
 * enforced in the application, and these cases need a row that has aged since
 * it was made — an invoice that is past its due date without an ageing job
 * having run, for one.
 */
async function invoiceWith(dueDate: string, status: string, customerName: string): Promise<InvoiceRow> {
  const created = await api('accountant').post(
    '/api/v1/invoices',
    undefined,
    { customerName, dueDate: '2031-12-31', lines: LINES },
    { headers: { 'idempotency-key': idemKey('od') } },
  )
  const draft = expectStatus(created, 201) as InvoiceRow
  await admin`update invoices set status = ${status}, due_date = ${dueDate} where id = ${draft._id}`
  return { ...draft, status, dueDate }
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
    const today = workshopToday()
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
    const { payable, overdue } = expected(otherRows, workshopToday())
    expect(otherSummary.payableCount).toBe(payable.length)
    expect(otherSummary.overdueCount).toBe(overdue.length)
  })

  it("judges a customer's own invoices on the organization's day, as it does for staff", async () => {
    /* Two zones a day apart from Riyadh for different halves of the clock:
     * between them, one always has a different date from Riyadh now. */
    const dayIn = (timeZone: string) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date())
    const zone = ['Pacific/Kiritimati', 'Pacific/Pago_Pago'].find((name) => dayIn(name) !== workshopToday())!
    const orgToday = dayIn(zone)
    /* Due on the earlier of the two dates: late by one calendar, not by the other. */
    const dueDate = [orgToday, workshopToday()].sort()[0]!
    const late = isInvoiceOverdue({ dueDate, status: 'unpaid', today: orgToday })
    expect(isInvoiceOverdue({ dueDate, status: 'unpaid', today: workshopToday() })).toBe(!late)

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

/** A date range names whole calendar days, and an invoice falls on the day it
 *  was issued, as in the VAT return. `to` used to be compared as the midnight
 *  that starts that day, so «today» was always zero on the dashboard and «month
 *  to date» always left today out; and the day was the one the draft was
 *  created on. */
describe('revenue over a date range is dated by issue', () => {
  const read = async (path: string) => expectStatus(await api('accountant').get(`/api/v1${path}`), 200)
  const range = async (from: string, to: string) =>
    (await read(`/invoices/summary?from=${from}&to=${to}`)) as Summary & {
      count: number
      invoicedHalalas: number
      byStatus: { status: string; count: number }[]
    }

  /** The same period from every report of invoiced money, as one set of figures. */
  async function everyReport(from: string, to: string) {
    const summary = await range(from, to)
    const overview = (await read(`/bi/reports/overview?from=${from}&to=${to}`)) as {
      invoices: { count: number; invoicedHalalas: number }
      monthly: { month: string; invoiceCount: number; invoicedHalalas: number }[]
    }
    const vat = (await read(`/accounting/tax/return?from=${from}&to=${to}`)) as {
      invoiceCount: number
      grossSalesHalalas: number
    }
    const heatmap = (await read(`/bi/reports/heatmap?from=${from}&to=${to}`)) as {
      weekdayHour: { invoicesRaised: { count: number }[] }
      branchMonth: { invoicesRaised: { month: string; count: number }[] }
    }
    const cells = (rows: { count: number }[]) => rows.reduce((sum, row) => sum + row.count, 0)
    /* Each says the same thing about the period. */
    expect(overview.invoices).toMatchObject({ count: summary.count, invoicedHalalas: summary.invoicedHalalas })
    expect(vat).toMatchObject({ invoiceCount: summary.count, grossSalesHalalas: summary.invoicedHalalas })
    expect(cells(heatmap.weekdayHour.invoicesRaised)).toBe(summary.count)
    expect(cells(heatmap.branchMonth.invoicesRaised)).toBe(summary.count)
    return {
      count: summary.count,
      invoicedHalalas: summary.invoicedHalalas,
      byStatus: summary.byStatus,
      months: overview.monthly.filter((row) => row.invoiceCount > 0).map((row) => row.month),
      heatmapMonths: heatmap.branchMonth.invoicesRaised.map((row) => row.month),
    }
  }

  /** An invoice with the two instants written straight to the row. */
  async function dated(name: string, created: string, issued: string | null, status = 'unpaid') {
    const row = await invoiceWith('2001-06-01', status, name)
    await admin`update invoices set created_at = ${created}, issued_at = ${issued} where id = ${row._id}`
    return row
  }

  it('counts an invoice issued today as today, and not the draft before it', async () => {
    const before = await range(workshopToday(), workshopToday())
    const row = await invoiceWith(dayFromToday(5), 'draft', 'Issued Today')
    expect((await range(workshopToday(), workshopToday())).byStatus).toEqual(before.byStatus)
    /* The real route: the draft becomes a tax invoice now. */
    const issued = await api('accountant').post(`/api/v1/invoices/${row._id}/issue`, undefined, undefined, {
      headers: { 'idempotency-key': idemKey('issue') },
    })
    expect(issued.status, JSON.stringify(issued.body)).toBeLessThan(300)
    const after = await range(workshopToday(), workshopToday())
    expect(after.count).toBe(before.count + 1)
    expect(after.invoicedHalalas).toBe(before.invoicedHalalas + row.totalHalalas)
    expect(after.payableCount).toBe(before.payableCount + 1)
  })

  it('puts an invoice created one day and issued another on the day it was issued', async () => {
    const row = await dated('Created Then Issued', '2002-03-04T09:00:00Z', '2002-03-07T09:00:00Z')
    expect((await everyReport('2002-03-04', '2002-03-04')).count).toBe(0)
    expect(await everyReport('2002-03-07', '2002-03-07')).toMatchObject({ count: 1, invoicedHalalas: row.totalHalalas })
  })

  it('puts an invoice created in one month and issued in the next in the next', async () => {
    /* Issued 22:30 UTC on 30 April: already 1 May in Riyadh. */
    const row = await dated('Across The Month', '2003-04-28T09:00:00Z', '2003-04-30T22:30:00Z')
    expect(await everyReport('2003-04-01', '2003-04-30')).toMatchObject({ count: 0, months: [] })
    expect(await everyReport('2003-05-01', '2003-05-31')).toMatchObject({
      count: 1,
      invoicedHalalas: row.totalHalalas,
      months: ['2003-05'],
      heatmapMonths: ['2003-05'],
    })
    /* The same invoice in the reports that name customers and services. */
    const value = expectStatus(
      await api('owner').get('/api/v1/crm/reports/customer-value?from=2003-05-01&to=2003-05-31'),
      200,
    ) as { rows: { name: string; firstInvoiceOn: string; lastInvoiceEverOn: string }[] }
    expect(value.rows).toEqual([
      expect.objectContaining({ name: 'Across The Month', firstInvoiceOn: '2003-05-01', lastInvoiceEverOn: '2003-05-01' }),
    ])
  })

  it('leaves an invoice with no issue date out of every dated period, and in the undated totals', async () => {
    const undated = async () => (await read('/invoices/summary')) as Summary & { count: number }
    const overview = async () =>
      ((await read('/bi/reports/overview')) as { invoices: { count: number } }).invoices.count
    const [summaryBefore, overviewBefore] = [await undated(), await overview()]
    await dated('Still A Draft', '2004-02-10T09:00:00Z', null, 'draft')
    await dated('Unpaid Without A Date', '2004-02-10T09:00:00Z', null)

    expect(await everyReport('2004-02-01', '2004-02-29')).toMatchObject({ count: 0, byStatus: [], months: [] })
    /* No dates asked for: the draft is still no sale, the other one is. */
    expect((await undated()).count).toBe(summaryBefore.count + 1)
    expect(await overview()).toBe(overviewBefore + 1)
    /* With no date to show, its customer's dates are blank and not guessed. */
    const value = expectStatus(await api('owner').get('/api/v1/crm/reports/customer-value'), 200) as {
      rows: { name: string; lastInvoiceEverOn: string | null; lapsing: boolean | null }[]
    }
    expect(value.rows.find((row) => row.name === 'Unpaid Without A Date')).toMatchObject({
      lastInvoiceEverOn: null,
      lapsing: null,
    })
  })

  it('leaves an invoice ZATCA has not cleared, or refused, out of every report', async () => {
    await dated('Awaiting Clearance', '2005-02-10T09:00:00Z', '2005-02-10T09:00:00Z', 'pending_clearance')
    await dated('Refused', '2005-02-10T09:00:00Z', '2005-02-10T09:00:00Z', 'rejected')
    expect((await everyReport('2005-02-01', '2005-02-28')).count).toBe(0)
  })

  it('runs from midnight to midnight on the organization\'s own clock', async () => {
    /* 10 May 2001 in Riyadh is 21:00 UTC on the 9th to 21:00 UTC on the 10th.
     * No seeded invoice is anywhere near it. */
    const at = (instant: string, name: string) => dated(name, '2001-01-01T09:00:00Z', instant)
    await at('2001-05-09T20:59:59Z', 'The Day Before')
    await at('2001-05-09T21:00:00Z', 'First Moment')
    await at('2001-05-10T20:59:59Z', 'Last Second')
    await at('2001-05-10T21:00:00Z', 'The Day After')

    const day = await range('2001-05-10', '2001-05-10')
    expect(day.count).toBe(2)
    expect(day.payableCount).toBe(2)
    expect(day.overdueCount).toBe(2)
    expect((await everyReport('2001-05-09', '2001-05-11')).count).toBe(4)
    expect((await everyReport('2001-05-11', '2001-05-11')).count).toBe(1)

    /* The same four invoices on a clock 14 hours ahead of UTC: its 11 May
     * starts at 10:00 UTC on the 10th, so two of them fall on it. */
    const [before] = await admin<{ id: string; timezone: string | null }[]>`
      select id, timezone from org_settings where org_id = ${SEED.orgId} and branch_id is null and deleted_at is null`
    if (before) await admin`update org_settings set timezone = 'Pacific/Kiritimati' where id = ${before.id}`
    else await admin`insert into org_settings (id, org_id, timezone) values ('01JSETTINGSRANGEZONE000001', ${SEED.orgId}, 'Pacific/Kiritimati')`
    try {
      expect((await range('2001-05-11', '2001-05-11')).count).toBe(2)
      expect((await range('2001-05-09', '2001-05-09')).count).toBe(0)
      const overview = (await read('/bi/reports/overview?from=2001-05-11&to=2001-05-11')) as { invoices: { count: number } }
      expect(overview.invoices.count).toBe(2)
    } finally {
      if (before) await admin`update org_settings set timezone = ${before.timezone} where id = ${before.id}`
      else await admin`delete from org_settings where id = '01JSETTINGSRANGEZONE000001'`
    }
  })
})
