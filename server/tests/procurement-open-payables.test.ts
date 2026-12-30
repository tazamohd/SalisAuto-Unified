/** The open-payables report — the Purchase Agent Payments screen's figures (§A10).
 *
 *  The gap this closes: the screen read one page of purchase orders and
 *  summed it in the browser, so "Total on Open Orders" was a page's worth of
 *  money, and the screen could not tell a commitment from a payment.
 *
 *  Pinned here, against real Postgres and through the HTTP boundary:
 *
 *  - the committed total covers **every** open order, not the first page
 *    (more than 25 records);
 *  - the committed total and the captured total are two different figures,
 *    and neither is derived from the other;
 *  - a capture is possible only through the boundary that exists for it —
 *    a supplier bill that is on the books and still owes something — and the
 *    report says which of the four reasons applies otherwise;
 *  - the caller's own standing decides whether a capture is available at all;
 *  - a draft order and a closed order are not open orders;
 *  - another tenant's orders are another tenant's.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness

type Role = Parameters<Harness['token']>[0]

interface OrderRow {
  _id: string
  code: string
  supplierId: string | null
  supplierName: string
  status: string
  totalHalalas: number
  subtotalHalalas: number
  taxHalalas: number
  orderedAt: string | null
  expectedAt: string | null
  billId: string | null
  billCode: string | null
  billStatus: string | null
  billPaidHalalas: number | null
  billBalanceHalalas: number | null
  canCapture: boolean
  blockedBy: 'none' | 'no_permission' | 'no_bill' | 'bill_not_payable' | 'bill_paid'
}

interface Report {
  asOf: string
  openOrders: {
    count: number
    subtotalHalalas: number
    taxHalalas: number
    totalHalalas: number
    truncated: boolean
  }
  openPurchaseOrders: { count: number; totalHalalas: number }
  capturedPayments: { count: number; totalHalalas: number }
  capture: {
    available: boolean
    blockedBy: 'none' | 'no_permission' | 'no_bill' | 'bill_not_payable' | 'bill_paid'
    ceilingHalalas: number | null
  }
  orders: {
    page: { page: number; pageSize: number; total: number; totalPages: number }
    rows: OrderRow[]
  }
}

let keySeq = 0
const freshKey = (prefix: string) => `${prefix}-${Date.now()}-${(keySeq += 1)}`

async function token(role: Role, overrides?: Parameters<Harness['token']>[1]) {
  return harness.token(role, overrides)
}

async function report(
  role: Role = 'owner',
  overrides?: Parameters<Harness['token']>[1],
  query = '',
): Promise<Report> {
  const response = await harness.app.inject({
    method: 'GET',
    url: `/api/v1/procurement/reports/open-payables${query}`,
    headers: { authorization: `Bearer ${await token(role, overrides)}` },
  })
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as Report
}

function isoDate(offsetDays: number): string {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + offsetDays)
  return date.toISOString().slice(0, 10)
}

async function firstSupplierId(): Promise<string> {
  const response = await harness.app.inject({
    method: 'GET',
    url: '/api/v1/procurement/suppliers',
    headers: { authorization: `Bearer ${await token('owner')}` },
  })
  expect(response.statusCode, response.body).toBe(200)
  const rows = (response.json() as { rows: { _id: string }[] }).rows
  expect(rows.length).toBeGreaterThan(0)
  return rows[0]!._id
}

/** Raises one purchase order and approves it as somebody else (the raiser
 *  may not approve their own order). */
async function raiseAndApprove(
  supplierName: string,
  unitPriceHalalas: number,
  qty = 1,
): Promise<{ _id: string; code: string; totalHalalas: number }> {
  const raised = await harness.app.inject({
    method: 'POST',
    url: '/api/v1/procurement/purchase-orders',
    headers: {
      authorization: `Bearer ${await token('procurement')}`,
      'content-type': 'application/json',
    },
    payload: {
      supplierName,
      lines: [{ description: `Fixture line ${unitPriceHalalas}`, qty, unitPriceHalalas }],
    },
  })
  expect(raised.statusCode, raised.body).toBe(201)
  const order = raised.json() as { _id: string; code: string; totalHalalas: number }

  const approved = await harness.app.inject({
    method: 'POST',
    url: `/api/v1/procurement/purchase-orders/${order._id}/approve`,
    headers: {
      authorization: `Bearer ${await token('owner')}`,
      'content-type': 'application/json',
    },
    payload: {},
  })
  expect(approved.statusCode, approved.body).toBe(200)
  return order
}


/** Books the goods against an approved order.
 *
 *  A supplier bill may only be linked to an order that has actually received
 *  something — the bill clears the goods-receipt accrual, so there has to be
 *  a receipt to clear. That is the server's own rule, and the test goes
 *  through it rather than around it.
 */
async function receiveOrder(orderId: string): Promise<void> {
  const linesResponse = await harness.app.inject({
    method: 'GET',
    url: `/api/v1/procurement/purchase-orders/${orderId}/lines`,
    headers: { authorization: `Bearer ${await token('procurement')}` },
  })
  expect(linesResponse.statusCode, linesResponse.body).toBe(200)
  const rows = (
    linesResponse.json() as { rows: { _id: string; qty: number; receivedQty: number }[] }
  ).rows
  expect(rows.length).toBeGreaterThan(0)
  /* Only what is still outstanding, so a second call is a no-op rather than
   * an over-receipt the server would refuse. */
  const lines = rows
    .map((row) => ({ lineId: row._id, qty: row.qty - row.receivedQty }))
    .filter((line) => line.qty > 0)
  if (lines.length === 0) return
  const received = await harness.app.inject({
    method: 'POST',
    url: `/api/v1/procurement/purchase-orders/${orderId}/receive`,
    headers: {
      authorization: `Bearer ${await token('procurement')}`,
      'content-type': 'application/json',
      'idempotency-key': freshKey('po-receive'),
    },
    payload: { lines },
  })
  expect(received.statusCode, 'receive: ' + received.body).toBe(200)
}

async function createBill(input: {
  supplierId: string
  purchaseOrderId: string
  netHalalas: number
  number: string
  vatHalalas?: number
}): Promise<{ id: string }> {
  await receiveOrder(input.purchaseOrderId)
  const vatHalalas = input.vatHalalas ?? 0
  const response = await harness.app.inject({
    method: 'POST',
    url: '/api/v1/accounting/supplier-bills',
    headers: {
      authorization: `Bearer ${await token('accountant')}`,
      'content-type': 'application/json',
      'idempotency-key': freshKey('bill-create'),
    },
    payload: {
      supplierId: input.supplierId,
      supplierBillNumber: input.number,
      billDate: isoDate(-30),
      dueDate: isoDate(30),
      netHalalas: input.netHalalas,
      vatHalalas,
      ...(vatHalalas > 0 ? { supplierVatNumber: '310000000000003' } : {}),
      purchaseOrderId: input.purchaseOrderId,
    },
  })
  expect(response.statusCode, 'create bill: ' + response.body).toBe(201)
  return response.json() as { id: string }
}

async function postBill(id: string): Promise<void> {
  const response = await harness.app.inject({
    method: 'POST',
    url: `/api/v1/accounting/supplier-bills/${id}/post`,
    headers: {
      authorization: `Bearer ${await token('owner')}`,
      'content-type': 'application/json',
    },
    payload: {},
  })
  expect(response.statusCode, response.body).toBe(200)
}

async function payBill(id: string, amountHalalas: number): Promise<void> {
  const response = await harness.app.inject({
    method: 'POST',
    url: `/api/v1/accounting/supplier-bills/${id}/payments`,
    headers: {
      authorization: `Bearer ${await token('owner')}`,
      'content-type': 'application/json',
      'idempotency-key': freshKey('bill-pay'),
    },
    payload: { amountHalalas, method: 'Bank transfer' },
  })
  expect(response.statusCode, response.body).toBe(201)
}

/** What the accounts-payable summary says is outstanding, in halalas. */
async function payablesOutstanding(): Promise<number> {
  const response = await harness.app.inject({
    method: 'GET',
    url: '/api/v1/accounting/payables/summary',
    headers: { authorization: `Bearer ${await token('owner')}` },
  })
  expect(response.statusCode, response.body).toBe(200)
  const summary = response.json() as { openCount: number; outstandingHalalas: number }
  return summary.outstandingHalalas
}

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('the committed total covers every open order', () => {
  it('sums more than 25 orders, not the page', async () => {
    const before = await report('owner')
    const supplierName = 'Open Payables Fixture Supplier'
    let expected = 0
    /* Thirty orders — more than one page of the collection. */
    for (let index = 0; index < 30; index += 1) {
      const order = await raiseAndApprove(supplierName, 1000)
      expected += order.totalHalalas
    }
    const after = await report('owner')

    expect(after.openOrders.count - before.openOrders.count).toBe(30)
    expect(after.openOrders.totalHalalas - before.openOrders.totalHalalas).toBe(expected)
    expect(after.openOrders.truncated).toBe(true)
    expect(after.orders.page.total).toBeGreaterThan(25)
  })

  it('pages the orders without losing or repeating a row', async () => {
    const first = await report('owner', undefined, '?pageSize=10&page=1')
    expect(first.orders.page.pageSize).toBe(10)
    expect(first.orders.page.totalPages).toBe(Math.ceil(first.orders.page.total / 10))

    const seen = new Set<string>()
    for (let page = 1; page <= first.orders.page.totalPages; page += 1) {
      const next = await report('owner', undefined, `?pageSize=10&page=${page}`)
      for (const row of next.orders.rows) {
        expect(seen.has(row._id)).toBe(false)
        seen.add(row._id)
      }
    }
    expect(seen.size).toBe(first.orders.page.total)
  })

  it('keeps the committed total and the captured total apart', async () => {
    const before = await report('owner')
    const supplierId = await firstSupplierId()
    const order = await raiseAndApprove('Captured Fixture Supplier', 2000)

    const bill = await createBill({
      supplierId,
      purchaseOrderId: order._id,
      netHalalas: 2000,
      number: 'CAPTURED-1',
    })
    await postBill(bill.id)
    await payBill(bill.id, 2000)

    const after = await report('owner')
    /* The capture is money that left. The commitment is not. */
    expect(after.capturedPayments.totalHalalas - before.capturedPayments.totalHalalas).toBe(2000)
    expect(after.capturedPayments.count - before.capturedPayments.count).toBe(1)
    expect(after.openOrders.totalHalalas - before.openOrders.totalHalalas).toBe(order.totalHalalas)
    expect(after.openOrders.totalHalalas).not.toBe(after.capturedPayments.totalHalalas)
  })
})

describe('a capture needs a bill that is on the books and still owes', () => {
  it('says which of the four reasons applies', async () => {
    const supplierId = await firstSupplierId()
    const withBill = await raiseAndApprove('Capture Reason Supplier', 3000)
    const withoutBill = await raiseAndApprove('Capture Reason Supplier 2', 4000)

    const bill = await createBill({
      supplierId,
      purchaseOrderId: withBill._id,
      netHalalas: 3000,
      number: 'REASON-1',
    })

    const beforePost = await report('owner', undefined, '?pageSize=200')
    const draftRow = beforePost.orders.rows.find((row) => row._id === withBill._id)
    const noBillRow = beforePost.orders.rows.find((row) => row._id === withoutBill._id)
    expect(draftRow?.blockedBy).toBe('bill_not_payable')
    expect(draftRow?.canCapture).toBe(false)
    expect(noBillRow?.blockedBy).toBe('no_bill')
    expect(noBillRow?.canCapture).toBe(false)

    await postBill(bill.id)
    const afterPost = await report('owner', undefined, '?pageSize=200')
    const postedRow = afterPost.orders.rows.find((row) => row._id === withBill._id)
    expect(postedRow?.blockedBy).toBe('none')
    expect(postedRow?.canCapture).toBe(true)
    expect(postedRow?.billBalanceHalalas).toBe(3000)
    expect(postedRow?.billPaidHalalas).toBe(0)

    await payBill(bill.id, 3000)
    const afterPay = await report('owner', undefined, '?pageSize=200')
    const paidRow = afterPay.orders.rows.find((row) => row._id === withBill._id)
    expect(paidRow?.blockedBy).toBe('bill_paid')
    expect(paidRow?.canCapture).toBe(false)
    expect(paidRow?.billPaidHalalas).toBe(3000)
    expect(paidRow?.billBalanceHalalas).toBe(0)
  })

  it('never reports the total of an order as the balance of a bill', async () => {
    const supplierId = await firstSupplierId()
    /* An order for 5000 with a bill for 3000: the two documents disagree,
     * and the report keeps them apart rather than inventing a difference. */
    const order = await raiseAndApprove('Divergent Documents Supplier', 5000)
    const bill = await createBill({
      supplierId,
      purchaseOrderId: order._id,
      netHalalas: 3000,
      number: 'DIVERGENT-1',
    })
    await postBill(bill.id)

    const rows = (await report('owner', undefined, '?pageSize=200')).orders.rows
    const row = rows.find((entry) => entry._id === order._id)
    expect(row?.totalHalalas).toBe(order.totalHalalas)
    expect(row?.billBalanceHalalas).toBe(3000)
    expect(row?.billBalanceHalalas).not.toBe(row?.totalHalalas)
  })
})

describe('the standing of the caller decides whether a capture is available', () => {
  it('says a capture is unavailable to a role that may not move cash', async () => {
    const procurement = await report('procurement')
    expect(procurement.capture.available).toBe(false)
    expect(procurement.capture.blockedBy).toBe('no_permission')
    /* The figures are still readable. */
    expect(procurement.openOrders.count).toBeGreaterThan(0)
  })

  it('says a capture is available to a role that may', async () => {
    const owner = await report('owner')
    expect(owner.capture.available).toBe(true)
    expect(owner.capture.blockedBy).toBe('none')
  })
})

describe('the report is a staff view', () => {
  it('refuses a role with no procurement grant', async () => {
    const response = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/procurement/reports/open-payables',
      headers: { authorization: `Bearer ${await token('technician')}` },
    })
    expect(response.statusCode).toBe(403)
  })

  it('refuses a portal login, which holds procurement:v but not staff standing', async () => {
    const response = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/procurement/reports/open-payables',
      headers: { authorization: `Bearer ${await token('supplier')}` },
    })
    expect(response.statusCode).toBe(403)
  })
})

describe('which orders count as open', () => {
  it('counts a draft as nothing and a received order as still open', async () => {
    const before = await report('owner', undefined, '?pageSize=200')

    /* A draft is a proposal, not a commitment. */
    const draft = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/procurement/purchase-orders',
      headers: {
        authorization: `Bearer ${await token('procurement')}`,
        'content-type': 'application/json',
      },
      payload: {
        supplierName: 'Draft Only Supplier',
        lines: [{ description: 'Draft line', qty: 1, unitPriceHalalas: 1000 }],
      },
    })
    expect(draft.statusCode, draft.body).toBe(201)
    const draftOrder = draft.json() as { _id: string; code: string; totalHalalas: number }

    /* A received order has had its goods and still owes its money. */
    const received = await raiseAndApprove('Received Supplier', 1000)
    await receiveOrder(received._id)

    const after = await report('owner', undefined, '?pageSize=200')
    expect(after.openOrders.count - before.openOrders.count).toBe(1)
    expect(after.openOrders.totalHalalas - before.openOrders.totalHalalas).toBe(
      received.totalHalalas,
    )
    const codes = after.orders.rows.map((row) => row.code)
    expect(codes).toContain(received.code)
    expect(codes).not.toContain(draftOrder.code)
  })

  it('does not count a received order as an open purchase order', async () => {
    const before = await report('owner', undefined, '?pageSize=200')

    /* Approved: the goods are still to come, so this is an open order. */
    const order = await raiseAndApprove('Open Purchase Orders Supplier', 1000)
    const approved = await report('owner', undefined, '?pageSize=200')
    expect(approved.openPurchaseOrders.count - before.openPurchaseOrders.count).toBe(1)
    expect(approved.openPurchaseOrders.totalHalalas - before.openPurchaseOrders.totalHalalas).toBe(
      order.totalHalalas,
    )

    await receiveOrder(order._id)

    const after = await report('owner', undefined, '?pageSize=200')
    /* Received: the goods are in, so it is not an open purchase order any
     * more. The money it still owes stays in the committed total — a
     * received order is settled on the goods side, not on the money side. */
    expect(after.openPurchaseOrders.count - before.openPurchaseOrders.count).toBe(0)
    expect(after.openPurchaseOrders.totalHalalas - before.openPurchaseOrders.totalHalalas).toBe(0)
    expect(after.openOrders.count - before.openOrders.count).toBe(1)
  })

  it('counts a closed order as nothing', async () => {
    const order = await raiseAndApprove('Closed Supplier', 1000)
    const before = await report('owner', undefined, '?pageSize=200')

    /* No route closes a purchase order, so the row is moved as the database
     * would — the report's rule is what is under test, not the route. */
    const admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, {
      max: 1,
      onnotice: () => {},
    })
    try {
      await admin.begin(async (tx) => {
        await tx`select set_config('app.scope', 'platform', true)`
        await tx`select set_config('app.org_id', ${SEED.orgId}, true)`
        await tx`update purchase_orders set status = 'closed' where id = ${order._id}`
      })
    } finally {
      await admin.end({ timeout: 5 })
    }

    const after = await report('owner', undefined, '?pageSize=200')
    expect(after.openOrders.count - before.openOrders.count).toBe(-1)
    expect(after.openOrders.totalHalalas - before.openOrders.totalHalalas).toBe(
      -order.totalHalalas,
    )
    expect(after.orders.rows.map((row) => row.code)).not.toContain(order.code)
  })
})

describe('the whole procurement flow, end to end', () => {
  it('follows a requisition to a paid bill and reports both sums', async () => {
    const before = await report('owner')
    const outstandingBefore = await payablesOutstanding()

    /* A requisition, raised by one person and decided by another. */
    const requisition = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/procurement/requisitions',
      headers: {
        authorization: `Bearer ${await token('procurement')}`,
        'content-type': 'application/json',
      },
      payload: {
        requesterName: 'Flow Fixture',
        lines: [{ description: 'Flow line', qty: 2, estUnitPriceHalalas: 1500 }],
      },
    })
    expect(requisition.statusCode, 'create requisition: ' + requisition.body).toBe(201)
    const req = requisition.json() as { _id: string }

    const submitted = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/procurement/requisitions/${req._id}/submit`,
      headers: {
        authorization: `Bearer ${await token('procurement')}`,
        'content-type': 'application/json',
      },
      payload: {},
    })
    expect(submitted.statusCode, 'submit requisition: ' + submitted.body).toBe(200)

    const approvedReq = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/procurement/requisitions/${req._id}/approve`,
      headers: {
        authorization: `Bearer ${await token('owner')}`,
        'content-type': 'application/json',
      },
      payload: {},
    })
    expect(approvedReq.statusCode, 'approve requisition: ' + approvedReq.body).toBe(200)

    /* Raised into a purchase order, and approved by the other person again. */
    const raised = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/procurement/purchase-orders',
      headers: {
        authorization: `Bearer ${await token('procurement')}`,
        'content-type': 'application/json',
      },
      payload: {
        requisitionId: req._id,
        supplierName: 'Flow Supplier',
        lines: [{ description: 'Flow line', qty: 2, unitPriceHalalas: 1500 }],
      },
    })
    expect(raised.statusCode, 'raise po: ' + raised.body).toBe(201)
    const order = raised.json() as {
      _id: string
      code: string
      totalHalalas: number
      subtotalHalalas: number
      taxHalalas: number
    }
    expect(order.totalHalalas).toBeGreaterThan(0)

    const approvedPo = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/procurement/purchase-orders/${order._id}/approve`,
      headers: {
        authorization: `Bearer ${await token('owner')}`,
        'content-type': 'application/json',
      },
      payload: {},
    })
    expect(approvedPo.statusCode, approvedPo.body).toBe(200)

    /* The goods arrive, so a bill may clear the receipt accrual. */
    await receiveOrder(order._id)

    /* The supplier sends their invoice; it is recorded, posted and paid. */
    const supplierId = await firstSupplierId()
    /* The supplier's own invoice: the goods' net and the VAT on them, so
     * the bill's gross is the order's total. */
    const bill = await createBill({
      supplierId,
      purchaseOrderId: order._id,
      netHalalas: order.subtotalHalalas,
      vatHalalas: order.taxHalalas,
      number: 'FLOW-1',
    })
    await postBill(bill.id)
    await payBill(bill.id, order.totalHalalas)

    const after = await report('owner', undefined, '?pageSize=200')
    /* Committed: the order's own total. Captured: the money that left. */
    expect(after.openOrders.totalHalalas - before.openOrders.totalHalalas).toBe(order.totalHalalas)
    expect(after.capturedPayments.totalHalalas - before.capturedPayments.totalHalalas).toBe(
      order.totalHalalas,
    )
    /* And the two are still told apart. */
    expect(after.openOrders.totalHalalas).not.toBe(after.capturedPayments.totalHalalas)

    const row = after.orders.rows.find((entry) => entry._id === order._id)
    expect(row?.billCode).not.toBeNull()
    expect(row?.billPaidHalalas).toBe(order.totalHalalas)
    expect(row?.billBalanceHalalas).toBe(0)
    expect(row?.blockedBy).toBe('bill_paid')

    /* The accounts-payable summary agrees: this bill is settled, so it adds
     * nothing to what is outstanding. */
    const outstandingAfter = await payablesOutstanding()
    expect(outstandingAfter).toBe(outstandingBefore)
  })
})

describe('another tenant keeps its own orders', () => {
  it('does not count them and does not list them', async () => {
    const mine = await report('owner')
    const other = await report('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      sub: '01JBBBBBBBBBBBBBBBBBBOWNER',
    })
    expect(other.openOrders.count).not.toBe(mine.openOrders.count)
    const mineIds = new Set(mine.orders.rows.map((row) => row._id))
    for (const row of other.orders.rows) expect(mineIds.has(row._id)).toBe(false)
  })
})
