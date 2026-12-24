/** The two money-and-stock chains of the inventory & procurement lane, traced
 *  end to end over HTTP against PostgreSQL — every figure read back out of the
 *  database, not out of a response:
 *
 *  Chain A: requisition → purchase order → goods receipt → stock movement →
 *  supplier bill. Pinned at each link: the received quantity lands on the part
 *  and on the receiving branch's shelf; the part's moving-average cost takes
 *  the order line's unit price; the receipt posts Dr 1200 / Cr 2000 for the
 *  stocked value; a replayed receipt (same Idempotency-Key) books nothing
 *  twice; the PO-linked bill clears the accrual without crediting payables a
 *  second time; voiding the bill posts the mirror reversal and returns the
 *  accrual to the order.
 *
 *  Chain B: stock reservation → job use → invoice. Pinned: the hold raises
 *  `reserved` and shrinks what may be consumed; issuing from the reservation
 *  for the job draws both on-hand and the hold down and posts COGS
 *  (Dr 5000 / Cr 1200) at the part's cost basis; the job's estimate carries
 *  the part line at the sell price onto its invoice, and issuing the invoice
 *  posts one balanced entry.
 *
 *  Cross-cutting: permissions (a role without the module is refused) and
 *  tenant isolation (the neighbouring org cannot see or touch any of it).
 *
 *  The links are covered individually elsewhere (procurement.test.ts,
 *  procurement-receipt-cost.test.ts, stock-posting.test.ts,
 *  supplier-bills.test.ts, inventory-enforcement.test.ts,
 *  document-chain.test.ts). This suite exists so the *chain* — the numbers
 *  surviving the hand-off from one document to the next — is pinned in one
 *  place. */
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
let keySeq = 0
const freshKey = (prefix: string) => `chain-${prefix}-${Date.now()}-${(keySeq += 1)}`

function inject(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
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

const post = (url: string, bearer: string, body: unknown = {}, headers: Record<string, string> = {}) =>
  inject('POST', url, bearer, body, headers)
const get = (url: string, bearer: string) => inject('GET', url, bearer)

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

async function accountBalance(code: string): Promise<number> {
  const [row] = await rows<{ balance_halalas: string }>(
    sql`select balance_halalas from chart_of_accounts where code = ${code} and org_id = ${SEED.orgId} and deleted_at is null`,
  )
  return Number(row?.balance_halalas ?? 0)
}

interface Entry {
  id: string
  debit: number
  credit: number
  reversedEntryId: string | null
  lines: Map<string, { debit: number; credit: number }>
}

async function entriesFor(source: string, sourceId: string): Promise<Entry[]> {
  const heads = await rows<{ id: string; debit_halalas: string; credit_halalas: string; reversed_entry_id: string | null }>(
    sql`select id, debit_halalas, credit_halalas, reversed_entry_id from journal_entries
         where source = ${source} and source_id = ${sourceId} and deleted_at is null`,
  )
  const out: Entry[] = []
  for (const head of heads) {
    const lines = await rows<{ account_code: string; debit_halalas: string; credit_halalas: string }>(
      sql`select account_code, debit_halalas, credit_halalas from journal_lines where journal_entry_id = ${head.id}`,
    )
    out.push({
      id: head.id,
      debit: Number(head.debit_halalas),
      credit: Number(head.credit_halalas),
      reversedEntryId: head.reversed_entry_id,
      lines: new Map(
        lines.map((l) => [l.account_code, { debit: Number(l.debit_halalas), credit: Number(l.credit_halalas) }]),
      ),
    })
  }
  return out
}

interface PartRow {
  id: string
  on_hand: number
  reserved: number
  cost_halalas: number | null
}

async function partRow(partId: string): Promise<PartRow> {
  const [row] = await rows<PartRow>(
    sql`select id, on_hand, reserved, cost_halalas from parts where id = ${partId} and org_id = ${SEED.orgId}`,
  )
  expect(row, `part ${partId} exists`).toBeTruthy()
  return row!
}

async function shelfQty(partId: string, branchId: string): Promise<number> {
  const [row] = await rows<{ on_hand: number }>(
    sql`select on_hand from part_branch_stock where part_id = ${partId} and branch_id = ${branchId} and org_id = ${SEED.orgId}`,
  )
  return Number(row?.on_hand ?? 0)
}

async function movementRows(partId: string): Promise<{ id: string; type: string; qty: number; delta: number; ref: string | null; stock_branch_id: string | null }[]> {
  return rows(
    sql`select id, type, qty, delta, ref, stock_branch_id from inventory_movements
         where part_id = ${partId} and org_id = ${SEED.orgId} order by created_at, id`,
  )
}

async function createPart(sku: string, openingStock: number): Promise<{ _id: string; sku: string }> {
  const owner = await harness.token('owner')
  const res = await post('/inventory', owner, { name: `Chain ${sku}`, sku, priceHalalas: 30_000, costHalalas: 20_000, openingStock })
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as { _id: string; sku: string }
}

async function newSupplier(name: string): Promise<string> {
  const owner = await harness.token('owner')
  const res = await post('/procurement/suppliers', owner, { name })
  expect(res.statusCode, res.body).toBe(201)
  return (res.json() as { _id: string })._id
}

/* ------------------------------------------------------------------ chain A */

describe('chain A — requisition → purchase order → goods receipt → stock movement → supplier bill', () => {
  it('carries quantity, unit cost, branch stock and journal posting through every link, with replay safety and a reversing void', async () => {
    const owner = await harness.token('owner')
    const procurement = await harness.token('procurement')
    const accountant = await harness.token('accountant')

    /* A stocked part at zero: the receipt's unit price becomes its cost
     * basis outright, so the arithmetic below has no averaging in it. */
    const part = await createPart('CHAIN-A-PADS', 0)
    const supplierId = await newSupplier('Chain A Parts Co')

    /* 1 · requisition: raised and submitted by procurement; the submitter
     * may not approve their own (segregation of duties), the owner may. */
    const created = await post('/procurement/requisitions', procurement, {
      requesterName: 'Workshop',
      priority: 'normal',
      lines: [{ description: 'Brake discs', qty: 6, estUnitPriceHalalas: 40_000 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    const req = created.json() as { _id: string; code: string }
    expect((await post(`/procurement/requisitions/${req.code}/submit`, procurement, {})).statusCode).toBe(200)
    expect((await post(`/procurement/requisitions/${req.code}/approve`, procurement, {})).statusCode).toBe(403)
    expect((await post(`/procurement/requisitions/${req.code}/approve`, owner, {})).statusCode).toBe(200)

    /* 2 · the purchase order raised from it, priced at 40,000 a disc. */
    const raised = await post('/procurement/purchase-orders', owner, {
      supplierId,
      requisitionId: req._id,
      lines: [{ description: 'Brake discs', partSku: part.sku, qty: 6, unitPriceHalalas: 40_000 }],
    })
    expect(raised.statusCode, raised.body).toBe(201)
    const po = raised.json() as { _id: string; code: string }
    expect((await post(`/procurement/purchase-orders/${po.code}/approve`, procurement, {})).statusCode).toBe(200)
    expect((await get(`/procurement/requisitions/${req.code}`, owner)).json()).toMatchObject({ status: 'ordered' })

    const lineRows = (await get(`/procurement/purchase-orders/${po.code}/lines`, procurement)).json() as {
      rows: { _id: string; qty: number; receivedQty: number }[]
    }
    const lineId = lineRows.rows[0]!._id

    /* 3 · the goods receipt, keyed so a retry cannot book it twice. */
    const before = {
      inventory: await accountBalance('1200'),
      payables: await accountBalance('2000'),
    }
    const key = freshKey('recv')
    const receipt = await post(
      `/procurement/purchase-orders/${po.code}/receive`,
      procurement,
      { lines: [{ lineId, qty: 6 }] },
      { 'idempotency-key': key },
    )
    expect(receipt.statusCode, receipt.body).toBe(200)
    const received = receipt.json() as {
      status: string
      stocked: { partSku: string; qty: number; onHand: number }[]
      notStocked: unknown[]
    }
    expect(received.status).toBe('received')
    expect(received.stocked).toHaveLength(1)
    expect(received.notStocked).toHaveLength(0)

    /* quantity: six discs on the part … */
    const afterReceipt = await partRow(part._id)
    expect(afterReceipt.on_hand).toBe(6)
    /* unit cost: the order line's agreed price is now the part's cost basis */
    expect(Number(afterReceipt.cost_halalas)).toBe(40_000)
    /* branch stock: on the receiving branch's shelf, through the shelf table */
    expect(await shelfQty(part._id, SEED.mainBranchId)).toBe(6)
    /* stock movement: one `in` ledger row against the PO, naming the shelf */
    const moves = await movementRows(part._id)
    expect(moves).toHaveLength(1)
    expect(moves[0]).toMatchObject({ type: 'in', qty: 6, delta: 6, ref: po.code, stock_branch_id: SEED.mainBranchId })
    /* journal posting: Dr 1200 inventory / Cr 2000 payables for 6 × 40,000.
     * A receipt is not a stored entity — its id is minted for the posting and
     * the entry names the order in `ref`, so the ledger is the read-back. */
    const receiptEntries = await rows<{ id: string; source_id: string }>(
      sql`select id, source_id from journal_entries
           where source = 'goods_receipt' and ref = ${po.code} and org_id = ${SEED.orgId} and deleted_at is null`,
    )
    expect(receiptEntries).toHaveLength(1)
    const [receiptEntry] = await entriesFor('goods_receipt', receiptEntries[0]!.source_id)
    expect(receiptEntry).toBeTruthy()
    expect(receiptEntry!.debit).toBe(240_000)
    expect(receiptEntry!.credit).toBe(240_000)
    expect(receiptEntry!.lines.get('1200')).toEqual({ debit: 240_000, credit: 0 })
    expect(receiptEntry!.lines.get('2000')).toEqual({ debit: 0, credit: 240_000 })
    expect(await accountBalance('1200')).toBe(before.inventory + 240_000)
    expect(await accountBalance('2000')).toBe(before.payables + 240_000)

    /* replay safety: the same key returns the same answer and books nothing */
    const replay = await post(
      `/procurement/purchase-orders/${po.code}/receive`,
      procurement,
      { lines: [{ lineId, qty: 6 }] },
      { 'idempotency-key': key },
    )
    expect(replay.statusCode, replay.body).toBe(200)
    expect((await partRow(part._id)).on_hand).toBe(6)
    expect(await movementRows(part._id)).toHaveLength(1)
    const afterReplay = await rows<{ id: string }>(
      sql`select id from journal_entries
           where source = 'goods_receipt' and ref = ${po.code} and org_id = ${SEED.orgId} and deleted_at is null`,
    )
    expect(afterReplay).toHaveLength(1)
    /* and a fresh key against a fully received line is an over-receipt */
    const over = await post(
      `/procurement/purchase-orders/${po.code}/receive`,
      procurement,
      { lines: [{ lineId, qty: 1 }] },
      { 'idempotency-key': freshKey('recv-over') },
    )
    expect(over.statusCode, over.body).toBe(422)
    expect((await partRow(part._id)).on_hand).toBe(6)

    /* 4 · the supplier bill against the order: it clears the receipt's
     * accrual, so payables move by the VAT alone — never credited twice. */
    const beforeBill = {
      payables: await accountBalance('2000'),
      inputVat: await accountBalance('1400'),
    }
    const billed = await post('/accounting/supplier-bills', accountant, {
      supplierId,
      supplierBillNumber: `CHAIN-A-${Date.now()}`,
      billDate: '2026-11-01',
      dueDate: '2027-01-15',
      purchaseOrderId: po._id,
      netHalalas: 240_000,
      vatHalalas: 36_000,
      supplierVatNumber: '300000000000003',
    })
    expect(billed.statusCode, billed.body).toBe(201)
    const bill = billed.json() as { _id: string; status: string }
    const posted = await post(`/accounting/supplier-bills/${bill._id}/post`, owner, {})
    expect(posted.statusCode, posted.body).toBe(200)
    expect((posted.json() as { accrualClearedHalalas: number }).accrualClearedHalalas).toBe(240_000)
    const [billEntry] = await entriesFor('supplier_bill', bill._id)
    expect(billEntry!.lines.get('1400')).toEqual({ debit: 36_000, credit: 0 })
    expect(billEntry!.lines.get('2000')).toEqual({ debit: 0, credit: 36_000 })
    expect(await accountBalance('2000')).toBe(beforeBill.payables + 36_000)
    expect(await accountBalance('1400')).toBe(beforeBill.inputVat + 36_000)

    /* reversal: voiding the bill posts the exact mirror and returns the
     * accrual to the order. */
    const voided = await post(`/accounting/supplier-bills/${bill._id}/void`, owner, { reason: 'Supplier reissued the bill' })
    expect(voided.statusCode, voided.body).toBe(200)
    const [voidEntry] = await entriesFor('supplier_bill_void', bill._id)
    expect(voidEntry).toBeTruthy()
    expect(voidEntry!.reversedEntryId).toBe(billEntry!.id)
    expect(voidEntry!.lines.get('1400')).toEqual({ debit: 0, credit: 36_000 })
    expect(voidEntry!.lines.get('2000')).toEqual({ debit: 36_000, credit: 0 })
    expect(await accountBalance('2000')).toBe(beforeBill.payables)
    expect(await accountBalance('1400')).toBe(beforeBill.inputVat)
    /* the goods on the shelf and their cost are untouched by the void */
    expect((await partRow(part._id)).on_hand).toBe(6)
  })

  it('books a partial receipt in two tranches: each tranche stocks, costs and posts only what arrived', async () => {
    const owner = await harness.token('owner')
    const procurement = await harness.token('procurement')

    /* Two in stock at 10,000 already; the order buys ten more at 16,000. */
    const part = await createPart('CHAIN-A-PARTIAL', 0)
    const opening = await post(
      `/inventory/${part._id}/movement`,
      owner,
      { type: 'in', qty: 2, unitCostHalalas: 10_000, reason: 'Opening purchase' },
      { 'idempotency-key': freshKey('mv-open') },
    )
    expect(opening.statusCode, opening.body).toBe(200)
    const supplierId = await newSupplier('Chain A Partial Co')
    const raised = await post('/procurement/purchase-orders', owner, {
      supplierId,
      lines: [{ description: 'Wiper blades', partSku: part.sku, qty: 10, unitPriceHalalas: 16_000 }],
    })
    expect(raised.statusCode, raised.body).toBe(201)
    const po = raised.json() as { code: string }
    expect((await post(`/procurement/purchase-orders/${po.code}/approve`, procurement, {})).statusCode).toBe(200)
    const lineId = ((await get(`/procurement/purchase-orders/${po.code}/lines`, procurement)).json() as {
      rows: { _id: string }[]
    }).rows[0]!._id
    const receiptEntries = async () =>
      rows<{ source_id: string }>(
        sql`select source_id from journal_entries
             where source = 'goods_receipt' and ref = ${po.code} and org_id = ${SEED.orgId} and deleted_at is null
             order by created_at, id`,
      )

    /* tranche 1 · four of ten: the order is still open, receiving */
    const first = await post(
      `/procurement/purchase-orders/${po.code}/receive`,
      procurement,
      { lines: [{ lineId, qty: 4 }] },
      { 'idempotency-key': freshKey('recv-part-1') },
    )
    expect(first.statusCode, first.body).toBe(200)
    expect((first.json() as { status: string }).status).toBe('receiving')
    const line1 = ((await get(`/procurement/purchase-orders/${po.code}/lines`, procurement)).json() as {
      rows: { qty: number; receivedQty: number }[]
    }).rows[0]!
    expect(line1).toMatchObject({ qty: 10, receivedQty: 4 })
    const afterFirst = await partRow(part._id)
    expect(afterFirst.on_hand).toBe(6)
    expect(await shelfQty(part._id, SEED.mainBranchId)).toBe(6)
    /* moving average: (2 × 10,000 + 4 × 16,000) / 6 = 14,000 */
    expect(Number(afterFirst.cost_halalas)).toBe(14_000)
    const [firstSource] = await receiptEntries()
    const [firstEntry] = await entriesFor('goods_receipt', firstSource!.source_id)
    expect(firstEntry!.lines.get('1200')).toEqual({ debit: 64_000, credit: 0 })
    expect(firstEntry!.lines.get('2000')).toEqual({ debit: 0, credit: 64_000 })

    /* tranche 2 · the remaining six, then the line is full */
    const secondKey = freshKey('recv-part-2')
    const second = await post(
      `/procurement/purchase-orders/${po.code}/receive`,
      procurement,
      { lines: [{ lineId, qty: 6 }] },
      { 'idempotency-key': secondKey },
    )
    expect(second.statusCode, second.body).toBe(200)
    expect((second.json() as { status: string }).status).toBe('received')
    const afterSecond = await partRow(part._id)
    expect(afterSecond.on_hand).toBe(12)
    expect(await shelfQty(part._id, SEED.mainBranchId)).toBe(12)
    /* (6 × 14,000 + 6 × 16,000) / 12 = 15,000 */
    expect(Number(afterSecond.cost_halalas)).toBe(15_000)
    const sources = await receiptEntries()
    expect(sources).toHaveLength(2)
    const [secondEntry] = await entriesFor('goods_receipt', sources[1]!.source_id)
    expect(secondEntry!.lines.get('1200')).toEqual({ debit: 96_000, credit: 0 })
    expect(secondEntry!.lines.get('2000')).toEqual({ debit: 0, credit: 96_000 })
    const inMoves = (await movementRows(part._id)).filter((m) => m.ref === po.code)
    expect(inMoves.map((m) => m.qty)).toEqual([4, 6])

    /* replaying the second tranche books nothing more */
    const replay = await post(
      `/procurement/purchase-orders/${po.code}/receive`,
      procurement,
      { lines: [{ lineId, qty: 6 }] },
      { 'idempotency-key': secondKey },
    )
    expect(replay.statusCode, replay.body).toBe(200)
    expect((await partRow(part._id)).on_hand).toBe(12)
    expect(await receiptEntries()).toHaveLength(2)
  })

  it('refuses a role without procurement access, and hides the whole chain from another tenant', async () => {
    const owner = await harness.token('owner')
    const technician = await harness.token('technician')
    const other = await harness.token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      sub: '01JUSERCHAINOTHERXXXXXXXXX',
    })

    const supplierId = await newSupplier('Chain A Guard Co')
    const raised = await post('/procurement/purchase-orders', owner, {
      supplierId,
      lines: [{ description: 'Filters', qty: 2, unitPriceHalalas: 1_000 }],
    })
    expect(raised.statusCode, raised.body).toBe(201)
    const po = raised.json() as { code: string }

    expect((await get(`/procurement/purchase-orders/${po.code}`, technician)).statusCode).toBe(403)
    expect((await get(`/procurement/purchase-orders/${po.code}`, other)).statusCode).toBe(404)
    expect((await get(`/procurement/purchase-orders/${po.code}/lines`, other)).statusCode).toBe(404)
  })
})

/* ------------------------------------------------------------------ chain B */

describe('chain B — stock reservation → job use → invoice', () => {
  it('carries the hold, the consumption and the sell price through every link', async () => {
    const owner = await harness.token('owner')
    const advisor = await harness.token('advisor')
    const accountant = await harness.token('accountant')

    /* A part with a known cost basis: five filters in at 20,000 each. */
    const part = await createPart('CHAIN-B-FILTER', 0)
    const stocking = await post(
      `/inventory/${part._id}/movement`,
      owner,
      { type: 'in', qty: 5, unitCostHalalas: 20_000, reason: 'Opening purchase' },
      { 'idempotency-key': freshKey('mv-in') },
    )
    expect(stocking.statusCode, stocking.body).toBe(200)
    expect(Number((await partRow(part._id)).cost_halalas)).toBe(20_000)

    /* 1 · reserve three for the job. */
    const reserved = await post(`/inventory/${part._id}/reservation`, owner, {
      qty: 3,
      ref: 'JOB-CHAIN-B',
      reason: 'Held for job JOB-CHAIN-B',
    })
    expect(reserved.statusCode, reserved.body).toBe(200)
    expect((await partRow(part._id)).reserved).toBe(3)

    /* 2 · job use: two of the held filters go onto the job — on-hand and the
     * hold both come down, and the consumption is valued at the cost basis. */
    const before = {
      cogs: await accountBalance('5000'),
      inventory: await accountBalance('1200'),
    }
    const issued = await post(
      `/inventory/${part._id}/movement`,
      owner,
      { type: 'out', qty: 2, fromReservation: true, ref: 'JOB-CHAIN-B', reason: 'Fitted on JOB-CHAIN-B' },
      { 'idempotency-key': freshKey('mv-out') },
    )
    expect(issued.statusCode, issued.body).toBe(200)
    const afterIssue = await partRow(part._id)
    expect(afterIssue.on_hand).toBe(3)
    expect(afterIssue.reserved).toBe(1)
    const moves = await movementRows(part._id)
    expect(moves).toHaveLength(2)
    expect(moves[1]).toMatchObject({ type: 'out', qty: 2, delta: -2, ref: 'JOB-CHAIN-B' })
    const [cogsEntry] = await entriesFor('inventory_movement', moves[1]!.id)
    expect(cogsEntry, 'the consumption posts to the books').toBeTruthy()
    expect(cogsEntry!.lines.get('5000')).toEqual({ debit: 40_000, credit: 0 })
    expect(cogsEntry!.lines.get('1200')).toEqual({ debit: 0, credit: 40_000 })
    expect(await accountBalance('5000')).toBe(before.cogs + 40_000)
    expect(await accountBalance('1200')).toBe(before.inventory - 40_000)
    /* the branch shelf moves with the part */
    expect(await shelfQty(part._id, SEED.mainBranchId)).toBe(3)

    /* 3 · the job's paperwork: the part line at the sell price, approved and
     * invoiced. */
    const estimate = await post('/estimates', advisor, {
      customerName: 'Chain B Customer',
      vehicleLabel: 'Nissan Patrol 2020',
      lines: [
        { description: 'Oil filter', kind: 'part', partSku: part.sku, qty: 2, unitPriceHalalas: 30_000 },
        { description: 'Labour, 1h', kind: 'labour', qty: 1, unitPriceHalalas: 12_000 },
      ],
    })
    expect(estimate.statusCode, estimate.body).toBe(201)
    const estimateId = (estimate.json() as { _id: string })._id
    /* A decision is made only on a quote that was put forward (SAL-11), so the
     * estimate is sent before the owner approves it. */
    const sent = await inject('PATCH', `/estimates/${estimateId}`, advisor, { status: 'sent' })
    expect(sent.statusCode, sent.body).toBe(200)
    const approvedEstimate = await post(`/estimates/${estimateId}/approve`, owner, {})
    expect(approvedEstimate.statusCode, approvedEstimate.body).toBe(200)

    const raised = await post(`/estimates/${estimateId}/invoice`, accountant, { dueDate: '2027-01-31' })
    expect(raised.statusCode, raised.body).toBe(201)
    const invoice = raised.json() as { _id: string; status: string; subtotalHalalas: number; taxHalalas: number }
    expect(invoice.status).toBe('draft')
    /* 2 × 30,000 + 12,000 = 72,000 net, 15% VAT = 10,800 */
    expect(invoice.subtotalHalalas).toBe(72_000)
    expect(invoice.taxHalalas).toBe(10_800)
    const invoiceLines = await rows<{ description: string; part_sku: string | null; qty: string; unit_price_halalas: string }>(
      sql`select l.description, l.part_sku, l.qty, l.unit_price_halalas from invoice_lines l
           join invoices i on i.id = l.invoice_id
          where l.invoice_id = ${invoice._id} and l.deleted_at is null order by l.sort`,
    )
    expect(invoiceLines).toHaveLength(2)
    /* `qty` is numeric and money is bigint: the driver hands both back as text. */
    expect(invoiceLines[0]!.part_sku).toBe(part.sku)
    expect(Number(invoiceLines[0]!.qty)).toBe(2)
    expect(Number(invoiceLines[0]!.unit_price_halalas)).toBe(30_000)

    /* 4 · issuing the invoice posts one balanced entry for the sale. */
    const issuedInvoice = await post(`/invoices/${invoice._id}/issue`, accountant, {})
    expect(issuedInvoice.statusCode, issuedInvoice.body).toBe(200)
    const [invoiceEntry] = await entriesFor('invoice', invoice._id)
    expect(invoiceEntry).toBeTruthy()
    expect(invoiceEntry!.debit).toBe(82_800)
    expect(invoiceEntry!.credit).toBe(82_800)
    /* replay safety on the invoice path too: a second issue is refused. */
    expect((await post(`/invoices/${invoice._id}/issue`, accountant, {})).statusCode).toBe(409)
    expect(await entriesFor('invoice', invoice._id)).toHaveLength(1)
  })

  it('gates reservations on inventory edit, and hides the part from another tenant', async () => {
    const advisor = await harness.token('advisor')
    const other = await harness.token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      sub: '01JUSERCHAINOTHERXXXXXXXXX',
    })

    const part = await createPart('CHAIN-B-GUARD', 4)

    /* A view-only role may not hold stock. */
    const denied = await post(`/inventory/${part._id}/reservation`, advisor, { qty: 1 })
    expect(denied.statusCode, denied.body).toBe(403)
    expect((await partRow(part._id)).reserved).toBe(0)

    /* The neighbouring org cannot see the part at all: the read and the hold
     * are both 404, and its own hold writes nothing here. */
    expect((await get(`/inventory/${part._id}`, other)).statusCode).toBe(404)
    const foreign = await post(`/inventory/${part._id}/reservation`, other, { qty: 1 })
    expect(foreign.statusCode, foreign.body).toBe(404)
    expect((await partRow(part._id)).reserved).toBe(0)
  })
})
