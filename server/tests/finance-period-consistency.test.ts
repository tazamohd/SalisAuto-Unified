/** Invoiced sales, notes, cash, VAT and the ledger over the same periods.
 *
 *  Four questions with four dates, and every report must use the right one:
 *   - invoiced sales belong to the day the invoice was issued;
 *   - a credit or debit note belongs to the day the NOTE was issued;
 *   - cash belongs to the day it was paid, whichever period its invoice is in;
 *   - recognized revenue is the posted ledger's and nothing else's.
 *
 *  Documents are made through the API and then placed in past years by moving
 *  their issue date, so no date here can expire. The years are this suite's
 *  own (2011 to 2014): the seed holds nothing in them. The ledger cases do not
 *  move anything; they freeze the clock and read the entry the API posted.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import postgres from 'postgres'
import { workshopToday } from '@salis/contract/rules'
import { startHarness, type Harness } from './harness'

let harness: Harness
let admin: ReturnType<typeof postgres>

/** SAR 100 + 15% VAT. */
const TOTAL = 11_500

beforeAll(async () => {
  harness = await startHarness()
  admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
}, 120_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await harness?.close()
})

afterEach(() => {
  vi.useRealTimers()
})

async function call<T>(method: 'GET' | 'POST', url: string, status: number, body?: unknown): Promise<T> {
  const res = await harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${await harness.token('accountant')}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json', 'idempotency-key': crypto.randomUUID() }),
    },
    ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
  })
  expect(res.statusCode, `${method} ${url}: ${res.body}`).toBe(status)
  return res.json() as T
}

let phoneSeq = 0
async function customer(): Promise<{ id: string; partnerId: string }> {
  phoneSeq += 1
  const res = await harness.app.inject({
    method: 'POST',
    url: '/api/v1/customers',
    headers: { authorization: `Bearer ${await harness.token('owner')}`, 'content-type': 'application/json' },
    payload: { name: 'Period Customer', phone: `+966 55 720 ${5000 + phoneSeq}` },
  })
  expect(res.statusCode, res.body).toBe(201)
  const row = res.json() as { _id: string; partnerId: string }
  return { id: row._id, partnerId: row.partnerId }
}

interface Invoice {
  _id: string
  totalHalalas: number
}

async function draft(customerId: string): Promise<Invoice> {
  return call<Invoice>('POST', '/invoices', 201, {
    customerId,
    customerName: 'Period Customer',
    dueDate: '2099-12-31',
    lines: [{ description: 'Service', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
  })
}

/** An issued invoice, its issue instant moved to `at` when one is given. */
async function issued(at?: string, customerId?: string): Promise<Invoice> {
  const made = await draft(customerId ?? (await customer()).id)
  const invoice = await call<Invoice>('POST', `/invoices/${made._id}/issue`, 200, {})
  expect(invoice.totalHalalas).toBe(TOTAL)
  if (at) await admin`update invoices set issued_at = ${at}::timestamptz where id = ${invoice._id}`
  return invoice
}

const pay = (invoice: Invoice, amountHalalas: number, paidOn: string) =>
  call('POST', `/invoices/${invoice._id}/payments`, 201, { amountHalalas, method: 'Cash', paidOn })

/** A credit note for the whole invoice, issued, its instant moved to `at`. */
async function credited(invoice: Invoice, at?: string): Promise<string> {
  const { rows } = await call<{ rows: { _id: string }[] }>('GET', `/invoices/${invoice._id}/lines`, 200)
  const note = await call<{ _id: string }>('POST', `/invoices/${invoice._id}/credit-notes`, 201, {
    reasonCode: 'cancellation',
    reason: 'Work not carried out',
    lines: [{ invoiceLineId: rows[0]!._id, qty: 1 }],
  })
  await call('POST', `/credit-notes/${note._id}/issue`, 200, {})
  if (at) await admin`update credit_notes set issued_at = ${at}::timestamptz where id = ${note._id}`
  return note._id
}

interface Activity {
  creditNoteCount: number
  creditNoteHalalas: number
  debitNoteCount: number
  debitNoteHalalas: number
  netInvoicedHalalas: number
  receivedHalalas: number
  refundedHalalas: number
  collectedHalalas: number
}
interface Summary {
  count: number
  invoicedHalalas: number
  vatHalalas: number
  outputVatHalalas: number | null
  paidHalalas: number
  outstandingHalalas: number
  period: Activity | null
}

/** The period from every report that states it, after checking they agree. */
async function period(from: string, to: string): Promise<Summary & { period: Activity }> {
  const query = `from=${from}&to=${to}`
  const summary = await call<Summary>('GET', `/invoices/summary?${query}`, 200)
  const vat = await call<Record<string, number>>('GET', `/accounting/tax/return?${query}`, 200)
  const bi = await call<{ invoices: Record<string, number>; monthly: { invoicedHalalas: number }[] }>(
    'GET',
    `/bi/reports/overview?${query}`,
    200,
  )
  expect(summary.period).not.toBeNull()
  const activity = summary.period!

  expect(bi.invoices).toEqual({
    count: summary.count,
    invoicedHalalas: summary.invoicedHalalas,
    paidHalalas: summary.paidHalalas,
    outstandingHalalas: summary.outstandingHalalas,
    ...activity,
  })
  expect(bi.monthly.reduce((sum, m) => sum + m.invoicedHalalas, 0)).toBe(summary.invoicedHalalas)

  expect(vat.invoiceCount).toBe(summary.count)
  expect(vat.invoicedOutputVatHalalas).toBe(summary.vatHalalas)
  /* The sales report's output VAT is the return's: net of notes. */
  expect(vat.outputVatHalalas).toBe(summary.outputVatHalalas)
  expect(vat.creditNoteCount).toBe(activity.creditNoteCount)
  expect(vat.creditNoteGrossHalalas).toBe(activity.creditNoteHalalas)
  expect(vat.debitNoteGrossHalalas).toBe(activity.debitNoteHalalas)
  expect(vat.grossSalesHalalas).toBe(activity.netInvoicedHalalas)

  expect(activity.collectedHalalas).toBe(activity.receivedHalalas - activity.refundedHalalas)
  return { ...summary, period: activity }
}

const month = (ym: string) => {
  const [y, m] = ym.split('-').map(Number) as [number, number]
  return period(`${ym}-01`, new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10))
}

/** Every posted entry and its lines, to show a report changed none of them. */
async function ledger() {
  return admin`
    select e.id, e.entry_date::text, e.status, e.source, l.account_code, l.debit_halalas::text, l.credit_halalas::text
      from journal_entries e join journal_lines l on l.journal_entry_id = e.id
     order by e.id, l.sort, l.id`
}

describe('a period counts each document by its own date', () => {
  it('puts an invoice in the month and year it was issued, not the month it was written up', async () => {
    const invoice = await issued('2011-01-01T00:00:00+03:00')
    await admin`update invoices set created_at = '2010-12-20T09:00:00+03:00' where id = ${invoice._id}`

    expect(await month('2010-12')).toMatchObject({ count: 0, invoicedHalalas: 0 })
    expect(await month('2011-01')).toMatchObject({ count: 1, invoicedHalalas: TOTAL })
    expect((await period('2010-01-01', '2010-12-31')).invoicedHalalas).toBe(0)
    expect((await period('2011-01-01', '2011-12-31')).invoicedHalalas).toBe(TOTAL)
  })

  it('turns the month at midnight in Riyadh, for invoices and for credit notes', async () => {
    const last = await issued('2011-03-31T23:59:59+03:00')
    const first = await issued('2011-04-01T00:00:00+03:00')
    /* 21:30 UTC on 30 April is already 1 May in Riyadh. */
    await credited(last, '2011-04-30T21:30:00Z')
    await credited(first, '2011-04-30T20:59:59Z')

    expect(await month('2011-03')).toMatchObject({ count: 1, period: { creditNoteCount: 0 } })
    expect(await month('2011-04')).toMatchObject({ count: 1, period: { creditNoteCount: 1 } })
    expect(await month('2011-05')).toMatchObject({ count: 0, period: { creditNoteCount: 1 } })
  })

  it('leaves out a draft and a cancelled draft', async () => {
    const kept = await draft((await customer()).id)
    const dropped = await draft((await customer()).id)
    await admin`update invoices set issued_at = '2011-07-10T09:00:00+03:00' where id in (${kept._id}, ${dropped._id})`
    await admin`update invoices set status = 'cancelled' where id = ${dropped._id}`
    expect(await month('2011-07')).toMatchObject({
      count: 0,
      invoicedHalalas: 0,
      outstandingHalalas: 0,
      period: { netInvoicedHalalas: 0 },
    })
  })

  it('takes a credit note off the year it was issued in and leaves the invoice’s year as it was', async () => {
    const invoice = await issued('2012-12-15T10:00:00+03:00')
    const before = await period('2012-01-01', '2012-12-31')
    await credited(invoice, '2013-01-10T10:00:00+03:00')
    const after = await period('2012-01-01', '2012-12-31')

    expect(after.period).toEqual(before.period)
    expect(after.invoicedHalalas).toBe(TOTAL)
    /* The debt is a figure as of now, so the credit does settle it. */
    expect(before.outstandingHalalas).toBe(TOTAL)
    expect(after.outstandingHalalas).toBe(0)
    /* The new year has the note and no invoice: a negative net, not zero. */
    expect(await month('2013-01')).toMatchObject({
      count: 0,
      invoicedHalalas: 0,
      period: { creditNoteCount: 1, creditNoteHalalas: TOTAL, netInvoicedHalalas: -TOTAL },
    })
  })
})

describe('a debit note', () => {
  it('adds to the month it was issued in, and its payment to the month it was paid in', async () => {
    const invoice = await issued('2012-02-20T10:00:00+03:00')
    const note = await call<{ _id: string; totalHalalas: number }>('POST', `/invoices/${invoice._id}/debit-notes`, 201, {
      reasonCode: 'amount_changed',
      reason: 'Extra labour agreed after the invoice',
      lines: [{ description: 'Extra labour', kind: 'labour', qty: 1, unitPriceHalalas: 2_000 }],
    })
    expect(note.totalHalalas).toBe(2_300)
    await call('POST', `/debit-notes/${note._id}/issue`, 200, {})
    await admin`update debit_notes set issued_at = '2012-03-01T00:00:00+03:00' where id = ${note._id}`
    await call('POST', `/debit-notes/${note._id}/payments`, 201, { amountHalalas: 2_300, method: 'Cash', paidOn: '2012-04-02' })

    expect((await month('2012-02')).period).toMatchObject({ debitNoteCount: 0, netInvoicedHalalas: TOTAL })
    expect((await month('2012-03')).period).toMatchObject({ debitNoteCount: 1, netInvoicedHalalas: 2_300, receivedHalalas: 0 })
    expect((await month('2012-04')).period).toMatchObject({ debitNoteCount: 0, netInvoicedHalalas: 0, receivedHalalas: 2_300 })
  })
})

describe('cash is counted on the day it was paid', () => {
  it('splits part payments over the months and the year they were paid in', async () => {
    const invoice = await issued('2013-11-20T10:00:00+03:00')
    await pay(invoice, 1_500, '2013-11-30')
    await pay(invoice, 4_000, '2013-12-31')
    await pay(invoice, 6_000, '2014-01-01')

    const november = await month('2013-11')
    expect(november).toMatchObject({ invoicedHalalas: TOTAL, period: { receivedHalalas: 1_500, collectedHalalas: 1_500 } })
    /* Everything ever paid on November's invoices is a different question. */
    expect(november.paidHalalas).toBe(TOTAL)
    expect(await month('2013-12')).toMatchObject({ invoicedHalalas: 0, period: { receivedHalalas: 4_000 } })
    expect(await month('2014-01')).toMatchObject({ invoicedHalalas: 0, period: { receivedHalalas: 6_000 } })
  })

  it('counts an advance when it is received: cash, not sales and not VAT', async () => {
    const { partnerId } = await customer()
    await call('POST', '/accounting/payments', 201, {
      paymentType: 'inbound',
      partnerId,
      amountHalalas: 5_000,
      method: 'Cash',
      paymentDate: '2014-02-10',
    })
    expect(await month('2014-02')).toMatchObject({
      count: 0,
      invoicedHalalas: 0,
      vatHalalas: 0,
      period: { receivedHalalas: 5_000, netInvoicedHalalas: 0 },
    })
  })

  it('withholds the cash figures from a role that may not read payments', async () => {
    const invoice = await issued('2012-09-05T10:00:00+03:00')
    await pay(invoice, 4_000, '2012-09-08')
    const read = async (role: 'callcenter', url: string) =>
      harness.app.inject({
        method: 'GET',
        url: `/api/v1${url}`,
        headers: { authorization: `Bearer ${await harness.token(role)}` },
      })
    const june = '/invoices/summary?from=2012-09-01&to=2012-09-30'

    expect((await read('callcenter', '/payments')).statusCode).toBe(403)
    const res = await read('callcenter', june)
    expect(res.statusCode, res.body).toBe(200)
    expect((res.json() as Summary).period).toMatchObject({
      netInvoicedHalalas: TOTAL,
      receivedHalalas: null,
      refundedHalalas: null,
      collectedHalalas: null,
    })

    expect((await month('2012-09')).period).toMatchObject({ receivedHalalas: 4_000, collectedHalalas: 4_000 })
  })

  it('counts a registered payment once, on its date, and its cancellation when it was reversed', async () => {
    const owner = await customer()
    const invoice = await issued('2014-03-05T10:00:00+03:00', owner.id)
    const payment = await call<{ _id: string }>('POST', '/accounting/payments', 201, {
      paymentType: 'inbound',
      invoiceIds: [invoice._id],
      method: 'Cash',
      paymentDate: '2014-04-08',
    })
    expect((await month('2014-04')).period).toMatchObject({ receivedHalalas: TOTAL, refundedHalalas: 0 })

    /* The reversal is dated the day it is made, and a posted entry cannot be
     * moved, so this reads the change on that real day. */
    const today = workshopToday()
    const before = (await period(today, today)).period
    await call('POST', `/accounting/payments/${payment._id}/cancel`, 200, {})
    const [reversal] = await admin<{ day: string }[]>`
      select e.entry_date::text as day from journal_entries e
        join account_payments p on p.reversal_move_id = e.id where p.id = ${payment._id}`
    expect(reversal!.day).toBe(today)
    const after = (await period(today, today)).period
    expect(after.refundedHalalas - before.refundedHalalas).toBe(TOTAL)
    expect(after.receivedHalalas).toBe(before.receivedHalalas)
    /* April was closed with that money in it, and still says so. */
    expect((await month('2014-04')).period).toMatchObject({ receivedHalalas: TOTAL, refundedHalalas: 0 })
    expect((await month('2014-03')).outstandingHalalas).toBe(TOTAL)
  })

  it('takes a refund off the month it was paid back in, not the note’s month', async () => {
    const invoice = await issued('2014-06-05T10:00:00+03:00')
    await pay(invoice, TOTAL, '2014-06-05')
    const note = await credited(invoice, '2014-07-06T10:00:00+03:00')
    await call('POST', `/credit-notes/${note}/refund`, 201, { amountHalalas: 2_000, method: 'Cash', paidOn: '2014-08-07' })

    expect((await month('2014-06')).period).toMatchObject({ collectedHalalas: TOTAL, netInvoicedHalalas: TOTAL })
    expect((await month('2014-07')).period).toMatchObject({ collectedHalalas: 0, netInvoicedHalalas: -TOTAL })
    expect((await month('2014-08')).period).toMatchObject({ refundedHalalas: 2_000, collectedHalalas: -2_000, netInvoicedHalalas: 0 })
  })
})

describe('what the period figures are for', () => {
  it('sends them for a dated request over all sales only', async () => {
    const all = await call<Summary>('GET', '/invoices/summary', 200)
    expect(all.period).toBeNull()
    const one = await call<Summary>('GET', '/invoices/summary?from=2014-06-01&to=2014-06-30&filter[status]=paid', 200)
    expect(one.period).toBeNull()
    /* A note has no invoice status, so one status has no net output VAT. */
    expect(one.outputVatHalalas).toBeNull()
  })

  it('nets the notes out of output VAT with no dates given either', async () => {
    const invoice = await issued('2014-08-10T10:00:00+03:00')
    const before = await call<Summary>('GET', '/invoices/summary', 200)
    await credited(invoice, '2014-08-12T10:00:00+03:00')
    const after = await call<Summary>('GET', '/invoices/summary', 200)
    expect(after.vatHalalas).toBe(before.vatHalalas)
    expect(after.outputVatHalalas).toBe(before.outputVatHalalas! - 1_500)
  })

  it('shows nothing owed on a cancelled invoice, in the list and in both summaries', async () => {
    const invoice = await issued('2014-09-10T10:00:00+03:00')
    await admin`update invoices set status = 'cancelled' where id = ${invoice._id}`
    const row = await call<{ balanceHalalas: number; totalHalalas: number }>('GET', `/invoices/${invoice._id}`, 200)
    expect(row).toMatchObject({ totalHalalas: TOTAL, balanceHalalas: 0 })
    type Split = { byStatus: { status: string; outstandingHalalas: number }[] }
    for (const query of ['', '?from=2014-09-01&to=2014-09-30']) {
      const { byStatus } = await call<Split>('GET', `/invoices/summary${query}`, 200)
      expect(byStatus.find((s) => s.status === 'cancelled')).toMatchObject({ outstandingHalalas: 0 })
    }
  })

  it('adds the months of a year back up to the year', async () => {
    const year = await period('2014-01-01', '2014-12-31')
    const months: Activity[] = []
    let invoiced = 0
    for (let m = 1; m <= 12; m += 1) {
      const found = await month(`2014-${String(m).padStart(2, '0')}`)
      months.push(found.period)
      invoiced += found.invoicedHalalas
    }
    expect(invoiced).toBe(year.invoicedHalalas)
    for (const key of Object.keys(year.period) as (keyof Activity)[]) {
      expect(months.reduce((sum, m) => sum + m[key], 0), key).toBe(year.period[key])
    }
  })
})

describe('the ledger keeps its own dates', () => {
  it('is not changed by reading any report', async () => {
    const before = await ledger()
    expect(before.length).toBeGreaterThan(0)
    await period('2010-01-01', '2014-12-31')
    expect(await ledger()).toEqual(before)
  })

  it('posts revenue on the Riyadh day of issue and reverses it on the credit note’s day', async () => {
    const day = new Date().toISOString().slice(0, 10)
    const dayAfter = (n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
    const entry = async (source: string, id: string) => {
      const found = await admin<{ entry_date: string; revenue: string; receivable: string }[]>`
        select e.entry_date::text,
               coalesce(sum(l.credit_halalas - l.debit_halalas) filter (where a.type = 'Revenue'), 0)::text as revenue,
               coalesce(sum(l.debit_halalas - l.credit_halalas) filter (where a.type = 'Assets'), 0)::text as receivable
          from journal_entries e
          join journal_lines l on l.journal_entry_id = e.id
          join chart_of_accounts a on a.org_id = l.org_id and a.code = l.account_code
         where e.source = ${source} and e.source_id = ${id} and e.deleted_at is null
         group by e.id`
      expect(found, `${source} ${id}`).toHaveLength(1)
      return found[0]!
    }

    vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${day}T21:30:00Z`) })
    const invoice = await issued()
    expect(await entry('invoice', invoice._id)).toEqual({ entry_date: dayAfter(1), revenue: '10000', receivable: '11500' })

    vi.setSystemTime(new Date(`${dayAfter(1)}T21:30:00Z`))
    const note = await credited(invoice)
    expect(await entry('credit_note', note)).toEqual({ entry_date: dayAfter(2), revenue: '-10000', receivable: '-11500' })
    /* The invoice's own entry is untouched by its credit note. */
    expect(await entry('invoice', invoice._id)).toMatchObject({ entry_date: dayAfter(1), revenue: '10000' })
  })
})
