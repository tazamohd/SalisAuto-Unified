/** Invoice money is dated by the workshop's calendar day, not the UTC one.
 *
 *  Between midnight and 03:00 in Riyadh the UTC day is still yesterday. The
 *  clock is frozen at 22:00 UTC of the real day, so "today" is the next day in
 *  Riyadh and the same day in London, and no date here can expire.
 *
 *   - the invoice's ledger entry, and the due date the form offers from its
 *     customer's payment term, start from the workshop's day — which is also the day ZATCA's
 *     IssueDate names;
 *   - a payment and a refund given no date land on that day too, in the row,
 *     the receipt and the ledger;
 *   - closing the month that ended at the workshop's midnight does not stop an
 *     invoice issued just after it, and closing the new month does;
 *   - an organization with its own zone gets that zone's day.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { ksaDateTime } from '../src/zatca/ubl'
import { startHarness, type Harness } from './harness'

let harness: Harness

const dayAfter = (day: string, days: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)

const utcDay = new Date().toISOString().slice(0, 10)
const riyadhDay = dayAfter(utcDay, 1)

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${utcDay}T22:00:00Z`) })
})

afterEach(() => {
  vi.useRealTimers()
})

async function call(method: 'GET' | 'POST' | 'PATCH', url: string, body?: unknown, headers: Record<string, string> = {}) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${await harness.token('owner')}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json', 'idempotency-key': crypto.randomUUID() }),
      ...headers,
    },
    ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
  })
}

async function one<T>(statement: ReturnType<typeof sql>): Promise<T> {
  const found = await withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
  expect(found).toHaveLength(1)
  return found[0]!
}

let phoneSeq = 0
async function customerOnTerm(termName: string): Promise<string> {
  const terms = (await call('GET', '/accounting/payment-terms?pageSize=200')).json() as {
    rows: { _id: string; name: string }[]
  }
  const term = terms.rows.find((t) => t.name === termName)
  expect(term, termName).toBeDefined()
  phoneSeq += 1
  const created = await call('POST', '/customers', { name: 'Night Customer', phone: `+966 50 310 ${4000 + phoneSeq}` })
  expect(created.statusCode, created.body).toBe(201)
  const { _id, partnerId } = created.json() as { _id: string; partnerId: string }
  const patched = await call('PATCH', `/partners/${partnerId}`, { paymentTermId: term!._id })
  expect(patched.statusCode, patched.body).toBe(200)
  return _id
}

async function draft(customerId?: string): Promise<string> {
  /* A customer on a term gets the date the invoice form offers for them. */
  const offered = customerId ? await call('GET', `/invoices/default-due-date?customerId=${customerId}`) : null
  const res = await call('POST', '/invoices', {
    ...(customerId ? { customerId } : {}),
    customerName: 'Night Customer',
    dueDate: offered ? (offered.json() as { dueDate: string }).dueDate : dayAfter(utcDay, 60),
    lines: [{ description: 'Service', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
  })
  expect(res.statusCode, res.body).toBe(201)
  return (res.json() as { _id: string })._id
}

async function issued(customerId?: string): Promise<string> {
  const id = await draft(customerId)
  const res = await call('POST', `/invoices/${id}/issue`, {})
  expect(res.statusCode, res.body).toBe(200)
  return id
}

const entryOf = (source: string, sourceId: string) =>
  one<{ entry_date: string; invoice_date: string | null; invoice_date_due: string | null }>(sql`
    select entry_date::text, invoice_date::text, invoice_date_due::text from journal_entries
     where source = ${source} and source_id = ${sourceId} and deleted_at is null`)

describe('an invoice issued between midnight and 03:00 in Riyadh', () => {
  it('is posted on the workshop’s day, and its payment term counts from it', async () => {
    const id = await issued(await customerOnTerm('30 Days'))
    expect(await entryOf('invoice', id)).toEqual({
      entry_date: riyadhDay,
      invoice_date: riyadhDay,
      invoice_date_due: dayAfter(riyadhDay, 30),
    })
  })

  it('is posted on the day ZATCA’s IssueDate names, and its tax point stays the instant', async () => {
    const id = await issued()
    const { issued_at } = await one<{ issued_at: string }>(sql`select issued_at from invoices where id = ${id}`)
    const taxPoint = new Date(issued_at)
    expect(taxPoint.toISOString()).toBe(`${utcDay}T22:00:00.000Z`)
    expect((await entryOf('invoice', id)).entry_date).toBe(ksaDateTime(taxPoint).date)
  })
})

describe('money taken or returned with no date given', () => {
  it('dates a payment, its receipt and its entry on the workshop’s day', async () => {
    const id = await issued()
    const { code } = await one<{ code: string }>(sql`select code from invoices where id = ${id}`)
    const res = await call('POST', `/invoices/${id}/payments`, { amountHalalas: 5_000, method: 'Cash' })
    expect(res.statusCode, res.body).toBe(201)
    const payment = await one<{ id: string; paid_on: string }>(
      sql`select id, paid_on::text from payments where invoice_id = ${id}`,
    )
    expect(payment.paid_on).toBe(riyadhDay)
    const receipt = await one<{ day: string }>(
      sql`select receipt_date::text as day from receipts where invoice_code = ${code}`,
    )
    expect(receipt.day).toBe(riyadhDay)
    const ledger = await one<{ day: string }>(
      sql`select payment_date::text as day from account_payments where source_id = ${payment.id}`,
    )
    expect(ledger.day).toBe(riyadhDay)
  })

  it('keeps the date the caller gave', async () => {
    const id = await issued()
    const res = await call('POST', `/invoices/${id}/payments`, { amountHalalas: 5_000, method: 'Cash', paidOn: utcDay })
    expect(res.statusCode, res.body).toBe(201)
    expect(await one(sql`select paid_on::text from payments where invoice_id = ${id}`)).toEqual({ paid_on: utcDay })
  })

  it('dates a refund on the workshop’s day', async () => {
    const id = await issued()
    const paid = await call('POST', `/invoices/${id}/payments`, { amountHalalas: 11_500, method: 'Cash' })
    expect(paid.statusCode, paid.body).toBe(201)
    const line = await one<{ id: string }>(sql`select id from invoice_lines where invoice_id = ${id}`)
    const note = await call('POST', `/invoices/${id}/credit-notes`, {
      reasonCode: 'returned',
      reason: 'Returned the same night',
      lines: [{ invoiceLineId: line.id, qty: 1 }],
    })
    expect(note.statusCode, note.body).toBe(201)
    const noteId = (note.json() as { _id: string })._id
    const noteIssued = await call('POST', `/credit-notes/${noteId}/issue`, {})
    expect(noteIssued.statusCode, noteIssued.body).toBe(200)
    const refund = await call('POST', `/credit-notes/${noteId}/refund`, { method: 'Cash' })
    expect(refund.statusCode, refund.body).toBe(201)
    expect(await one(sql`select paid_on::text from credit_note_refunds where credit_note_id = ${noteId}`)).toEqual({
      paid_on: riyadhDay,
    })
  })
})

describe('the period lock follows the workshop’s month', () => {
  /* The last UTC day of this month, 22:00: already the 1st in Riyadh. */
  const monthEnd = new Date(Date.UTC(Number(utcDay.slice(0, 4)), Number(utcDay.slice(5, 7)), 0)).toISOString().slice(0, 10)
  const nextMonthDay = dayAfter(monthEnd, 1)

  it('issues into the new month when the old one is closed, and refuses once the new one is', async () => {
    vi.setSystemTime(new Date(`${monthEnd}T22:00:00Z`))
    const [first, second] = [await draft(), await draft()]

    const oldLocked = await call('POST', `/accounting/periods/${monthEnd.slice(0, 7)}/lock`, {})
    expect(oldLocked.statusCode, oldLocked.body).toBe(200)
    try {
      const res = await call('POST', `/invoices/${first}/issue`, {})
      expect(res.statusCode, res.body).toBe(200)
      expect((await entryOf('invoice', first)).entry_date).toBe(nextMonthDay)

      const newLocked = await call('POST', `/accounting/periods/${nextMonthDay.slice(0, 7)}/lock`, {})
      expect(newLocked.statusCode, newLocked.body).toBe(200)
      const refused = await call('POST', `/invoices/${second}/issue`, {})
      expect(refused.statusCode, refused.body).toBe(422)
      expect(refused.json().error.field).toBe('entryDate')
    } finally {
      for (const day of [monthEnd, nextMonthDay]) {
        await call('POST', `/accounting/periods/${day.slice(0, 7)}/unlock`, { reason: 'test clean-up' })
      }
    }
  })
})

describe('an organization outside Riyadh', () => {
  it('dates the invoice and the payment by its own zone', async () => {
    /* The seed carries no org settings row, so this write creates it. */
    const zoned = await call('PATCH', '/org-settings/org', { timezone: 'Europe/London' })
    expect(zoned.statusCode, zoned.body).toBe(201)
    const version = (zoned.json() as { _version: number })._version
    try {
      const id = await issued()
      expect((await entryOf('invoice', id)).entry_date).toBe(utcDay)
      const res = await call('POST', `/invoices/${id}/payments`, { amountHalalas: 5_000, method: 'Cash' })
      expect(res.statusCode, res.body).toBe(201)
      expect(await one(sql`select paid_on::text from payments where invoice_id = ${id}`)).toEqual({
        paid_on: utcDay,
      })
    } finally {
      const reset = await call('PATCH', '/org-settings/org', { timezone: null }, { 'if-match-version': String(version) })
      expect(reset.statusCode, reset.body).toBe(200)
    }
  })
})
