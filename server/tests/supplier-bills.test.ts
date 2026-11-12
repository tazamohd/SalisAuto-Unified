/** Accounts payable — supplier bills, their payments and the aging summary
 *  (BLK-013, Batch 4 pack S), over HTTP against PostgreSQL.
 *
 *  What is pinned: draft creation and its validation (the duplicate-bill
 *  control included), draft-only editing under optimistic concurrency, the
 *  generic router's refusal to write this collection, the RBAC and
 *  segregation-of-duties gates, the ledger postings (unlinked, and PO-linked
 *  without double-crediting the goods-receipt accrual), idempotent partial
 *  payments under a cumulative ceiling, void with its mirror reversal, the
 *  lifecycle's terminal states, tenant isolation, and the aging summary held to
 *  the contract's `apAgingBucket` on the same fixtures.
 *
 *  Every ledger and money figure is read back out of PostgreSQL on the auth
 *  plane (as `credit-notes.test.ts` does), not from the response.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { apAgingBucket, checkBillPaidOn, checkBillPayment } from '@salis/contract/rules'
import { withAuthPlane } from '../src/auth/context'
import { riyadhToday } from '../src/routes/payables'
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
/** A second accountant: the default accountant token's `sub` is fixed per
 *  role, so segregation of duties needs a distinct user. 25 characters, like
 *  the harness's own subjects. */
const OTHER_ACCOUNTANT = '01JUSERACCOUNTANTTWOXXXXX'
/** A third accountant, for the edit-then-post segregation cases. */
const THIRD_ACCOUNTANT = '01JUSERACCOUNTANTTHREEXXX'

const freshKey = (prefix: string) => `${prefix}-${crypto.randomUUID()}`
let billNo = 0
const nextBillNumber = () => `SUP-INV-${++billNo}-${Date.now()}`

function inject(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown, headers: Record<string, string> = {}) {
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

async function balances(codes: readonly string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {}
  for (const code of codes) out[code] = await accountBalance(code)
  return out
}

interface Entry {
  id: string
  debit: number
  credit: number
  lines: Map<string, { debit: number; credit: number }>
}

async function entriesFor(source: string, sourceId: string): Promise<Entry[]> {
  const heads = await rows<{ id: string; debit_halalas: string; credit_halalas: string }>(
    sql`select id, debit_halalas, credit_halalas from journal_entries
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
      lines: new Map(
        lines.map((l) => [l.account_code, { debit: Number(l.debit_halalas), credit: Number(l.credit_halalas) }]),
      ),
    })
  }
  return out
}

async function paymentRowsFor(billId: string): Promise<number> {
  const [row] = await rows<{ n: number }>(
    sql`select count(*)::int as n from supplier_bill_payments where supplier_bill_id = ${billId}`,
  )
  return Number(row?.n ?? 0)
}

async function paymentEntriesFor(billId: string): Promise<number> {
  const [row] = await rows<{ n: number }>(
    sql`select count(*)::int as n from journal_entries
         where source = 'supplier_bill_payment'
           and source_id in (select id from supplier_bill_payments where supplier_bill_id = ${billId})`,
  )
  return Number(row?.n ?? 0)
}

interface BillWire {
  _id: string
  _version: number
  code: string
  status: string
  supplierId: string
  supplier: string
  supplierBillNumber: string
  billDate: string
  dueDate: string
  purchaseOrderId: string | null
  purchaseOrderCode: string | null
  netHalalas: number
  vatHalalas: number
  grossHalalas: number
  paidHalalas: number
  balanceHalalas: number
  accrualClearedHalalas: number
  voidReason: string | null
}

async function newSupplier(name: string): Promise<string> {
  const owner = await harness.token('owner')
  const res = await post('/procurement/suppliers', owner, { name })
  expect(res.statusCode, res.body).toBe(201)
  return (res.json() as { _id: string })._id
}

let supplierA = ''
let supplierB = ''

/** Earlier than any day these tests run on. */
const PAST_BILL_DATE = '2025-02-01'

function billBody(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    supplierId: supplierA,
    supplierBillNumber: nextBillNumber(),
    /* A bill date in the past and a due date far ahead: a payment may not be
     * dated before its bill or after today (a6-defects/minors), so a bill
     * paid with today's default date must already exist; the far due date
     * keeps every default bill `current` in the aging below. */
    billDate: PAST_BILL_DATE,
    dueDate: '2031-03-03',
    netHalalas: 100_000,
    vatHalalas: 15_000,
    supplierVatNumber: VAT_NO,
    ...overrides,
  }
}

async function createBill(overrides: Record<string, unknown> = {}, token?: string): Promise<BillWire> {
  const bearer = token ?? (await harness.token('accountant'))
  const res = await post('/accounting/supplier-bills', bearer, billBody(overrides))
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as BillWire
}

async function postBill(id: string, token?: string): Promise<BillWire> {
  const bearer = token ?? (await harness.token('owner'))
  const res = await post(`/accounting/supplier-bills/${id}/post`, bearer)
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as BillWire
}

async function pay(id: string, body: Record<string, unknown>, key = freshKey('pay')) {
  const accountant = await harness.token('accountant')
  return post(`/accounting/supplier-bills/${id}/payments`, accountant, body, { 'idempotency-key': key })
}

/** An order with `supplierId`, approved and fully received: the receipt posts
 *  Dr 6000 (no part SKU, so unstocked) / Cr 2000 for qty × unit price. */
async function receivedPo(supplierId: string, qty: number, unitPriceHalalas: number): Promise<{ id: string; code: string }> {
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
    { 'idempotency-key': freshKey('recv') },
  )
  expect(received.statusCode, received.body).toBe(200)
  return { id: po._id, code: po.code }
}

async function approvedPo(supplierId: string): Promise<{ id: string; code: string }> {
  const owner = await harness.token('owner')
  const procurement = await harness.token('procurement')
  const raised = await post('/procurement/purchase-orders', owner, {
    supplierId,
    lines: [{ description: 'Filters', qty: 2, unitPriceHalalas: 1000 }],
  })
  expect(raised.statusCode, raised.body).toBe(201)
  const po = raised.json() as { _id: string; code: string }
  const approved = await post(`/procurement/purchase-orders/${po.code}/approve`, procurement)
  expect(approved.statusCode, approved.body).toBe(200)
  return { id: po._id, code: po.code }
}

beforeAll(async () => {
  supplierA = await newSupplier('Gulf Parts Trading')
  supplierB = await newSupplier('Riyadh Tyre House')
})

/* ------------------------------------------------------------------ create */

describe('POST /accounting/supplier-bills — a draft', () => {
  it('creates BILL-YYYY-0001 as the accountant: draft, gross = net + VAT, audited', async () => {
    const accountant = await harness.token('accountant')
    const res = await post('/accounting/supplier-bills', accountant, billBody({ netHalalas: 200_000, vatHalalas: 30_000 }))
    expect(res.statusCode, res.body).toBe(201)
    const bill = res.json() as BillWire
    expect(bill.code).toBe(`BILL-${new Date().getUTCFullYear()}-0001`)
    expect(bill.status).toBe('draft')
    expect(bill.grossHalalas).toBe(230_000)
    expect(bill.balanceHalalas).toBe(230_000)
    expect(bill.supplier).toBe('Gulf Parts Trading')

    const audit = await rows<{ action: string }>(
      sql`select action from audit_log where entity = 'supplier_bill' and entity_id = ${bill._id}`,
    )
    expect(audit.map((a) => a.action)).toEqual(['create'])
  })

  it('refuses a due date before the bill date (400, dueDate)', async () => {
    const accountant = await harness.token('accountant')
    const res = await post('/accounting/supplier-bills', accountant, billBody({ billDate: '2031-02-10', dueDate: '2031-02-09' }))
    expect(res.statusCode, res.body).toBe(400)
    expect(res.json()).toMatchObject({ error: { field: 'dueDate' } })
  })

  it("refuses VAT without the supplier's VAT number (400, supplierVatNumber)", async () => {
    const accountant = await harness.token('accountant')
    const { supplierVatNumber: _omit, ...body } = billBody()
    const res = await post('/accounting/supplier-bills', accountant, body)
    expect(res.statusCode, res.body).toBe(400)
    expect(res.json()).toMatchObject({ error: { field: 'supplierVatNumber' } })
  })

  it('refuses an unknown supplier (400, supplierId)', async () => {
    const accountant = await harness.token('accountant')
    const res = await post('/accounting/supplier-bills', accountant, billBody({ supplierId: '01JZZZZZZZZZZZZZZZZZZZZZZZ' }))
    expect(res.statusCode, res.body).toBe(400)
    expect(res.json()).toMatchObject({ error: { field: 'supplierId' } })
  })

  it("refuses another supplier's purchase order (422, purchaseOrderId)", async () => {
    const po = await receivedPo(supplierB, 1, 1000)
    const accountant = await harness.token('accountant')
    const res = await post('/accounting/supplier-bills', accountant, billBody({ purchaseOrderId: po.id, netHalalas: 1000, vatHalalas: 150 }))
    expect(res.statusCode, res.body).toBe(422)
    expect(res.json()).toMatchObject({ error: { code: 'rule_violated', field: 'purchaseOrderId' } })
  })

  it('refuses a purchase order nothing has been received against (422)', async () => {
    const po = await approvedPo(supplierA)
    const accountant = await harness.token('accountant')
    const res = await post('/accounting/supplier-bills', accountant, billBody({ purchaseOrderId: po.id }))
    expect(res.statusCode, res.body).toBe(422)
    expect(res.json()).toMatchObject({ error: { code: 'rule_violated', field: 'purchaseOrderId' } })
    expect((res.json() as { error: { message: string } }).error.message).toMatch(/Nothing has been received/)
  })

  it('refuses a non-expense account (400) and accepts another expense account', async () => {
    const accountant = await harness.token('accountant')
    const asset = await post('/accounting/supplier-bills', accountant, billBody({ expenseAccountCode: '1000' }))
    expect(asset.statusCode, asset.body).toBe(400)
    expect(asset.json()).toMatchObject({ error: { field: 'expenseAccountCode' } })
    const cost = await post('/accounting/supplier-bills', accountant, billBody({ expenseAccountCode: '5000' }))
    expect(cost.statusCode, cost.body).toBe(201)
  })

  it("is the duplicate-bill control: one live bill per supplier's number, case-insensitive; a void frees it", async () => {
    const accountant = await harness.token('accountant')
    const number = `DUP-${Date.now()}`
    const first = await post('/accounting/supplier-bills', accountant, billBody({ supplierBillNumber: number }))
    expect(first.statusCode, first.body).toBe(201)

    const again = await post('/accounting/supplier-bills', accountant, billBody({ supplierBillNumber: number.toLowerCase() }))
    expect(again.statusCode, again.body).toBe(409)
    expect(again.json()).toMatchObject({ error: { code: 'conflict', field: 'supplierBillNumber' } })

    /* The same number from a different supplier is a different document. */
    const other = await post('/accounting/supplier-bills', accountant, billBody({ supplierId: supplierB, supplierBillNumber: number }))
    expect(other.statusCode, other.body).toBe(201)

    const voided = await post(`/accounting/supplier-bills/${(first.json() as BillWire)._id}/void`, accountant, {
      reason: 'Entered against the wrong supplier',
    })
    expect(voided.statusCode, voided.body).toBe(200)
    const rerecorded = await post('/accounting/supplier-bills', accountant, billBody({ supplierBillNumber: number }))
    expect(rerecorded.statusCode, rerecorded.body).toBe(201)
  })
})

/* ------------------------------------------------------------------- PATCH */

describe('PATCH /accounting/supplier-bills/:id — a draft only, version-checked', () => {
  it('edits a draft, recomputing gross; a stale version is 409 version_conflict', async () => {
    const accountant = await harness.token('accountant')
    const bill = await createBill()
    const ok = await inject('PATCH', `/accounting/supplier-bills/${bill._id}`, accountant, { netHalalas: 120_000, notes: 'Corrected' }, {
      'if-match-version': String(bill._version),
    })
    expect(ok.statusCode, ok.body).toBe(200)
    const after = ok.json() as BillWire
    expect(after.grossHalalas).toBe(135_000)
    expect(after._version).toBe(bill._version + 1)

    const stale = await inject('PATCH', `/accounting/supplier-bills/${bill._id}`, accountant, { notes: 'Again', _version: bill._version })
    expect(stale.statusCode, stale.body).toBe(409)
    expect(stale.json()).toMatchObject({ error: { code: 'version_conflict' } })
  })

  it('refuses a status in the body (400): every move is an action', async () => {
    const accountant = await harness.token('accountant')
    const bill = await createBill()
    const res = await inject('PATCH', `/accounting/supplier-bills/${bill._id}`, accountant, { status: 'paid' })
    expect(res.statusCode, res.body).toBe(400)
    const row = await get(`/accounting/supplier-bills/${bill._id}`, accountant)
    expect((row.json() as BillWire).status).toBe('draft')
  })

  it('refuses to edit a posted bill (409)', async () => {
    const accountant = await harness.token('accountant')
    const bill = await createBill()
    await postBill(bill._id)
    const res = await inject('PATCH', `/accounting/supplier-bills/${bill._id}`, accountant, { notes: 'late edit' })
    expect(res.statusCode, res.body).toBe(409)
    expect((res.json() as { error: { message: string } }).error.message).toMatch(/void it and record a new one/)
  })
})

/* ---------------------------------------------------------- generic router */

describe('the generic router does not write supplier bills', () => {
  it('registers no DELETE: 404, and the row survives', async () => {
    const accountant = await harness.token('accountant')
    const bill = await createBill()
    const res = await inject('DELETE', `/accounting/supplier-bills/${bill._id}`, accountant)
    expect(res.statusCode, res.body).toBe(404)
    const still = await get(`/accounting/supplier-bills/${bill._id}`, accountant)
    expect(still.statusCode).toBe(200)
    const bulk = await post('/accounting/supplier-bills/bulk-delete', accountant, { ids: [bill._id] })
    expect(bulk.statusCode).toBe(404)
  })

  it('lists through the generic GET, searchable by the supplier number', async () => {
    const accountant = await harness.token('accountant')
    const bill = await createBill()
    const res = await get(`/accounting/supplier-bills?q=${encodeURIComponent(bill.supplierBillNumber)}`, accountant)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as { rows: BillWire[] }
    expect(body.rows.map((r) => r._id)).toEqual([bill._id])
  })
})

/* -------------------------------------------------------------------- RBAC */

describe('RBAC', () => {
  it('gates reads on accounting:v', async () => {
    for (const role of ['technician', 'advisor'] as const) {
      const res = await get('/accounting/supplier-bills', await harness.token(role))
      expect(res.statusCode, role).toBe(403)
    }
    const manager = await get('/accounting/supplier-bills', await harness.token('manager'))
    expect(manager.statusCode).toBe(200)
    const summary = await get('/accounting/payables/summary', await harness.token('technician'))
    expect(summary.statusCode).toBe(403)
  })

  it('gates creation on accounting:c — neither the manager nor the owner records bills', async () => {
    for (const role of ['manager', 'owner'] as const) {
      const res = await post('/accounting/supplier-bills', await harness.token(role), billBody())
      expect(res.statusCode, role).toBe(403)
    }
  })

  it('refuses the recorder posting their own bill (segregation of duties, 403 forbidden)', async () => {
    const accountant = await harness.token('accountant')
    const bill = await createBill({}, accountant)
    const res = await post(`/accounting/supplier-bills/${bill._id}/post`, accountant)
    expect(res.statusCode, res.body).toBe(403)
    expect(res.json()).toMatchObject({ error: { code: 'forbidden' } })
    const row = await get(`/accounting/supplier-bills/${bill._id}`, accountant)
    expect((row.json() as BillWire).status).toBe('draft')

    const other = await harness.token('accountant', { sub: OTHER_ACCOUNTANT })
    const byColleague = await post(`/accounting/supplier-bills/${bill._id}/post`, other)
    expect(byColleague.statusCode, byColleague.body).toBe(200)
  })

  it('refuses a colleague who edited the draft posting it: the last editor is barred', async () => {
    /* A records a placeholder; B rewrites the figures, supplier-side and all,
     * then tries to post. B authored the liability — refused, nothing posted.
     * A third accountant who touched nothing may post. */
    const recorder = await harness.token('accountant')
    const bill = await createBill({ netHalalas: 100, vatHalalas: 0, supplierVatNumber: undefined }, recorder)
    const editor = await harness.token('accountant', { sub: OTHER_ACCOUNTANT })
    const edited = await inject('PATCH', `/accounting/supplier-bills/${bill._id}`, editor, { netHalalas: 2_400_000 }, {
      'if-match-version': String(bill._version),
    })
    expect(edited.statusCode, edited.body).toBe(200)
    const refused = await post(`/accounting/supplier-bills/${bill._id}/post`, editor)
    expect(refused.statusCode, refused.body).toBe(403)
    expect(refused.json()).toMatchObject({ error: { code: 'forbidden' } })
    expect(await entriesFor('supplier_bill', bill._id)).toHaveLength(0)

    const third = await harness.token('accountant', { sub: THIRD_ACCOUNTANT })
    const ok = await post(`/accounting/supplier-bills/${bill._id}/post`, third)
    expect(ok.statusCode, ok.body).toBe(200)
  })

  it('bars an earlier editor too, even after someone else edited last (the audit trail)', async () => {
    const recorder = await harness.token('accountant')
    const bill = await createBill({ netHalalas: 100, vatHalalas: 0, supplierVatNumber: undefined }, recorder)
    const editor = await harness.token('accountant', { sub: OTHER_ACCOUNTANT })
    const first = await inject('PATCH', `/accounting/supplier-bills/${bill._id}`, editor, { netHalalas: 2_400_000 }, {
      'if-match-version': String(bill._version),
    })
    expect(first.statusCode, first.body).toBe(200)
    /* The recorder touches a note last: `updatedBy` is the recorder again. */
    const second = await inject('PATCH', `/accounting/supplier-bills/${bill._id}`, recorder, { notes: 'Checked' }, {
      'if-match-version': String((first.json() as BillWire)._version),
    })
    expect(second.statusCode, second.body).toBe(200)

    const refused = await post(`/accounting/supplier-bills/${bill._id}/post`, editor)
    expect(refused.statusCode, refused.body).toBe(403)
    expect(refused.json()).toMatchObject({ error: { code: 'forbidden' } })
    const row = await get(`/accounting/supplier-bills/${bill._id}`, recorder)
    expect((row.json() as BillWire).status).toBe('draft')
  })

  it("refuses posting above the accountant's ceiling (403 approval_required); the owner may", async () => {
    const tester = await harness.token('test')
    const bill = await createBill({ netHalalas: 2_500_001, vatHalalas: 0, supplierVatNumber: undefined }, tester)
    const accountant = await harness.token('accountant')
    const over = await post(`/accounting/supplier-bills/${bill._id}/post`, accountant)
    expect(over.statusCode, over.body).toBe(403)
    expect(over.json()).toMatchObject({ error: { code: 'approval_required' } })
    expect(await entriesFor('supplier_bill', bill._id)).toHaveLength(0)
    const owner = await harness.token('owner')
    const ok = await post(`/accounting/supplier-bills/${bill._id}/post`, owner)
    expect(ok.statusCode, ok.body).toBe(200)
  })
})

/* ----------------------------------------------------------------- posting */

describe('posting', () => {
  it('posts an unlinked bill: Dr 6000 net, Dr 1400 VAT / Cr 2000 gross — once', async () => {
    const before = await balances(['2000', '6000'])
    const bill = await createBill({ netHalalas: 100_000, vatHalalas: 15_000 })
    const posted = await postBill(bill._id)
    expect(posted.status).toBe('posted')
    expect(posted.accrualClearedHalalas).toBe(0)

    const entries = await entriesFor('supplier_bill', bill._id)
    expect(entries).toHaveLength(1)
    const entry = entries[0]!
    expect(entry.debit).toBe(115_000)
    expect(entry.credit).toBe(115_000)
    expect(entry.lines.get('6000')).toEqual({ debit: 100_000, credit: 0 })
    expect(entry.lines.get('1400')).toEqual({ debit: 15_000, credit: 0 })
    expect(entry.lines.get('2000')).toEqual({ debit: 0, credit: 115_000 })

    const [account] = await rows<{ type: string; branch_id: string | null }>(
      sql`select type, branch_id from chart_of_accounts where org_id = ${SEED.orgId} and code = '1400'`,
    )
    expect(account).toEqual({ type: 'Assets', branch_id: null })

    const after = await balances(['2000', '6000'])
    expect(after['2000']! - before['2000']!).toBe(115_000)
    expect(after['6000']! - before['6000']!).toBe(100_000)

    const owner = await harness.token('owner')
    const again = await post(`/accounting/supplier-bills/${bill._id}/post`, owner)
    expect(again.statusCode, again.body).toBe(409)
    expect(await entriesFor('supplier_bill', bill._id)).toHaveLength(1)
  })

  it('posts a PO-linked bill against the receipt accrual, never crediting 2000 twice', async () => {
    const po = await receivedPo(supplierA, 10, 5_000) // received value 50,000, already Cr 2000
    const before = await balances(['2000', '6000', '1400'])

    const first = await createBill({ purchaseOrderId: po.id, netHalalas: 50_000, vatHalalas: 7_500 })
    expect(first.purchaseOrderCode).toBe(po.code)
    const posted = await postBill(first._id)
    expect(posted.accrualClearedHalalas).toBe(50_000)

    const [entry] = await entriesFor('supplier_bill', first._id)
    expect(entry!.lines.has('6000')).toBe(false)
    expect(entry!.lines.get('1400')).toEqual({ debit: 7_500, credit: 0 })
    expect(entry!.lines.get('2000')).toEqual({ debit: 0, credit: 7_500 })
    const after = await balances(['2000', '6000', '1400'])
    /* The no-double-post assertion: payables move by the VAT alone. */
    expect(after['2000']! - before['2000']!).toBe(7_500)
    expect(after['6000']! - before['6000']!).toBe(0)

    /* Nothing left to clear on the order: a second bill for even 1 halala of
     * net is refused, naming the field. */
    const second = await createBill({ purchaseOrderId: po.id, netHalalas: 1, vatHalalas: 0, supplierVatNumber: undefined })
    const owner = await harness.token('owner')
    const refused = await post(`/accounting/supplier-bills/${second._id}/post`, owner)
    expect(refused.statusCode, refused.body).toBe(422)
    expect(refused.json()).toMatchObject({ error: { code: 'rule_violated', field: 'netHalalas' } })

    /* Voiding the first returns its accrual to the order. */
    const voided = await post(`/accounting/supplier-bills/${first._id}/void`, owner, { reason: 'Duplicate of a paper bill' })
    expect(voided.statusCode, voided.body).toBe(200)
    const nowOk = await post(`/accounting/supplier-bills/${second._id}/post`, owner)
    expect(nowOk.statusCode, nowOk.body).toBe(200)
    expect((nowOk.json() as BillWire).accrualClearedHalalas).toBe(1)
  })
})

/* --------------------------------------------------------------------- pay */

describe('POST /accounting/supplier-bills/:id/payments', () => {
  it('requires an Idempotency-Key, pays in part and in full, and replays without paying twice', async () => {
    const bill = await createBill({ netHalalas: 100_000, vatHalalas: 15_000 })
    await postBill(bill._id)
    const accountant = await harness.token('accountant')

    const noKey = await post(`/accounting/supplier-bills/${bill._id}/payments`, accountant, { method: 'Bank transfer', amountHalalas: 1000 })
    expect(noKey.statusCode, noKey.body).toBe(400)
    expect(noKey.json()).toMatchObject({ error: { field: 'Idempotency-Key' } })

    /* Finance F1-03: a transfer leaves the bank journal (BNK1), not the cash
     * box. F1-07: through its payment method line, which names no account, so
     * it waits on outstanding payments (template 2900, a liability) until the
     * bank statement clears it; before F1-07 it credited the bank (1010). */
    const before = await balances(['2000', '2900'])
    const key = freshKey('bill-pay')
    const body = { method: 'Bank transfer', amountHalalas: 40_000, reference: 'TRF-1' }
    const first = await pay(bill._id, body, key)
    expect(first.statusCode, first.body).toBe(201)
    const firstBody = first.json() as { payment: { _id: string; amountHalalas: number }; bill: BillWire }
    expect(firstBody.bill.status).toBe('partially_paid')
    expect(firstBody.bill.balanceHalalas).toBe(75_000)

    const [entry] = await entriesFor('supplier_bill_payment', firstBody.payment._id)
    expect(entry!.lines.get('2000')).toEqual({ debit: 40_000, credit: 0 })
    expect(entry!.lines.get('2900')).toEqual({ debit: 0, credit: 40_000 })
    const after = await balances(['2000', '2900'])
    expect(before['2000']! - after['2000']!).toBe(40_000)
    expect(after['2900']! - before['2900']!).toBe(40_000)

    const replay = await pay(bill._id, body, key)
    expect(replay.statusCode, replay.body).toBe(201)
    expect(replay.json()).toEqual(firstBody)
    expect(await paymentRowsFor(bill._id)).toBe(1)
    expect(await paymentEntriesFor(bill._id)).toBe(1)

    const reused = await pay(bill._id, { ...body, amountHalalas: 41_000 }, key)
    expect(reused.statusCode, reused.body).toBe(409)

    const over = await pay(bill._id, { method: 'Bank transfer', amountHalalas: 75_001 })
    expect(over.statusCode, over.body).toBe(422)
    expect(over.json()).toMatchObject({ error: { code: 'rule_violated', field: 'amountHalalas' } })

    const rest = await pay(bill._id, { method: 'Cash' })
    expect(rest.statusCode, rest.body).toBe(201)
    const settled = (rest.json() as { bill: BillWire }).bill
    expect(settled.status).toBe('paid')
    expect(settled.balanceHalalas).toBe(0)

    const again = await pay(bill._id, { method: 'Cash' })
    expect(again.statusCode, again.body).toBe(409)

    /* paid is final: a void is refused by the lifecycle table. */
    const owner = await harness.token('owner')
    const voidPaid = await post(`/accounting/supplier-bills/${bill._id}/void`, owner, { reason: 'too late' })
    expect(voidPaid.statusCode, voidPaid.body).toBe(422)
    expect((voidPaid.json() as { error: { message: string } }).error.message).toMatch(/paid is final/)
  })

  it('refuses paying a draft (422 from the lifecycle)', async () => {
    const bill = await createBill()
    const res = await pay(bill._id, { method: 'Cash' })
    expect(res.statusCode, res.body).toBe(422)
    expect(res.json()).toMatchObject({ error: { code: 'rule_violated', field: 'status' } })
    expect(await paymentRowsFor(bill._id)).toBe(0)
  })

  it('holds the ceiling on the CUMULATIVE paid total, writing nothing above it', async () => {
    const bill = await createBill({ netHalalas: 3_000_000, vatHalalas: 0, supplierVatNumber: undefined })
    await postBill(bill._id)
    const first = await pay(bill._id, { method: 'Bank transfer', amountHalalas: 2_000_000 })
    expect(first.statusCode, first.body).toBe(201)

    /* 2,000,000 + 600,000 = 2,600,000 > the accountant's 2,500,000. */
    const split = await pay(bill._id, { method: 'Bank transfer', amountHalalas: 600_000 })
    expect(split.statusCode, split.body).toBe(403)
    expect(split.json()).toMatchObject({ error: { code: 'approval_required' } })
    expect(await paymentRowsFor(bill._id)).toBe(1)
    const row = await get(`/accounting/supplier-bills/${bill._id}`, await harness.token('accountant'))
    expect((row.json() as BillWire).paidHalalas).toBe(2_000_000)
  })

  it("lets the owner settle a bill above the accountant's ceiling (payments:c + unlimited approvals)", async () => {
    /* The dead end this closes: the accountant pays to its SAR 25,000 ceiling,
     * the bill is partially_paid and cannot be voided; the balance must still
     * be payable by someone. */
    const bill = await createBill({ netHalalas: 3_000_000, vatHalalas: 450_000 })
    await postBill(bill._id)
    const first = await pay(bill._id, { method: 'Bank transfer', amountHalalas: 2_500_000 })
    expect(first.statusCode, first.body).toBe(201)
    const over = await pay(bill._id, { method: 'Bank transfer' })
    expect(over.statusCode, over.body).toBe(403)
    expect(over.json()).toMatchObject({ error: { code: 'approval_required' } })

    const owner = await harness.token('owner')
    const rest = await post(`/accounting/supplier-bills/${bill._id}/payments`, owner, { method: 'Bank transfer' }, {
      'idempotency-key': freshKey('owner-pay'),
    })
    expect(rest.statusCode, rest.body).toBe(201)
    const row = await get(`/accounting/supplier-bills/${bill._id}`, owner)
    expect(row.json()).toMatchObject({ status: 'paid', paidHalalas: 3_450_000, balanceHalalas: 0 })
    expect(await paymentRowsFor(bill._id)).toBe(2)
  })

  it('refuses a role that moves cash but cannot see the books (frontdesk: payments:c, no accounting:v)', async () => {
    const bill = await createBill()
    await postBill(bill._id)
    const frontdesk = await harness.token('frontdesk')
    const res = await post(`/accounting/supplier-bills/${bill._id}/payments`, frontdesk, { method: 'Cash' }, {
      'idempotency-key': freshKey('fd-pay'),
    })
    expect(res.statusCode, res.body).toBe(403)
    expect(res.json()).toMatchObject({ error: { code: 'forbidden' } })
    expect(await paymentRowsFor(bill._id)).toBe(0)
  })

  /* ── a6-defects/minors ── */
  it('bounds paidOn by the bill date and today (Riyadh), both inclusive; a refusal writes nothing', async () => {
    const today = riyadhToday()
    const billDate = isoMinusDays(today, 10)
    const bill = await createBill({ billDate, dueDate: today, netHalalas: 40_000, vatHalalas: 0, supplierVatNumber: undefined })
    await postBill(bill._id)

    const early = await pay(bill._id, { method: 'Cash', amountHalalas: 1_000, paidOn: isoMinusDays(billDate, 1) })
    expect(early.statusCode, early.body).toBe(422)
    expect(early.json()).toMatchObject({ error: { code: 'rule_violated', field: 'paidOn' } })

    const future = await pay(bill._id, { method: 'Cash', amountHalalas: 1_000, paidOn: isoMinusDays(today, -1) })
    expect(future.statusCode, future.body).toBe(422)
    expect(future.json()).toMatchObject({ error: { code: 'rule_violated', field: 'paidOn' } })
    expect(await paymentRowsFor(bill._id)).toBe(0)
    expect(await paymentEntriesFor(bill._id)).toBe(0)

    /* The bill date itself and today are both payable. */
    const onBillDate = await pay(bill._id, { method: 'Cash', amountHalalas: 1_000, paidOn: billDate })
    expect(onBillDate.statusCode, onBillDate.body).toBe(201)
    expect(onBillDate.json()).toMatchObject({ payment: { paidOn: billDate } })
    const onToday = await pay(bill._id, { method: 'Cash', amountHalalas: 1_000, paidOn: today })
    expect(onToday.statusCode, onToday.body).toBe(201)
    expect(onToday.json()).toMatchObject({ payment: { paidOn: today } })

    /* Omitted, it defaults to today in Riyadh — inside the bounds by construction. */
    const byDefault = await pay(bill._id, { method: 'Cash', amountHalalas: 1_000 })
    expect(byDefault.statusCode, byDefault.body).toBe(201)
    expect(byDefault.json()).toMatchObject({ payment: { paidOn: today } })
    expect(await paymentRowsFor(bill._id)).toBe(3)
  })

  it('refuses any payment on a bill dated after today: no paid-on date can satisfy both bounds', async () => {
    const tomorrow = isoMinusDays(riyadhToday(), -1)
    const bill = await createBill({ billDate: tomorrow, dueDate: tomorrow })
    await postBill(bill._id)
    const res = await pay(bill._id, { method: 'Cash' })
    expect(res.statusCode, res.body).toBe(422)
    expect(res.json()).toMatchObject({ error: { code: 'rule_violated', field: 'paidOn' } })
    expect(await paymentRowsFor(bill._id)).toBe(0)
  })
  /* ── end ── */

  it('lists a bill\'s payments', async () => {
    const bill = await createBill()
    await postBill(bill._id)
    await pay(bill._id, { method: 'Cash', amountHalalas: 5_000 })
    const res = await get(`/accounting/supplier-bills/${bill.code}/payments`, await harness.token('manager'))
    expect(res.statusCode, res.body).toBe(200)
    expect((res.json() as { rows: { amountHalalas: number }[] }).rows.map((r) => r.amountHalalas)).toEqual([5_000])
  })
})

/* -------------------------------------------------------------------- void */

describe('POST /accounting/payments · a bill paid through the Register Payment wizard', () => {
  it('pays a posted bill outbound: the bill is paid, its own figures and its move agree', async () => {
    const bill = await createBill()
    await postBill(bill._id)
    const accountant = await harness.token('accountant')
    const part = await post(
      '/accounting/payments',
      accountant,
      { paymentType: 'outbound', billIds: [bill._id], amountHalalas: 15_000, method: 'Bank transfer' },
      { 'idempotency-key': freshKey('wiz') },
    )
    expect(part.statusCode, part.body).toBe(201)
    expect(part.json()).toMatchObject({ state: 'in_process', matchedHalalas: 15_000, residualHalalas: 0 })
    let [row] = await rows<{ status: string; paid_halalas: string; payment_state: string | null }>(sql`
      select b.status, b.paid_halalas, s.payment_state
        from supplier_bills b
        left join journal_entries e on e.source = 'supplier_bill' and e.source_id = b.id and e.deleted_at is null
        left join journal_entry_payment_state s on s.journal_entry_id = e.id
       where b.id = ${bill._id}`)
    expect(row).toMatchObject({ status: 'partially_paid', paid_halalas: '15000', payment_state: 'partial' })

    const rest = await post(
      '/accounting/payments',
      accountant,
      { paymentType: 'outbound', billIds: [bill._id], method: 'Cash' },
      { 'idempotency-key': freshKey('wiz') },
    )
    expect(rest.statusCode, rest.body).toBe(201)
    expect(rest.json()).toMatchObject({ state: 'paid', amountHalalas: 100_000, matchedHalalas: 100_000 })
    ;[row] = await rows<{ status: string; paid_halalas: string; payment_state: string | null }>(sql`
      select b.status, b.paid_halalas, s.payment_state
        from supplier_bills b
        left join journal_entries e on e.source = 'supplier_bill' and e.source_id = b.id and e.deleted_at is null
        left join journal_entry_payment_state s on s.journal_entry_id = e.id
       where b.id = ${bill._id}`)
    /* The transfer is still on the outstanding account, so the bill is
     * `in_payment` although nothing is left to pay (Odoo). */
    expect(row).toMatchObject({ status: 'paid', paid_halalas: '115000', payment_state: 'in_payment' })

    const nothingLeft = await post(
      '/accounting/payments',
      accountant,
      { paymentType: 'outbound', billIds: [bill._id], method: 'Cash' },
      { 'idempotency-key': freshKey('wiz') },
    )
    expect(nothingLeft.statusCode, nothingLeft.body).toBe(422)
  })
})

describe('POST /accounting/supplier-bills/:id/void', () => {
  it('voids a draft with a reason and posts nothing', async () => {
    const bill = await createBill()
    const accountant = await harness.token('accountant')
    const noReason = await post(`/accounting/supplier-bills/${bill._id}/void`, accountant, {})
    expect(noReason.statusCode, noReason.body).toBe(400)

    const res = await post(`/accounting/supplier-bills/${bill._id}/void`, accountant, { reason: 'Never received' })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ status: 'void', voidReason: 'Never received' })
    expect(await entriesFor('supplier_bill_void', bill._id)).toHaveLength(0)

    const again = await post(`/accounting/supplier-bills/${bill._id}/void`, accountant, { reason: 'Again' })
    expect(again.statusCode, again.body).toBe(409)
  })

  it('voids a posted bill with the exact mirror entry, returning every balance', async () => {
    const codes = ['2000', '1400', '6000']
    const before = await balances(codes)
    const bill = await createBill({ netHalalas: 80_000, vatHalalas: 12_000 })
    await postBill(bill._id)

    /* A posted bill is un-recognised under accounting:a — the accountant may
     * void a draft (e) but a posted bill needs the authority it was posted
     * under; the manager holds neither. */
    const manager = await harness.token('manager')
    const refused = await post(`/accounting/supplier-bills/${bill._id}/void`, manager, { reason: 'x' })
    expect(refused.statusCode, refused.body).toBe(403)

    const owner = await harness.token('owner')
    const res = await post(`/accounting/supplier-bills/${bill._id}/void`, owner, { reason: 'Supplier withdrew the invoice' })
    expect(res.statusCode, res.body).toBe(200)

    const [original] = await entriesFor('supplier_bill', bill._id)
    const [reversal] = await entriesFor('supplier_bill_void', bill._id)
    expect(reversal).toBeDefined()
    for (const [code, line] of original!.lines) {
      expect(reversal!.lines.get(code), code).toEqual({ debit: line.credit, credit: line.debit })
    }
    expect(await balances(codes)).toEqual(before)
  })

  it('refuses voiding a partially paid bill (422)', async () => {
    const bill = await createBill()
    await postBill(bill._id)
    await pay(bill._id, { method: 'Cash', amountHalalas: 1_000 })
    const owner = await harness.token('owner')
    const res = await post(`/accounting/supplier-bills/${bill._id}/void`, owner, { reason: 'x' })
    expect(res.statusCode, res.body).toBe(422)
    expect(res.json()).toMatchObject({ error: { code: 'rule_violated', field: 'status' } })
  })
})

/* ------------------------------------------------------------- isolation */

describe('tenant isolation', () => {
  it("hides this organization's bills from a neighbour: list, detail and every action are 404", async () => {
    const bill = await createBill()
    const neighbour = await harness.token('test', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })

    const list = await get('/accounting/supplier-bills?pageSize=200', neighbour)
    expect(list.statusCode, list.body).toBe(200)
    expect((list.json() as { rows: BillWire[] }).rows).toEqual([])

    expect((await get(`/accounting/supplier-bills/${bill._id}`, neighbour)).statusCode).toBe(404)
    expect((await get(`/accounting/supplier-bills/${bill._id}/payments`, neighbour)).statusCode).toBe(404)
    expect((await post(`/accounting/supplier-bills/${bill._id}/post`, neighbour)).statusCode).toBe(404)
    const payRes = await post(`/accounting/supplier-bills/${bill._id}/payments`, neighbour, { method: 'Cash' }, {
      'idempotency-key': freshKey('xt'),
    })
    expect(payRes.statusCode).toBe(404)
    expect((await post(`/accounting/supplier-bills/${bill._id}/void`, neighbour, { reason: 'x' })).statusCode).toBe(404)
    expect((await inject('PATCH', `/accounting/supplier-bills/${bill._id}`, neighbour, { notes: 'x' })).statusCode).toBe(404)

    const summary = await get('/accounting/payables/summary', neighbour)
    expect(summary.statusCode).toBe(200)
    expect(summary.json()).toMatchObject({ openCount: 0, outstandingHalalas: 0 })

    /* And the neighbour cannot bill against this org's supplier. */
    const create = await post('/accounting/supplier-bills', neighbour, billBody())
    expect(create.statusCode, create.body).toBe(400)
    expect(create.json()).toMatchObject({ error: { field: 'supplierId' } })
  })
})

/* ----------------------------------------------------------------- summary */

interface Summary {
  asOf: string
  openCount: number
  outstandingHalalas: number
  overdueHalalas: number
  dueNext7DaysHalalas: number
  buckets: { bucket: string; count: number; balanceHalalas: number }[]
  authority: { ceilingHalalas: number | null; canCreate: boolean; canPost: boolean; canPay: boolean; canVoid: boolean }
}

const AS_OF = '2031-06-30'

function isoMinusDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - days)
  return d.toISOString().slice(0, 10)
}

async function summary(role: 'accountant' | 'owner' = 'accountant'): Promise<Summary> {
  const res = await get(`/accounting/payables/summary?asOf=${AS_OF}`, await harness.token(role))
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as Summary
}

const bucketOf = (s: Summary, name: string) => s.buckets.find((b) => b.bucket === name)!

describe('GET /accounting/payables/summary', () => {
  it('ages open bills into the five buckets, balance = gross − paid, excluding draft, void and paid', async () => {
    const before = await summary()
    /* days past due → expected bucket */
    const cases: [number, string, number][] = [
      [-5, 'current', 10_000],
      [10, 'd1_30', 20_000],
      [45, 'd31_60', 30_000],
      [75, 'd61_90', 40_000],
      [120, 'd90_plus', 50_000],
    ]
    for (const [overdue, , net] of cases) {
      const due = isoMinusDays(AS_OF, overdue)
      const bill = await createBill({ billDate: isoMinusDays(due, 30), dueDate: due, netHalalas: net, vatHalalas: 0, supplierVatNumber: undefined })
      await postBill(bill._id)
    }
    /* Part-paid: counts at its balance. */
    /* Paid below, so dated in the past: the aging reads only the due date. */
    const partial = await createBill({ billDate: PAST_BILL_DATE, dueDate: isoMinusDays(AS_OF, 10), netHalalas: 9_000, vatHalalas: 0, supplierVatNumber: undefined })
    await postBill(partial._id)
    await pay(partial._id, { method: 'Cash', amountHalalas: 4_000 })
    /* Excluded: a draft, a void and a fully paid bill. */
    await createBill({ dueDate: isoMinusDays(AS_OF, 10), billDate: isoMinusDays(AS_OF, 20) })
    const toVoid = await createBill({ dueDate: isoMinusDays(AS_OF, 10), billDate: isoMinusDays(AS_OF, 20) })
    await post(`/accounting/supplier-bills/${toVoid._id}/void`, await harness.token('accountant'), { reason: 'x' })
    const toPay = await createBill({ dueDate: isoMinusDays(AS_OF, 10), billDate: PAST_BILL_DATE, netHalalas: 7_000, vatHalalas: 0, supplierVatNumber: undefined })
    await postBill(toPay._id)
    await pay(toPay._id, { method: 'Cash' })

    const after = await summary()
    expect(after.asOf).toBe(AS_OF)
    expect(after.openCount - before.openCount).toBe(6)
    expect(after.outstandingHalalas - before.outstandingHalalas).toBe(150_000 + 5_000)
    for (const [, bucket, net] of cases) {
      const extra = bucket === 'd1_30' ? 5_000 : 0
      const extraCount = bucket === 'd1_30' ? 1 : 0
      expect(bucketOf(after, bucket).count - bucketOf(before, bucket).count, bucket).toBe(1 + extraCount)
      expect(bucketOf(after, bucket).balanceHalalas - bucketOf(before, bucket).balanceHalalas, bucket).toBe(net + extra)
    }
    /* The current bill is due in 5 days: inside "next 7 days", not overdue. */
    expect(after.dueNext7DaysHalalas - before.dueNext7DaysHalalas).toBe(10_000)
    expect(after.overdueHalalas - before.overdueHalalas).toBe(145_000)
  })

  it('agrees with the contract apAgingBucket on every open bill', async () => {
    const accountant = await harness.token('accountant')
    const open: BillWire[] = []
    for (const status of ['posted', 'partially_paid']) {
      const res = await get(`/accounting/supplier-bills?pageSize=200&filter[status]=${status}`, accountant)
      open.push(...(res.json() as { rows: BillWire[] }).rows)
    }
    const expected = new Map<string, { count: number; balance: number }>()
    for (const bill of open) {
      const bucket = apAgingBucket(bill.dueDate, AS_OF)
      const cur = expected.get(bucket) ?? { count: 0, balance: 0 }
      expected.set(bucket, { count: cur.count + 1, balance: cur.balance + bill.balanceHalalas })
    }
    const s = await summary()
    for (const b of s.buckets) {
      expect({ count: b.count, balance: b.balanceHalalas }, b.bucket).toEqual(expected.get(b.bucket) ?? { count: 0, balance: 0 })
    }
    expect(s.openCount).toBe(open.length)
  })

  it("reports the caller's authority: the accountant's ceiling, the owner's unlimited", async () => {
    const accountant = await summary('accountant')
    expect(accountant.authority).toMatchObject({ ceilingHalalas: 2_500_000, canCreate: true, canPost: true, canPay: true, canVoid: true })
    const owner = await summary('owner')
    expect(owner.authority).toMatchObject({ ceilingHalalas: null, canCreate: false, canPost: true, canPay: true, canVoid: true })
  })

  it('refuses a malformed asOf (400)', async () => {
    const res = await get('/accounting/payables/summary?asOf=2031-02-30', await harness.token('accountant'))
    expect(res.statusCode).toBe(400)
  })
})

/* ------------------------------------------------------ the pure rules */

describe('apAgingBucket / checkBillPayment', () => {
  it('draws the bucket boundaries at 0, 30, 60 and 90 days past due', () => {
    const asOf = '2031-06-30'
    const at = (days: number) => apAgingBucket(isoMinusDays(asOf, days), asOf)
    expect(at(-1)).toBe('current')
    expect(at(0)).toBe('current')
    expect(at(1)).toBe('d1_30')
    expect(at(30)).toBe('d1_30')
    expect(at(31)).toBe('d31_60')
    expect(at(60)).toBe('d31_60')
    expect(at(61)).toBe('d61_90')
    expect(at(90)).toBe('d61_90')
    expect(at(91)).toBe('d90_plus')
  })

  it('refuses a payment above the remaining balance, or of nothing', () => {
    expect(checkBillPayment({ grossHalalas: 1000, paidHalalas: 400, amountHalalas: 600 })).toBeNull()
    expect(checkBillPayment({ grossHalalas: 1000, paidHalalas: 400, amountHalalas: 601 })).toMatchObject({ field: 'amountHalalas' })
    expect(checkBillPayment({ grossHalalas: 1000, paidHalalas: 0, amountHalalas: 0 })).toMatchObject({ field: 'amountHalalas' })
  })

  /* ── a6-defects/minors ── */
  it('checkBillPaidOn: bill date and today inclusive, before or after refused on paidOn', () => {
    const args = { billDate: '2026-03-10', today: '2026-03-20' }
    expect(checkBillPaidOn({ ...args, paidOn: '2026-03-10' })).toBeNull()
    expect(checkBillPaidOn({ ...args, paidOn: '2026-03-20' })).toBeNull()
    expect(checkBillPaidOn({ ...args, paidOn: '2026-03-09' })).toMatchObject({ field: 'paidOn', message: /before the bill date/ })
    expect(checkBillPaidOn({ ...args, paidOn: '2026-03-21' })).toMatchObject({ field: 'paidOn', message: /in the future/ })
  })
  /* ── end ── */
})
