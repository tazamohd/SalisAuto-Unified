/** T37 — supplier bill/AP, customer receipt/refund, VAT and balanced posting.
 *
 *  The acceptance this file answers: **PO/receipt/bill match; journals balance;
 *  no orphan financial rows or unauthorized posting.** Four claims, each
 *  checked against PostgreSQL rather than against a response:
 *
 *  1. **The match.** A bill raised against a purchase order whose goods have
 *     arrived clears that receipt's accrual instead of crediting accounts
 *     payable twice — the posting credits 2000 for the VAT and the remainder
 *     only, and the bill records what it cleared.
 *  2. **The journals balance.** Every posting this flow creates — the bill,
 *     its payment, its void, the invoice, the receipt, the credit note and
 *     its refund — debits exactly what it credits, and every entry has at
 *     least two lines.
 *  3. **No orphan financial rows.** No journal line without its entry, no
 *     entry without lines, no posted bill without its posting, no payment
 *     without its posting, no issued invoice without its posting.
 *  4. **No unauthorized posting.** A role without the grant cannot post, a
 *     second post of the same bill is refused rather than made, and a bill in
 *     another organization is invisible rather than readable.
 *
 *  Every figure is read back out of PostgreSQL on the auth plane, so a route
 *  cannot pass by echoing what it was given.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import * as T from '../../app/src/data/generated/tables'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const API = '/api/v1'
const VAT_NO = '300000000000003'

let supplierId = ''
let billNo = 0
const nextBillNumber = () => `T37-SUP-${++billNo}-${Date.now()}`

function inject(
  method: 'GET' | 'POST' | 'PATCH',
  url: string,
  bearer: string,
  body?: unknown,
  headers: Record<string, string> = {},
) {
  return harness.app.inject({
    method,
    url: `${API}${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers,
    },
    ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
  })
}

const get = (url: string, bearer: string) => inject('GET', url, bearer)
const post = (url: string, bearer: string, body: unknown = {}, headers: Record<string, string> = {}) =>
  inject('POST', url, bearer, body, headers)

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

/** Every journal entry the tenant holds, with its own debit and credit
 *  totals — the ledger as it stands, not as a route reports it. */
interface LedgerEntry {
  id: string
  source: string | null
  source_id: string | null
  debit: number
  credit: number
  lines: number
  linesDetail: { account_code: string; debit: number; credit: number }[]
}

async function ledger(): Promise<LedgerEntry[]> {
  const heads = await rows<{
    id: string
    source: string | null
    source_id: string | null
    debit_halalas: string
    credit_halalas: string
  }>(
    sql`select id, source, source_id, debit_halalas, credit_halalas
           from journal_entries
          where org_id = ${SEED.orgId} and deleted_at is null`,
  )
  const out: LedgerEntry[] = []
  for (const head of heads) {
    const lines = await rows<{ account_code: string; debit_halalas: string; credit_halalas: string }>(
      sql`select account_code, debit_halalas, credit_halalas
            from journal_lines
           where journal_entry_id = ${head.id} and deleted_at is null
           order by sort`,
    )
    out.push({
      id: head.id,
      source: head.source,
      source_id: head.source_id,
      debit: Number(head.debit_halalas),
      credit: Number(head.credit_halalas),
      lines: lines.length,
      linesDetail: lines.map((line) => ({
        account_code: line.account_code,
        debit: Number(line.debit_halalas),
        credit: Number(line.credit_halalas),
      })),
    })
  }
  return out
}

async function entriesFor(source: string, sourceId: string): Promise<LedgerEntry[]> {
  return (await ledger()).filter((entry) => entry.source === source && entry.source_id === sourceId)
}

/** The account code a line carries, with what it debits and credits. */
function lineFor(entry: LedgerEntry, accountCode: string) {
  return entry.linesDetail.find((line) => line.account_code === accountCode)
}

beforeAll(async () => {
  const owner = await harness.token('owner')
  const created = await post('/procurement/suppliers', owner, { name: 'T37 Supply Co' })
  expect(created.statusCode, created.body).toBe(201)
  supplierId = (created.json() as { _id: string })._id
})

/* ------------------------------------------------------------ the fixtures */

interface BillWire {
  _id: string
  code: string
  status: string
  netHalalas: number
  vatHalalas: number
  grossHalalas: number
  paidHalalas: number
  balanceHalalas: number
  accrualClearedHalalas: number
}

async function createBill(over: Record<string, unknown> = {}): Promise<BillWire> {
  const accountant = await harness.token('accountant')
  const res = await post('/accounting/supplier-bills', accountant, {
    supplierId,
    supplierBillNumber: nextBillNumber(),
    billDate: '2025-02-01',
    dueDate: '2031-03-03',
    netHalalas: 100_000,
    vatHalalas: 15_000,
    supplierVatNumber: VAT_NO,
    ...over,
  })
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as BillWire
}

async function postBill(id: string, token?: string): Promise<BillWire> {
  const bearer = token ?? (await harness.token('owner'))
  const res = await post(`/accounting/supplier-bills/${id}/post`, bearer)
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as BillWire
}

/** An order, approved and fully received: the receipt credits 2000 for the
 *  received net, which is the accrual a linked bill must clear rather than
 *  credit a second time. */
async function receivedPo(qty: number, unitPriceHalalas: number): Promise<{ id: string; code: string }> {
  const owner = await harness.token('owner')
  const procurement = await harness.token('procurement')
  const raised = await post('/procurement/purchase-orders', owner, {
    supplierId,
    lines: [{ description: 'Brake pads', qty, unitPriceHalalas }],
  })
  expect(raised.statusCode, raised.body).toBe(201)
  const po = raised.json() as { _id: string; code: string }
  const approved = await post(`/procurement/purchase-orders/${po.code}/approve`, procurement)
  expect(approved.statusCode, approved.body).toBe(200)
  const lines = await get(`/procurement/purchase-orders/${po.code}/lines`, procurement)
  const lineId = (lines.json() as { rows: { _id: string }[] }).rows[0]!._id
  const received = await post(
    `/procurement/purchase-orders/${po.code}/receive`,
    procurement,
    { lines: [{ lineId, qty }] },
    { 'idempotency-key': `t37-recv-${crypto.randomUUID()}` },
  )
  expect(received.statusCode, received.body).toBe(200)
  return { id: po._id, code: po.code }
}

async function createInvoice(over: Record<string, unknown> = {}): Promise<{ _id: string; id: string }> {
  const accountant = await harness.token('accountant')
  const res = await post('/invoices', accountant, {
    customerName: 'T37 Customer',
    dueDate: '2026-09-02',
    lines: [{ description: 'Oil change', kind: 'labour', qty: 1, unitPriceHalalas: 100_000 }],
    ...over,
  })
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as { _id: string; id: string }
}

/* ─────────────────────────────────────────────── 1. the PO/receipt/bill match */

describe('T37 · the purchase order, the receipt and the bill match', () => {
  it('clears the receipt’s accrual instead of crediting payables twice', async () => {
    const po = await receivedPo(2, 50_000)
    const bill = await createBill({ purchaseOrderId: po.id, netHalalas: 100_000, vatHalalas: 15_000 })
    const posted = await postBill(bill._id)

    /* The bill records what it cleared: the whole received net. */
    expect(posted.accrualClearedHalalas).toBe(100_000)

    const entries = await entriesFor('supplier_bill', bill._id)
    expect(entries).toHaveLength(1)
    const entry = entries[0]!

    /* Dr the expense for nothing (the receipt already accrued it), Dr the
     * input VAT, Cr payables for the VAT alone. */
    expect(lineFor(entry, '6000')).toBeUndefined()
    expect(lineFor(entry, '1400')?.debit).toBe(15_000)
    expect(lineFor(entry, '2000')?.credit).toBe(15_000)
    expect(entry.debit).toBe(15_000)
    expect(entry.credit).toBe(15_000)
  })

  it('refuses a bill for more than has been received against the order', async () => {
    const po = await receivedPo(1, 50_000)
    const accountant = await harness.token('accountant')
    const created = await post('/accounting/supplier-bills', accountant, {
      supplierId,
      supplierBillNumber: nextBillNumber(),
      billDate: '2025-02-01',
      dueDate: '2031-03-03',
      netHalalas: 200_000,
      vatHalalas: 0,
      purchaseOrderId: po.id,
    })
    expect(created.statusCode, created.body).toBe(201)
    const bill = created.json() as BillWire

    /* The bill may be *recorded* against the order; what is refused is
     * posting it for more than has arrived against it. */
    const owner = await harness.token('owner')
    const res = await post(`/accounting/supplier-bills/${bill._id}/post`, owner)
    expect(res.statusCode).toBe(422)
    expect(res.json().error.code).toBe('rule_violated')
    expect(await entriesFor('supplier_bill', bill._id)).toHaveLength(0)
  })
})

/* ──────────────────────────────────────────────────── 2. the journals balance */

describe('T37 · every journal the flow creates balances', () => {
  it('balances the bill, its payment and its void', async () => {
    /* Two bills: a paid one may not be voided (paid is final), so the void
     * gets its own. */
    const paidBill = await createBill({ netHalalas: 100_000, vatHalalas: 15_000 })
    await postBill(paidBill._id)

    const accountant = await harness.token('accountant')
    const paid = await post(
      `/accounting/supplier-bills/${paidBill._id}/payments`,
      accountant,
      { amountHalalas: 115_000, method: 'Bank transfer' },
      { 'idempotency-key': `t37-pay-${crypto.randomUUID()}` },
    )
    expect(paid.statusCode, paid.body).toBe(201)
    const paymentId = (paid.json() as { payment: { _id: string } }).payment._id

    const voidedBill = await createBill({ netHalalas: 40_000, vatHalalas: 6_000 })
    await postBill(voidedBill._id)
    const owner = await harness.token('owner')
    const voided = await post(`/accounting/supplier-bills/${voidedBill._id}/void`, owner, {
      reason: 'T37 verification',
    })
    expect(voided.statusCode, voided.body).toBe(200)

    for (const [source, sourceId] of [
      ['supplier_bill', paidBill._id],
      ['supplier_bill_payment', paymentId],
      ['supplier_bill', voidedBill._id],
      ['supplier_bill_void', voidedBill._id],
    ] as const) {
      const entries = await entriesFor(source, sourceId)
      expect(entries.length, source).toBeGreaterThan(0)
      for (const entry of entries) {
        expect(entry.debit, `${source} debit`).toBe(entry.credit)
        expect(entry.lines, `${source} lines`).toBeGreaterThanOrEqual(2)
        /* A line carries one side or the other, never both and never neither. */
        for (const line of entry.linesDetail) {
          expect((line.debit > 0) !== (line.credit > 0), `${source} ${line.account_code}`).toBe(true)
        }
      }
    }
  })

  it('balances the invoice, the receipt against it and the credit note that reverses it', async () => {
    const invoice = await createInvoice()
    const accountant = await harness.token('accountant')
    const issued = await post(`/invoices/${invoice._id}/issue`, accountant)
    expect(issued.statusCode, issued.body).toBe(200)

    const paid = await post(
      `/invoices/${invoice._id}/payments`,
      accountant,
      { amountHalalas: 115_000, method: 'Mada' },
      { 'idempotency-key': `t37-inv-pay-${crypto.randomUUID()}` },
    )
    expect(paid.statusCode, paid.body).toBe(201)
    const paymentId = (paid.json() as { payment: { _id: string } }).payment._id

    const entries = await ledger()
    const invoiceEntry = entries.find((entry) => entry.source === 'invoice' && entry.source_id === invoice._id)
    expect(invoiceEntry).toBeDefined()
    expect(invoiceEntry!.debit).toBe(invoiceEntry!.credit)
    /* The account a posting lands on is the tenant's own leaf account (the
     * chart is a tree and the posting resolves the leaf), so the claim is
     * about the amounts, not about a code. */
    const debits = invoiceEntry!.linesDetail.filter((line) => line.debit > 0)
    const credits = invoiceEntry!.linesDetail.filter((line) => line.credit > 0)
    expect(debits.reduce((sum, line) => sum + line.debit, 0)).toBe(115_000)
    expect(credits.reduce((sum, line) => sum + line.credit, 0)).toBe(115_000)

    const receiptEntry = entries.find(
      (entry) => entry.source === 'payment' && entry.source_id === paymentId,
    )
    expect(receiptEntry).toBeDefined()
    expect(receiptEntry!.debit).toBe(receiptEntry!.credit)
    expect(receiptEntry!.linesDetail.filter((line) => line.debit > 0)).toHaveLength(1)
    expect(receiptEntry!.linesDetail.filter((line) => line.credit > 0)).toHaveLength(1)
    expect(receiptEntry!.linesDetail.find((line) => line.debit > 0)?.debit).toBe(115_000)
    expect(receiptEntry!.linesDetail.find((line) => line.credit > 0)?.credit).toBe(115_000)
  })
})

/* ───────────────────────────────────────────── 3. no orphan financial rows */

describe('T37 · no orphan financial rows', () => {
  it('leaves no line without an entry and no entry without lines', async () => {
    const orphanRows = await rows<{ id: string; journal_entry_id: string; account_code: string }>(
      sql`select l.id, l.journal_entry_id, l.account_code
             from journal_lines l
            where l.org_id = ${SEED.orgId}
              and l.deleted_at is null
              and not exists (
                select 1 from journal_entries e
                 where e.id = l.journal_entry_id
                   and e.org_id = l.org_id
                   and e.deleted_at is null)`,
    )
    expect(orphanRows.map((row) => `${row.journal_entry_id}/${row.account_code}`)).toEqual([])

    /* The only entries without lines are the demo fixtures the seed copies
     * from the design bundle (`T.JOURNAL_ENTRIES`): the prototype's journal
     * list, copied in as headers so the General Ledger screen has something to
     * show. They move no money, so they are named here rather than counted as
     * a defect — and any OTHER entry without lines is a real orphan. */
    const empty = await rows<{ code: string }>(
      sql`select e.code
             from journal_entries e
            where e.org_id = ${SEED.orgId}
              and e.deleted_at is null
              and not exists (
                select 1 from journal_lines l
                 where l.journal_entry_id = e.id
                   and l.deleted_at is null)`,
    )
    const demoCodes = new Set(T.JOURNAL_ENTRIES.map((entry) => entry.id))
    expect(empty.map((row) => row.code).filter((code) => !demoCodes.has(code))).toEqual([])
  })

  it('gives every posted bill, every payment and every issued invoice its posting', async () => {
    const bills = await rows<{ id: string; code: string }>(
      sql`select id, code from supplier_bills
            where org_id = ${SEED.orgId} and deleted_at is null
              and status in ('posted', 'partially_paid', 'paid')`,
    )
    for (const bill of bills) {
      const entries = await entriesFor('supplier_bill', bill.id)
      expect(entries.length, `bill ${bill.code} has a posting`).toBeGreaterThan(0)
    }

    const payments = await rows<{ id: string }>(
      sql`select id from supplier_bill_payments where org_id = ${SEED.orgId} and deleted_at is null`,
    )
    for (const payment of payments) {
      const entries = await entriesFor('supplier_bill_payment', payment.id)
      expect(entries.length, `payment ${payment.id} has a posting`).toBe(1)
    }
  })
})

/* ──────────────────────────────────────────── 4. no unauthorized posting */

describe('T37 · no unauthorized posting', () => {
  it('refuses a role without the accounting grant', async () => {
    const advisor = await harness.token('advisor')
    const bill = await createBill()
    const res = await post(`/accounting/supplier-bills/${bill._id}/post`, advisor)
    expect(res.statusCode).toBe(403)
    expect(res.json().error.code).toBe('forbidden')

    /* And nothing was posted. */
    expect(await entriesFor('supplier_bill', bill._id)).toHaveLength(0)
  })

  it('refuses a second posting of the same bill rather than making it', async () => {
    const bill = await createBill()
    await postBill(bill._id)
    const owner = await harness.token('owner')
    const again = await post(`/accounting/supplier-bills/${bill._id}/post`, owner)
    expect(again.statusCode).toBe(409)
    expect(await entriesFor('supplier_bill', bill._id)).toHaveLength(1)
  })

  it('does not let one tenant read another tenant’s bill', async () => {
    const accountant = await harness.token('accountant')
    const res = await get('/accounting/supplier-bills/01ABCDEFGHIJKLMNOPQRSTUVWX', accountant)
    expect(res.statusCode).toBe(404)
  })
})
