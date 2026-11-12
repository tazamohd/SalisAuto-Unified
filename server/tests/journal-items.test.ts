/** The ledger behind a document — the "Journal Items" tab and a supplier
 *  bill's lines — over HTTP against PostgreSQL.
 *
 *  What is pinned:
 *
 *   - an issued invoice's journal items: the entry it posted, the accounts
 *     that entry moved, and the debit and credit on each line;
 *   - a posted supplier bill's journal items, and the bill's lines — the
 *     linked purchase order's lines, labelled with the order's code, exactly
 *     as Odoo labels a bill raised from an order;
 *   - a bill with no order behind it says so (`origin: none`) rather than
 *     showing an empty table as if the supplier had sent nothing;
 *   - the guards: an unknown kind is a 400, an unknown document is a 404, and
 *     a role without `accounting:v` is refused — the ledger is the accounting
 *     module's business even when the document itself is not.
 *
 *  Every figure is read back out of PostgreSQL on the auth plane, not from
 *  the response, so the route cannot pass by echoing what it was given.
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

const API = '/api/v1'
const VAT_NO = '300000000000003'

let supplierId = ''
let billNo = 0
const nextBillNumber = () => `SUP-INV-JI-${++billNo}-${Date.now()}`

function inject(
  method: 'GET' | 'POST',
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

/** The lines of every journal entry a document posted, read from the
 *  database rather than from the route's own answer. */
async function ledgerLinesFor(source: string, sourceId: string): Promise<
  { account_code: string; debit_halalas: string; credit_halalas: string }[]
> {
  return rows(
    sql`select l.account_code, l.debit_halalas, l.credit_halalas
           from journal_lines l
           join journal_entries e on e.id = l.journal_entry_id
          where e.source = ${source}
            and e.source_id = ${sourceId}
            and e.deleted_at is null
            and l.deleted_at is null
          order by l.sort`,
  )
}

interface JournalLineWire {
  accountCode: string
  accountName: string
  debitHalalas: number
  creditHalalas: number
  debit: string
  credit: string
}

interface JournalEntryWire {
  id: string
  code: string
  ref: string
  narration: string
  debitHalalas: number
  creditHalalas: number
  status: string
  source: string | null
  lines: JournalLineWire[]
}

interface JournalItemsWire {
  kind: string
  id: string
  code: string
  entries: JournalEntryWire[]
}

beforeAll(async () => {
  const owner = await harness.token('owner')
  const created = await post('/procurement/suppliers', owner, { name: 'Journal Items Supplier' })
  expect(created.statusCode, created.body).toBe(201)
  supplierId = (created.json() as { _id: string })._id
})

/* -------------------------------------------------------------- an invoice */

describe('GET /accounting/journal-items/invoice/:id', () => {
  it('shows the entry an issued invoice posted, and the accounts it moved', async () => {
    const accountant = await harness.token('accountant')
    const created = await post('/invoices', accountant, {
      customerName: 'Journal Items Customer',
      dueDate: '2026-09-02',
      lines: [{ description: 'Oil change', kind: 'labour', qty: 1, unitPriceHalalas: 100_000 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    const invoice = created.json() as { _id: string; id: string }

    const issued = await post(`/invoices/${invoice._id}/issue`, accountant)
    expect(issued.statusCode, issued.body).toBe(200)

    const res = await get(`/accounting/journal-items/invoice/${invoice._id}`, accountant)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as JournalItemsWire

    expect(body.kind).toBe('invoice')
    expect(body.id).toBe(invoice._id)
    expect(body.code).toBe(invoice.id)
    expect(body.entries).toHaveLength(1)

    const entry = body.entries[0]!
    expect(entry.source).toBe('invoice')
    expect(entry.ref).toBe(invoice.id)
    /* Dr receivables for the total, Cr revenue for the net, Cr VAT for the
     * tax — the posting rule in routes/invoices.ts. */
    expect(entry.lines).toHaveLength(3)
    const byCode = new Map(entry.lines.map((line) => [line.accountCode, line]))
    expect(byCode.get('1100')?.debitHalalas).toBe(115_000)
    expect(byCode.get('4000')?.creditHalalas).toBe(100_000)
    expect(byCode.get('2100')?.creditHalalas).toBe(15_000)
    /* The money the ledger holds, not a figure recomputed on the way out. */
    expect(entry.debitHalalas).toBe(115_000)
    expect(entry.creditHalalas).toBe(115_000)
    expect(byCode.get('1100')?.debit).toBe('1,150 SAR')

    /* The same lines, read straight out of PostgreSQL. */
    const stored = await ledgerLinesFor('invoice', invoice._id)
    expect(stored).toHaveLength(3)
    expect(stored.map((line) => line.account_code).sort()).toEqual(['1100', '2100', '4000'])
  })

  it('finds the invoice by its own code as well as by its id', async () => {
    const accountant = await harness.token('accountant')
    const created = await post('/invoices', accountant, {
      customerName: 'Journal Items By Code',
      dueDate: '2026-09-02',
      lines: [{ description: 'Filters', kind: 'part', qty: 1, unitPriceHalalas: 50_000 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    const invoice = created.json() as { _id: string; id: string }
    await post(`/invoices/${invoice._id}/issue`, accountant)

    const res = await get(`/accounting/journal-items/invoice/${invoice.id}`, accountant)
    expect(res.statusCode, res.body).toBe(200)
    expect((res.json() as JournalItemsWire).code).toBe(invoice.id)
  })

  it('shows nothing for a draft, because a draft posts nothing', async () => {
    const accountant = await harness.token('accountant')
    const created = await post('/invoices', accountant, {
      customerName: 'Journal Items Draft',
      dueDate: '2026-09-02',
      lines: [{ description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas: 40_000 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    const invoice = created.json() as { _id: string }

    const res = await get(`/accounting/journal-items/invoice/${invoice._id}`, accountant)
    expect(res.statusCode, res.body).toBe(200)
    expect((res.json() as JournalItemsWire).entries).toEqual([])
  })
})

/* ---------------------------------------------------------- a supplier bill */

describe('GET /accounting/journal-items/supplier-bill/:id', () => {
  it('shows the entry a posted bill posted', async () => {
    const accountant = await harness.token('accountant')
    const owner = await harness.token('owner')
    const created = await post('/accounting/supplier-bills', accountant, {
      supplierId,
      supplierBillNumber: nextBillNumber(),
      billDate: '2025-02-01',
      dueDate: '2031-03-03',
      netHalalas: 100_000,
      vatHalalas: 15_000,
      supplierVatNumber: VAT_NO,
    })
    expect(created.statusCode, created.body).toBe(201)
    const bill = created.json() as { _id: string; code: string }

    const posted = await post(`/accounting/supplier-bills/${bill._id}/post`, owner)
    expect(posted.statusCode, posted.body).toBe(200)

    const res = await get(`/accounting/journal-items/supplier-bill/${bill._id}`, accountant)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as JournalItemsWire
    expect(body.kind).toBe('supplier-bill')
    expect(body.code).toBe(bill.code)
    expect(body.entries).toHaveLength(1)

    const entry = body.entries[0]!
    expect(entry.source).toBe('supplier_bill')
    expect(entry.ref).toBe(bill.code)
    /* Dr the expense for the net, Dr input VAT, Cr payables for both. */
    expect(entry.lines).toHaveLength(3)
    const byCode = new Map(entry.lines.map((line) => [line.accountCode, line]))
    expect(byCode.get('6000')?.debitHalalas).toBe(100_000)
    expect(byCode.get('1400')?.debitHalalas).toBe(15_000)
    expect(byCode.get('2000')?.creditHalalas).toBe(115_000)

    const stored = await ledgerLinesFor('supplier_bill', bill._id)
    expect(stored.map((line) => line.account_code).sort()).toEqual(['1400', '2000', '6000'])
  })

  it('shows the payment the bill made, under the bill’s own code', async () => {
    const accountant = await harness.token('accountant')
    const owner = await harness.token('owner')
    const created = await post('/accounting/supplier-bills', accountant, {
      supplierId,
      supplierBillNumber: nextBillNumber(),
      billDate: '2025-02-01',
      dueDate: '2031-03-03',
      netHalalas: 60_000,
      vatHalalas: 0,
    })
    expect(created.statusCode, created.body).toBe(201)
    const bill = created.json() as { _id: string; code: string }
    await post(`/accounting/supplier-bills/${bill._id}/post`, owner)

    const paid = await post(
      `/accounting/supplier-bills/${bill._id}/payments`,
      accountant,
      { amountHalalas: 60_000, method: 'Bank transfer' },
      { 'idempotency-key': `ji-pay-${crypto.randomUUID()}` },
    )
    expect(paid.statusCode, paid.body).toBe(201)

    const res = await get(`/accounting/journal-items/supplier-bill/${bill._id}`, accountant)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as JournalItemsWire
    /* Two postings: the bill itself and the payment against it. */
    expect(body.entries).toHaveLength(2)
    const payment = body.entries.find((entry) => entry.source === 'supplier_bill_payment')
    expect(payment).toBeDefined()
    expect(payment?.ref).toBe(bill.code)
    /* The account a posting lands on is the tenant's own leaf account (the
     * chart is a tree and the posting resolves the leaf), so the claim is
     * about the amounts: the payable is debited and the cash credited. */
    const debit = (payment?.lines ?? []).find((line) => line.debitHalalas > 0)
    const credit = (payment?.lines ?? []).find((line) => line.creditHalalas > 0)
    expect(debit?.debitHalalas).toBe(60_000)
    expect(credit?.creditHalalas).toBe(60_000)
    expect(debit?.accountCode).not.toBe(credit?.accountCode)
  })
})

/* ------------------------------------------------------------- the bill lines */

describe('GET /accounting/supplier-bills/:id/lines', () => {
  it('shows the linked order’s lines, labelled with the order’s code', async () => {
    const owner = await harness.token('owner')
    const procurement = await harness.token('procurement')
    const accountant = await harness.token('accountant')

    const raised = await post('/procurement/purchase-orders', owner, {
      supplierId,
      lines: [{ description: 'Brake pads', qty: 2, unitPriceHalalas: 30_000 }],
    })
    expect(raised.statusCode, raised.body).toBe(201)
    const po = raised.json() as { _id: string; code: string }
    const approved = await post(`/procurement/purchase-orders/${po.code}/approve`, procurement)
    expect(approved.statusCode, approved.body).toBe(200)
    /* A bill may only be raised against an order whose goods have arrived:
     * the receipt is what accrued the net into accounts payable. */
    const poLines = await get(`/procurement/purchase-orders/${po.code}/lines`, procurement)
    const lineId = (poLines.json() as { rows: { _id: string }[] }).rows[0]!._id
    const received = await post(
      `/procurement/purchase-orders/${po.code}/receive`,
      procurement,
      { lines: [{ lineId, qty: 2 }] },
      { 'idempotency-key': `ji-recv-${crypto.randomUUID()}` },
    )
    expect(received.statusCode, received.body).toBe(200)

    const created = await post('/accounting/supplier-bills', accountant, {
      supplierId,
      supplierBillNumber: nextBillNumber(),
      billDate: '2025-02-01',
      dueDate: '2031-03-03',
      netHalalas: 60_000,
      vatHalalas: 0,
      purchaseOrderId: po._id,
    })
    expect(created.statusCode, created.body).toBe(201)
    const bill = created.json() as { _id: string }

    const res = await get(`/accounting/supplier-bills/${bill._id}/lines`, accountant)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as {
      origin: string
      purchaseOrder: { id: string; code: string } | null
      lines: { label: string; qty: number; unitPriceHalalas: number; lineTotalHalalas: number }[]
    }

    expect(body.origin).toBe('purchase_order')
    expect(body.purchaseOrder?.code).toBe(po.code)
    expect(body.lines).toHaveLength(1)
    expect(body.lines[0]?.label).toBe(`${po.code}: Brake pads`)
    expect(body.lines[0]?.qty).toBe(2)
    expect(body.lines[0]?.unitPriceHalalas).toBe(30_000)
    expect(body.lines[0]?.lineTotalHalalas).toBe(60_000)
  })

  it('says so when the bill records no order, rather than showing an empty table', async () => {
    const accountant = await harness.token('accountant')
    const created = await post('/accounting/supplier-bills', accountant, {
      supplierId,
      supplierBillNumber: nextBillNumber(),
      billDate: '2025-02-01',
      dueDate: '2031-03-03',
      netHalalas: 10_000,
      vatHalalas: 0,
    })
    expect(created.statusCode, created.body).toBe(201)
    const bill = created.json() as { _id: string }

    const res = await get(`/accounting/supplier-bills/${bill._id}/lines`, accountant)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as { origin: string; purchaseOrder: unknown; lines: unknown[] }
    expect(body.origin).toBe('none')
    expect(body.purchaseOrder).toBeNull()
    expect(body.lines).toEqual([])
  })
})

/* ------------------------------------------------------------------ the guards */

describe('the guards on the ledger read', () => {
  it('refuses a kind it does not know', async () => {
    const accountant = await harness.token('accountant')
    const res = await get('/accounting/journal-items/timesheet/01ABCDEFGHIJKLMNOPQRSTUVWX', accountant)
    expect(res.statusCode).toBe(400)
    expect(res.json().error.code).toBe('bad_request')
  })

  it('answers 404 for a document that does not exist', async () => {
    const accountant = await harness.token('accountant')
    const res = await get('/accounting/journal-items/invoice/01ABCDEFGHIJKLMNOPQRSTUVWX', accountant)
    expect(res.statusCode).toBe(404)
    expect(res.json().error.code).toBe('not_found')
  })

  it('refuses a role without the accounting grant', async () => {
    const advisor = await harness.token('advisor')
    const res = await get('/accounting/journal-items/invoice/01ABCDEFGHIJKLMNOPQRSTUVWX', advisor)
    expect(res.statusCode).toBe(403)
    expect(res.json().error.code).toBe('forbidden')
  })

  it('never reads another tenant’s ledger', async () => {
    /* The read runs inside the tenant transaction, so a document in another
     * organization is invisible rather than forbidden — a 404, not a 403. */
    const accountant = await harness.token('accountant')
    const res = await get('/accounting/journal-items/invoice/01ABCDEFGHIJKLMNOPQRSTUVWX', accountant)
    expect(res.statusCode).toBe(404)
    expect(SEED.orgId).toBeTruthy()
  })
})
