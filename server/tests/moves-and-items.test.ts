/** Moves and items (finance F1-04): Odoo's `account.move` / `account.move.line`
 *  fields on the posted ledger, written once at posting, and the two mutable
 *  twin tables that hold the state a frozen row cannot (`drizzle/0149`).
 *
 *  Through the real routes on the demo organization. Matching a payment against
 *  its invoice is F1-07, so after a payment the invoice's `payment_state` stays
 *  `not_paid`; what this package guarantees is that the payment's own
 *  receivable line starts with its own residual, ready to be matched.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const key = (prefix: string) => `${prefix}-${crypto.randomUUID()}`

function call(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown, idem?: string) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(idem ? { 'idempotency-key': idem } : {}),
    },
    ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
  })
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

interface MoveRow {
  id: string
  code: string
  move_type: string
  partner_id: string | null
  state: string | null
  status: string
  invoice_date: string | null
  invoice_date_due: string | null
  reversed_entry_id: string | null
}

async function moveOf(source: string, sourceId: string): Promise<MoveRow> {
  const found = await rows<MoveRow>(sql`
    select id, code, move_type, partner_id, state, status,
           invoice_date::text as invoice_date, invoice_date_due::text as invoice_date_due, reversed_entry_id
      from journal_entries
     where org_id = ${SEED.orgId} and source = ${source} and source_id = ${sourceId} and deleted_at is null`)
  expect(found, `${source} ${sourceId}`).toHaveLength(1)
  return found[0]!
}

interface ItemRow {
  id: string
  account_code: string
  debit_halalas: string
  credit_halalas: string
  partner_id: string | null
  name: string | null
  date_maturity: string | null
  residual: string | null
  matching_number: string | null
}

async function itemsOf(entryId: string): Promise<ItemRow[]> {
  return rows<ItemRow>(sql`
    select l.id, l.account_code, l.debit_halalas, l.credit_halalas, l.partner_id, l.name,
           l.date_maturity::text as date_maturity,
           r.amount_residual_halalas as residual, r.matching_number
      from journal_lines l
      left join journal_line_reconcile_state r on r.journal_line_id = l.id and r.org_id = l.org_id
     where l.journal_entry_id = ${entryId}
     order by l.sort`)
}

async function paymentStateOf(entryId: string) {
  const found = await rows<{ payment_state: string; amount_residual_halalas: string }>(sql`
    select payment_state, amount_residual_halalas from journal_entry_payment_state where journal_entry_id = ${entryId}`)
  return found[0] ?? null
}

async function issueInvoice(): Promise<{ _id: string; totalHalalas: number; customerId: string | null; code: string }> {
  const owner = await harness.token('owner')
  const created = await call(
    'POST',
    '/invoices',
    owner,
    {
      customerName: 'Moves Test Customer',
      dueDate: '2026-12-31',
      lines: [{ description: 'Brake pads', kind: 'part', qty: 2, unitPriceHalalas: 18_500 }],
    },
    key('inv'),
  )
  expect(created.statusCode, created.body).toBe(201)
  const draft = created.json() as { _id: string }
  const issued = await call('POST', `/invoices/${draft._id}/issue`, owner, {})
  expect(issued.statusCode, issued.body).toBe(200)
  const [row] = await rows<{ customer_id: string | null; code: string }>(
    sql`select customer_id, code from invoices where id = ${draft._id}`,
  )
  return { ...(issued.json() as { _id: string; totalHalalas: number }), customerId: row!.customer_id, code: row!.code }
}

describe('a customer invoice is an out_invoice move', () => {
  it('carries its dates and the receivable line carries its maturity', async () => {
    const invoice = await issueInvoice()
    const move = await moveOf('invoice', invoice._id)
    expect(move.move_type).toBe('out_invoice')
    expect(move.status).toBe('posted')
    expect(move.state).toBe('posted')
    expect(move.partner_id).toBe(invoice.customerId)
    expect(move.invoice_date_due).toBe('2026-12-31')
    expect(move.invoice_date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(move.reversed_entry_id).toBeNull()

    const items = await itemsOf(move.id)
    const receivable = items.find((item) => item.account_code === '1100')!
    expect(receivable.date_maturity).toBe('2026-12-31')
    expect(receivable.partner_id).toBe(invoice.customerId)
    expect(receivable.name).toBe(`Invoice ${invoice.code}`)
    // The invoice's own twin: not paid, the whole receivable open.
    expect(await paymentStateOf(move.id)).toEqual({
      payment_state: 'not_paid',
      amount_residual_halalas: String(invoice.totalHalalas),
    })
    // The receivable line (reconcilable) has a reconcile row with residual = debit;
    // revenue and VAT lines (not reconcilable) have none.
    expect(Number(receivable.residual)).toBe(invoice.totalHalalas)
    expect(receivable.matching_number).toBeNull()
    for (const item of items.filter((i) => i.account_code !== '1100')) expect(item.residual).toBeNull()
  })

  it('a payment is a plain entry whose receivable line is matched against the invoice', async () => {
    const invoice = await issueInvoice()
    const paid = await call(
      'POST',
      `/invoices/${invoice._id}/payments`,
      await harness.token('owner'),
      { amountHalalas: 20_000, method: 'Cash' },
      key('pay'),
    )
    expect(paid.statusCode, paid.body).toBe(201)
    const [payment] = await rows<{ id: string }>(sql`select id from payments where invoice_id = ${invoice._id}`)
    const move = await moveOf('payment', payment!.id)
    expect(move.move_type).toBe('entry')
    expect(move.partner_id).toBe(invoice.customerId)
    const receivable = (await itemsOf(move.id)).find((item) => item.account_code === '1100')!
    /* F1-07: the payment's receivable line (−20 000 when posted) is matched
     * against the invoice's at once, so nothing is left open on it. */
    expect(Number(receivable.residual)).toBe(0)
    expect(receivable.partner_id).toBe(invoice.customerId)
    expect(receivable.date_maturity).toBeTruthy()
    // A plain entry has no payment-state twin; matching moves the invoice's.
    expect(await paymentStateOf(move.id)).toBeNull()
    const invoiceMove = await moveOf('invoice', invoice._id)
    // F1-06: settling the invoice moves its payment-state twin (the twin is mutable; the posted entry is not).
    expect((await paymentStateOf(invoiceMove.id))?.payment_state).toBe('partial')
  })
})

describe('a credit note is an out_refund move naming the entry it reverses', () => {
  it('sets reversed_entry_id on the reversal and never on the original', async () => {
    const invoice = await issueInvoice()
    const accountant = await harness.token('accountant')
    const draft = await call('POST', `/invoices/${invoice._id}/credit-notes`, accountant, {
      reasonCode: 'returned',
      reason: 'Customer returned the part',
    })
    expect(draft.statusCode, draft.body).toBe(201)
    const noteId = (draft.json() as { _id: string })._id
    expect((await call('POST', `/credit-notes/${noteId}/issue`, accountant, {})).statusCode).toBe(200)

    const original = await moveOf('invoice', invoice._id)
    const reversal = await moveOf('credit_note', noteId)
    expect(reversal.move_type).toBe('out_refund')
    expect(reversal.reversed_entry_id).toBe(original.id)
    expect(reversal.partner_id).toBe(invoice.customerId)
    expect(original.reversed_entry_id).toBeNull()
    /* F1-06: the note's own twin follows what it settled — applied in full to
     * the unpaid invoice, nothing is left on it. */
    expect((await paymentStateOf(reversal.id))?.payment_state).toBe('paid')
  })
})

describe('a supplier bill is an in_invoice move', () => {
  it('names the supplier, the due date and the payable line’s maturity', async () => {
    const owner = await harness.token('owner')
    const supplier = await call('POST', '/procurement/suppliers', owner, { name: 'Moves Parts Co' })
    expect(supplier.statusCode, supplier.body).toBe(201)
    const supplierId = (supplier.json() as { _id: string })._id
    /* Finance F1-05: new postings name the supplier's partner, not the
     * suppliers row. */
    const [partner] = await rows<{ id: string }>(sql`select id from partners where supplier_id = ${supplierId}`)
    const partnerId = partner!.id
    const accountant = await harness.token('accountant')
    const created = await call('POST', '/accounting/supplier-bills', accountant, {
      supplierId,
      supplierBillNumber: `MV-${Date.now()}`,
      billDate: '2025-02-01',
      dueDate: '2031-03-03',
      netHalalas: 100_000,
      vatHalalas: 15_000,
      supplierVatNumber: '300000000000003',
    })
    expect(created.statusCode, created.body).toBe(201)
    const bill = created.json() as { _id: string }
    expect((await call('POST', `/accounting/supplier-bills/${bill._id}/post`, owner, {})).statusCode).toBe(200)

    const move = await moveOf('supplier_bill', bill._id)
    expect(move.move_type).toBe('in_invoice')
    expect(move.partner_id).toBe(partnerId)
    expect(move.invoice_date).toBe('2025-02-01')
    expect(move.invoice_date_due).toBe('2031-03-03')
    const payable = (await itemsOf(move.id)).find((item) => item.account_code === '2000')!
    expect(payable.date_maturity).toBe('2031-03-03')
    expect(payable.partner_id).toBe(partnerId)
    expect(Number(payable.residual)).toBe(-115_000)
    expect(await paymentStateOf(move.id)).toEqual({ payment_state: 'not_paid', amount_residual_halalas: '115000' })

    // Voiding it posts an in_refund naming the bill's entry.
    const voided = await call('POST', `/accounting/supplier-bills/${bill._id}/void`, owner, { reason: 'Entered twice' })
    expect(voided.statusCode, voided.body).toBe(200)
    const reversal = await moveOf('supplier_bill_void', bill._id)
    expect(reversal.move_type).toBe('in_refund')
    expect(reversal.reversed_entry_id).toBe(move.id)
    expect(reversal.partner_id).toBe(partnerId)
  })
})

describe('a vendor bill linked to a received order is owed in full', () => {
  it('starts its payment-state twin at the whole bill, not just the remainder its own payable line carries', async () => {
    const owner = await harness.token('owner')
    const procurement = await harness.token('procurement')
    const accountant = await harness.token('accountant')
    const supplier = await call('POST', '/procurement/suppliers', owner, { name: 'Moves Linked Parts Co' })
    expect(supplier.statusCode, supplier.body).toBe(201)
    const supplierId = (supplier.json() as { _id: string })._id

    const raised = await call('POST', '/procurement/purchase-orders', owner, {
      supplierId,
      lines: [{ description: 'Brake pads', qty: 2, unitPriceHalalas: 5_000 }],
    })
    expect(raised.statusCode, raised.body).toBe(201)
    const po = raised.json() as { code: string; _id: string }
    expect((await call('POST', `/procurement/purchase-orders/${po.code}/approve`, procurement, {})).statusCode).toBe(200)
    const lines = await call('GET', `/procurement/purchase-orders/${po.code}/lines`, procurement)
    const lineId = ((lines.json() as { rows: { _id: string }[] }).rows[0]!)._id
    const received = await call(
      'POST',
      `/procurement/purchase-orders/${po.code}/receive`,
      procurement,
      { lines: [{ lineId, qty: 2 }] },
      key('recv'),
    )
    expect(received.statusCode, received.body).toBe(200)

    // Net 10,000 is wholly accrued by the receipt; the bill's own entry carries
    // only the VAT on its payable line.
    const created = await call('POST', '/accounting/supplier-bills', accountant, {
      supplierId,
      purchaseOrderId: po._id,
      supplierBillNumber: `MVL-${Date.now()}`,
      billDate: '2025-02-01',
      dueDate: '2031-03-03',
      netHalalas: 10_000,
      vatHalalas: 1_500,
      supplierVatNumber: '300000000000003',
    })
    expect(created.statusCode, created.body).toBe(201)
    const bill = created.json() as { _id: string }
    expect((await call('POST', `/accounting/supplier-bills/${bill._id}/post`, owner, {})).statusCode).toBe(200)

    const move = await moveOf('supplier_bill', bill._id)
    const payable = (await itemsOf(move.id)).find((item) => item.account_code === '2000')!
    expect(Number(payable.credit_halalas)).toBe(1_500)
    expect(await paymentStateOf(move.id)).toEqual({ payment_state: 'not_paid', amount_residual_halalas: '11500' })
  })
})

describe('the presenter shows the new fields', () => {
  it('lists moveType, state, partner, dates, paymentState and the residual; legacy rows derive state', async () => {
    const invoice = await issueInvoice()
    const move = await moveOf('invoice', invoice._id)
    const res = await call('GET', `/accounting/journal-entries/${move.id}`, await harness.token('accountant'))
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({
      moveType: 'out_invoice',
      state: 'posted',
      partnerId: invoice.customerId,
      invoiceDateDue: '2026-12-31',
      reversedEntryId: null,
      paymentState: 'not_paid',
      amountResidualHalalas: invoice.totalHalalas,
    })

    // A plain entry has no payment state; its state is still the Odoo word.
    const list = await call('GET', '/accounting/journal-entries?pageSize=100', await harness.token('accountant'))
    expect(list.statusCode, list.body).toBe(200)
    const entries = (list.json() as { rows: Record<string, unknown>[] }).rows
    const plain = entries.find((row) => row.moveType === 'entry')
    expect(plain, 'a plain entry exists').toBeTruthy()
    expect(plain!.paymentState).toBeNull()
    expect(plain!.amountResidualHalalas).toBeNull()
    expect(['draft', 'posted', 'cancel']).toContain(plain!.state)
  })
})
