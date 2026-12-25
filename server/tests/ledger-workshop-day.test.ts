/** Every ledger posting that takes "today" takes the workshop's day.
 *
 *  Companion of `invoice-workshop-day.test.ts`, for the postings an invoice
 *  and its payments do not make: credit and debit notes, registered payments,
 *  reversals, supplier-bill voids, expenses, insurance claims, goods receipts
 *  and stock movements. The clock is frozen at 22:00 UTC of the real day,
 *  which is already the next day in Riyadh, so no date here can expire.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { ksaDateTime } from '../src/zatca/ubl'
import { SEED, startHarness, type Harness } from './harness'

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

type Role = Parameters<Harness['token']>[0]

async function call(
  method: 'GET' | 'POST' | 'PATCH',
  url: string,
  body?: unknown,
  { as = 'owner', headers = {} }: { as?: Role; headers?: Record<string, string> } = {},
) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${await harness.token(as)}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json', 'idempotency-key': crypto.randomUUID() }),
      ...headers,
    },
    ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
  })
}

/** The call, held to the status it must answer with, and its body. */
async function ok<T = { _id: string }>(status: number, ...args: Parameters<typeof call>): Promise<T> {
  const res = await call(...args)
  expect(res.statusCode, `${args[0]} ${args[1]}: ${res.body}`).toBe(status)
  return res.json() as T
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

async function one<T>(statement: ReturnType<typeof sql>): Promise<T> {
  const found = await rows<T>(statement)
  expect(found).toHaveLength(1)
  return found[0]!
}

const entryOf = (source: string, sourceId: string) =>
  one<{ entry_date: string; invoice_date: string | null; invoice_date_due: string | null }>(sql`
    select entry_date::text, invoice_date::text, invoice_date_due::text from journal_entries
     where source = ${source} and source_id = ${sourceId} and deleted_at is null`)

/** The distinct maturity dates on an entry's lines. */
const maturitiesOf = async (source: string, sourceId: string) =>
  (
    await rows<{ d: string }>(sql`
      select distinct l.date_maturity::text as d
        from journal_lines l join journal_entries e on e.id = l.journal_entry_id
       where e.source = ${source} and e.source_id = ${sourceId} and l.date_maturity is not null`)
  ).map((r) => r.d)

/** A customer document's three dates, all on one day. */
const documentOn = (day: string) => ({ entry_date: day, invoice_date: day, invoice_date_due: day })

async function issuedInvoice(): Promise<string> {
  const { _id } = await ok(201, 'POST', '/invoices', {
    customerName: 'Night Customer',
    dueDate: dayAfter(utcDay, 60),
    lines: [{ description: 'Service', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
  })
  await ok(200, 'POST', `/invoices/${_id}/issue`, {})
  return _id
}

async function draftCreditNote(invoiceId: string): Promise<string> {
  const line = await one<{ id: string }>(sql`select id from invoice_lines where invoice_id = ${invoiceId}`)
  const { _id } = await ok(201, 'POST', `/invoices/${invoiceId}/credit-notes`, {
    reasonCode: 'returned',
    reason: 'Returned the same night',
    lines: [{ invoiceLineId: line.id, qty: 1 }],
  })
  return _id
}

async function issuedDebitNote(invoiceId: string): Promise<string> {
  const { _id } = await ok(201, 'POST', `/invoices/${invoiceId}/debit-notes`, {
    reasonCode: 'additional_supply',
    reason: 'Extra work on the same visit',
    lines: [{ description: 'Labour', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
  })
  await ok(200, 'POST', `/debit-notes/${_id}/issue`, {})
  return _id
}

describe('credit and debit notes', () => {
  it('posts a credit note on its invoice’s day, which is the day ZATCA’s IssueDate names', async () => {
    const invoiceId = await issuedInvoice()
    const noteId = await draftCreditNote(invoiceId)
    await ok(200, 'POST', `/credit-notes/${noteId}/issue`, {})
    const note = await entryOf('credit_note', noteId)
    expect(note).toEqual(documentOn(riyadhDay))
    expect(await maturitiesOf('credit_note', noteId)).toEqual([riyadhDay])
    expect(note.entry_date).toBe((await entryOf('invoice', invoiceId)).entry_date)
    const { issued_at } = await one<{ issued_at: string }>(sql`select issued_at from credit_notes where id = ${noteId}`)
    /* The tax point stays the instant; only the ledger's calendar day moved. */
    expect(new Date(issued_at).toISOString()).toBe(`${utcDay}T22:00:00.000Z`)
    expect(note.entry_date).toBe(ksaDateTime(new Date(issued_at)).date)
  })

  it('posts a debit note, its payment, its reversal and the refund on the workshop’s day', async () => {
    const debitNoteId = await issuedDebitNote(await issuedInvoice())
    expect(await entryOf('debit_note', debitNoteId)).toEqual(documentOn(riyadhDay))
    expect(await maturitiesOf('debit_note', debitNoteId)).toEqual([riyadhDay])

    await ok(201, 'POST', `/debit-notes/${debitNoteId}/payments`, { method: 'Cash' })
    const payment = await one<{ id: string; paid_on: string }>(
      sql`select id, paid_on::text from debit_note_payments where debit_note_id = ${debitNoteId}`,
    )
    expect(payment.paid_on).toBe(riyadhDay)
    expect((await entryOf('debit_note_payment', payment.id)).entry_date).toBe(riyadhDay)

    const { _id: reversalId } = await ok(201, 'POST', `/debit-notes/${debitNoteId}/credit-notes`, {
      reasonCode: 'returned',
      reason: 'The extra work was undone',
    })
    await ok(200, 'POST', `/credit-notes/${reversalId}/issue`, {})
    expect(await entryOf('credit_note', reversalId)).toEqual(documentOn(riyadhDay))
    expect(await maturitiesOf('credit_note', reversalId)).toEqual([riyadhDay])

    await ok(201, 'POST', `/credit-notes/${reversalId}/refund`, { method: 'Cash' })
    const refund = await one<{ id: string; paid_on: string }>(
      sql`select id, paid_on::text from credit_note_refunds where credit_note_id = ${reversalId}`,
    )
    expect(refund.paid_on).toBe(riyadhDay)
    expect((await entryOf('credit_note_refund', refund.id)).entry_date).toBe(riyadhDay)
  })
})

describe('the accounting desk', () => {
  it('dates a registered payment with no date on the workshop’s day', async () => {
    const invoiceId = await issuedInvoice()
    await ok(201, 'POST', '/accounting/payments', { paymentType: 'inbound', invoiceIds: [invoiceId], method: 'Cash' }, { as: 'accountant' })
    const payment = await one<{ payment_date: string; entry_date: string }>(sql`
      select p.payment_date::text, e.entry_date::text
        from account_payments p join journal_entries e on e.id = p.move_id
       where p.source = 'register_payment'`)
    expect(payment).toEqual({ payment_date: riyadhDay, entry_date: riyadhDay })
  })

  it('dates a reversal with no date on the workshop’s day', async () => {
    const { _id } = await ok(
      201,
      'POST',
      '/accounting/journal-entries',
      {
        entryDate: utcDay,
        narration: 'Night entry',
        lines: [
          { accountCode: '6000', debitHalalas: 1_000, creditHalalas: 0 },
          { accountCode: '2000', debitHalalas: 0, creditHalalas: 1_000 },
        ],
      },
      { as: 'accountant' },
    )
    await ok(201, 'POST', `/accounting/journal-entries/${_id}/reverse`, { reason: 'Posted to the wrong account' })
    expect((await entryOf('reversal', _id)).entry_date).toBe(riyadhDay)
  })

  it('dates the void of a posted supplier bill on the workshop’s day', async () => {
    const supplier = await ok(201, 'POST', '/procurement/suppliers', { name: 'Night Supplier' })
    const { _id } = await ok(
      201,
      'POST',
      '/accounting/supplier-bills',
      {
        supplierId: supplier._id,
        supplierBillNumber: 'NIGHT-1',
        billDate: utcDay,
        dueDate: dayAfter(utcDay, 30),
        netHalalas: 10_000,
        vatHalalas: 0,
      },
      { as: 'accountant' },
    )
    await ok(200, 'POST', `/accounting/supplier-bills/${_id}/post`, {})
    await ok(200, 'POST', `/accounting/supplier-bills/${_id}/void`, { reason: 'Entered twice' }, { as: 'accountant' })
    expect(await entryOf('supplier_bill_void', _id)).toEqual(documentOn(riyadhDay))
    /* The bill itself keeps the date it was given. */
    expect((await entryOf('supplier_bill', _id)).entry_date).toBe(utcDay)
  })

  it('dates an expense’s payment on the workshop’s day', async () => {
    const { id } = await one<{ id: string }>(
      sql`select id from expenses where org_id = ${SEED.orgId} and code = 'EXP-0044'`,
    )
    await ok(200, 'POST', '/accounting/expenses/EXP-0044/approve', {}, { as: 'accountant' })
    await ok(200, 'POST', `/accounting/expenses/${id}/pay`, {}, { as: 'accountant' })
    expect((await entryOf('expense_payment', id)).entry_date).toBe(riyadhDay)
    expect(await maturitiesOf('expense_payment', id)).toEqual([riyadhDay])
  })

  it('dates an insurance claim’s recognition and settlement on the workshop’s day', async () => {
    /* The seed's approved claim has no approval posting, so paying it makes both. */
    const { id } = await one<{ id: string }>(sql`
      select id from insurance_claims
       where org_id = ${SEED.orgId} and status = 'approved' and deleted_at is null
       order by claim_number limit 1`)
    await ok(200, 'POST', `/insurance-claims/${id}/pay`, {}, { as: 'accountant' })
    for (const source of ['insurance_claim_approval', 'insurance_claim_settlement']) {
      expect((await entryOf(source, id)).entry_date, source).toBe(riyadhDay)
      expect(await maturitiesOf(source, id), source).toEqual([riyadhDay])
    }
  })
})

describe('stock', () => {
  const newPart = (sku: string) =>
    ok<{ _id: string; sku: string }>(201, 'POST', '/inventory', {
      name: `Night part ${sku}`,
      sku,
      priceHalalas: 3_000,
      costHalalas: 2_000,
      openingStock: 5,
    })

  it('dates a goods receipt on the workshop’s day', async () => {
    const part = await newPart('NIGHT-RECEIPT')
    const supplier = await ok(201, 'POST', '/procurement/suppliers', { name: 'Night Parts Co' })
    const order = await ok<{ _id: string; code: string }>(201, 'POST', '/procurement/purchase-orders', {
      supplierId: supplier._id,
      lines: [{ description: 'Discs', partSku: part.sku, qty: 2, unitPriceHalalas: 2_000 }],
    })
    await ok(200, 'POST', `/procurement/purchase-orders/${order.code}/approve`, {}, { as: 'procurement' })
    const line = await one<{ id: string }>(sql`select id from purchase_order_lines where purchase_order_id = ${order._id}`)
    await ok(200, 'POST', `/procurement/purchase-orders/${order.code}/receive`, { lines: [{ lineId: line.id, qty: 2 }] })
    const { source_id } = await one<{ source_id: string }>(
      sql`select source_id from journal_entries where source = 'goods_receipt' and ref = ${order.code}`,
    )
    expect((await entryOf('goods_receipt', source_id)).entry_date).toBe(riyadhDay)
    expect(await maturitiesOf('goods_receipt', source_id)).toEqual([riyadhDay])
  })

  it('dates a stock movement on the workshop’s day', async () => {
    const part = await newPart('NIGHT-MOVE')
    await ok(200, 'POST', `/inventory/${part._id}/movement`, { type: 'out', qty: 1 })
    const movement = await one<{ id: string }>(
      sql`select id from inventory_movements where part_id = ${part._id} and type = 'out'`,
    )
    expect((await entryOf('inventory_movement', movement.id)).entry_date).toBe(riyadhDay)
  })
})

describe('the period lock follows the workshop’s month', () => {
  /* The last UTC day of this month, 22:00: already the 1st in Riyadh. */
  const monthEnd = new Date(Date.UTC(Number(utcDay.slice(0, 4)), Number(utcDay.slice(5, 7)), 0)).toISOString().slice(0, 10)
  const nextMonthDay = dayAfter(monthEnd, 1)

  it('credits an invoice in the new month when the old one is closed, and refuses once the new one is', async () => {
    vi.setSystemTime(new Date(`${monthEnd}T22:00:00Z`))
    const [first, second] = [await draftCreditNote(await issuedInvoice()), await draftCreditNote(await issuedInvoice())]
    await ok(200, 'POST', `/accounting/periods/${monthEnd.slice(0, 7)}/lock`, {})
    try {
      await ok(200, 'POST', `/credit-notes/${first}/issue`, {})
      expect((await entryOf('credit_note', first)).entry_date).toBe(nextMonthDay)

      await ok(200, 'POST', `/accounting/periods/${nextMonthDay.slice(0, 7)}/lock`, {})
      const refused = await call('POST', `/credit-notes/${second}/issue`, {})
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
  it('dates a credit note and a stock movement by its own zone', async () => {
    /* The seed carries no org settings row, so this write creates it. */
    const { _version } = await ok<{ _version: number }>(201, 'PATCH', '/org-settings/org', { timezone: 'Europe/London' })
    try {
      const noteId = await draftCreditNote(await issuedInvoice())
      await ok(200, 'POST', `/credit-notes/${noteId}/issue`, {})
      expect(await entryOf('credit_note', noteId)).toEqual(documentOn(utcDay))
      const part = await ok(201, 'POST', '/inventory', {
        name: 'London part',
        sku: 'LONDON-MOVE',
        priceHalalas: 3_000,
        costHalalas: 2_000,
        openingStock: 5,
      })
      await ok(200, 'POST', `/inventory/${part._id}/movement`, { type: 'out', qty: 1 })
      const movement = await one<{ id: string }>(
        sql`select id from inventory_movements where part_id = ${part._id} and type = 'out'`,
      )
      expect((await entryOf('inventory_movement', movement.id)).entry_date).toBe(utcDay)
    } finally {
      await ok(200, 'PATCH', '/org-settings/org', { timezone: null }, { headers: { 'if-match-version': String(_version) } })
    }
  })
})
