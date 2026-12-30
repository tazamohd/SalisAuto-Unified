/** C4 spare parts flow end to end (HANDOFF §7, P1–P3): the in-stock
 *  shortcut, RFQ → quotes → pick → customer approval at sale prices, reject
 *  and modify, the expired price, the unset markup, supplier cost never
 *  reaching the customer, the GRN's damaged split → return → expected credit
 *  note, the 3-way match (ok, quantity and price mismatch), the three issue
 *  variants, unused returns, approved parts becoming a supplement, permissions
 *  and tenant isolation. The pure rules are in
 *  `packages/contract/test/parts-flow.test.ts`.
 *
 *  The money here is a test fixture only: customer approval subtotal
 *  1,605.00, VAT 240.75, total 1,845.75; GRN received value 1,180.00 =
 *  460.00 + 720.00. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { ulid } from 'ulid'
import { PARTS_FLOW_MESSAGES } from '@salis/contract'
import type { EstimateVersion, GoodsReceipt, PartsCustomerOffer, PartsRequest, SupplierReturn, ThreeWayMatch } from '@salis/contract'
import { insertUser, presetOrgDecisions, principalId, startHarness, SEED, type Harness } from './harness'
import { recordBefore } from './stage-records'
import { withTenant, type Principal } from '../src/db/tenant'

let harness: Harness
let admin: ReturnType<typeof postgres>
let owner: string
let manager: string
let parts: string
let customer: string
let otherCustomer: string
let technicianId: string

const API = '/api/v1'
const SUFFIX = ulid().slice(-6)
const SKU = { stock: `STK-${SUFFIX}`, a: `SUPA-${SUFFIX}`, b: `SUPB-${SUFFIX}` }
const SUPPLIER = { s1: ulid(), s2: ulid() }
const CUSTOMER_ID = ulid()
const CUSTOMER_USER = ulid()
const OTHER_CUSTOMER_ID = ulid()
const OTHER_CUSTOMER_USER = ulid()

function send(method: 'GET' | 'POST' | 'PATCH' | 'PUT', url: string, token: string, body?: unknown, headers: Record<string, string> = {}) {
  return harness.app.inject({
    method,
    url: `${API}${url}`,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers,
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

async function platformSql<T>(fn: (q: postgres.TransactionSql) => Promise<T>): Promise<T> {
  return admin.begin(async (q) => {
    await q`select set_config('app.scope', 'platform', true)`
    return fn(q)
  }) as Promise<T>
}

async function partRow(sku: string) {
  const [row] = await platformSql((q) => q`select on_hand, reserved from parts where sku = ${sku} and org_id = ${SEED.orgId}`)
  return { onHand: Number(row!.on_hand), reserved: Number(row!.reserved) }
}

async function newJob(customerId = CUSTOMER_ID, opts: { estimate?: boolean } = {}): Promise<string> {
  const res = await send('POST', '/jobs', owner, { customerName: `Parts customer ${ulid()}`, vehicleLabel: 'Toyota Camry 2022', vehiclePlate: 'ABJ 1042', service: 'repair' })
  expect(res.statusCode, res.body).toBe(201)
  const jobId = (res.json() as { _id: string })._id
  await platformSql((q) => q`update job_cards set customer_id = ${customerId} where id = ${jobId}`)
  /* Approved parts always reach the job's estimate, so the card has one. */
  if (opts.estimate !== false) await estimateFor(jobId)
  return jobId
}

async function estimateFor(jobId: string): Promise<string> {
  for (const to of ['inspection', 'estimate']) expect((await send('POST', `/jobs/${jobId}/transition`, owner, { to, ...(await recordBefore(harness.app, owner, jobId, to)) })).statusCode).toBe(200)
  const estimate = await send('POST', '/estimates', owner, {
    jobCardId: jobId,
    customerName: 'Parts customer',
    vehicleLabel: 'Toyota Camry 2022',
    lines: [{ description: 'Inspection', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
  })
  expect(estimate.statusCode, estimate.body).toBe(201)
  return (estimate.json() as { _id: string })._id
}

async function versionsOf(estimateId: string): Promise<EstimateVersion[]> {
  const versions = (await send('GET', `/estimates/${estimateId}/versions`, owner)).json() as { rows?: EstimateVersion[] } | EstimateVersion[]
  return Array.isArray(versions) ? versions : versions.rows!
}

async function newRequest(jobId: string, lines: { partSku: string; qty: number; description?: string }[], rework = false): Promise<PartsRequest> {
  const res = await send('POST', '/parts/requests', parts, {
    jobCardId: jobId,
    reason: 'Front brakes and suspension',
    lines: lines.map((l) => ({ description: l.description ?? `Part ${l.partSku}`, ...l })),
    ...(rework ? { rework: true } : {}),
  })
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as PartsRequest
}


const lineOf = (request: PartsRequest, sku: string) => request.lines.find((l) => l.partSku === sku)!

async function quoteAndPick(request: PartsRequest, sku: string, quotes: { supplierId: string; partKind: 'oem' | 'aftermarket'; unitCostHalalas: number; etaDays: number }[], pick: number): Promise<PartsRequest> {
  const line = lineOf(request, sku)
  const rfq = await send('POST', `/parts/lines/${line.id}/rfq`, parts, { supplierIds: [...new Set(quotes.map((q) => q.supplierId))] })
  expect(rfq.statusCode, rfq.body).toBe(200)
  const rfqId = lineOf(rfq.json() as PartsRequest, sku).rfq!.id
  let latest = rfq.json() as PartsRequest
  for (const q of quotes) {
    const res = await send('POST', `/parts/rfqs/${rfqId}/quotes`, parts, q)
    expect(res.statusCode, res.body).toBe(201)
    latest = res.json() as PartsRequest
  }
  const quoteId = lineOf(latest, sku).rfq!.quotes[pick]!.id
  const picked = await send('POST', `/parts/lines/${line.id}/pick`, parts, { quoteId })
  expect(picked.statusCode, picked.body).toBe(200)
  return picked.json() as PartsRequest
}

/** Every key anywhere in a JSON value. */
function keysOf(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) value.forEach((v) => keysOf(v, out))
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      out.push(k)
      keysOf(v, out)
    }
  }
  return out
}

beforeAll(async () => {
  harness = await startHarness()
  admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
  await presetOrgDecisions(harness.env, { 'workshop.gateCustomerApproval': false })
  await withTenant(
    harness.handle.db,
    { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'platform' } as Principal,
    async (tx) => {
      for (const role of ['owner', 'manager', 'parts', 'technician'] as const) await insertUser(tx, { id: principalId(role), role })
    },
  )
  await platformSql(async (q) => {
    await q`insert into parts (id, org_id, branch_id, name, sku, price_halalas, cost_halalas, on_hand) values
      (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Oil filter', ${SKU.stock}, 13000, 8000, 20),
      (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Brake disc', ${SKU.a}, 0, null, 0),
      (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Shock absorber', ${SKU.b}, 0, null, 0)`
    await q`insert into suppliers (id, org_id, code, name) values
      (${SUPPLIER.s1}, ${SEED.orgId}, ${`S1-${SUFFIX}`}, 'Genuine Parts Co.'),
      (${SUPPLIER.s2}, ${SEED.orgId}, ${`S2-${SUFFIX}`}, 'Aftermarket Hub')`
    await q`insert into customers (id, org_id, branch_id, name, phone) values
      (${CUSTOMER_ID}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Parts customer', '+966500000201'),
      (${OTHER_CUSTOMER_ID}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Other customer', '+966500000202')`
    await q`insert into users (id, org_id, branch_id, email, name, role, customer_id) values
      (${CUSTOMER_USER}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`${CUSTOMER_USER.toLowerCase()}@parts.test`}, 'Parts customer', 'customer', ${CUSTOMER_ID}),
      (${OTHER_CUSTOMER_USER}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`${OTHER_CUSTOMER_USER.toLowerCase()}@parts.test`}, 'Other customer', 'customer', ${OTHER_CUSTOMER_ID})`
    const [tech] = await q`select id from technicians where org_id = ${SEED.orgId} and deleted_at is null order by id limit 1`
    technicianId = tech!.id as string
  })
  owner = await harness.token('owner')
  manager = await harness.token('manager')
  parts = await harness.token('parts')
  customer = await harness.token('customer', { customerId: CUSTOMER_ID, sub: CUSTOMER_USER })
  otherCustomer = await harness.token('customer', { customerId: OTHER_CUSTOMER_ID, sub: OTHER_CUSTOMER_USER })
}, 180_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await harness?.close()
})

describe('parts flow — request to issue', () => {
  let jobId: string
  let request: PartsRequest
  let purchaseOrderId: string
  let grn: GoodsReceipt

  it('reserves an in-stock line at once and sends the rest out for quotes', async () => {
    jobId = await newJob()
    const before = await partRow(SKU.stock)
    request = await newRequest(jobId, [
      { partSku: SKU.stock, qty: 1 },
      { partSku: SKU.a, qty: 2 },
      { partSku: SKU.b, qty: 4 },
    ])
    expect(request.code).toMatch(/^PR-\d{4}-\d{4}$/)
    expect(lineOf(request, SKU.stock).state).toBe('reserved')
    expect(lineOf(request, SKU.stock).saleUnitHalalas).toBe(13_000)
    expect(lineOf(request, SKU.a).state).toBe('rfq')
    expect(lineOf(request, SKU.b).state).toBe('rfq')
    expect((await partRow(SKU.stock)).reserved).toBe(before.reserved + 1)
    expect(request.step).toBe('supplier_quotes')
  })

  it('refuses to send while a non-stock line has no pick, and never applies the suggestion', async () => {
    const line = lineOf(request, SKU.a)
    const rfq = await send('POST', `/parts/lines/${line.id}/rfq`, parts, { supplierIds: [SUPPLIER.s1, SUPPLIER.s2] })
    expect(rfq.statusCode, rfq.body).toBe(200)
    const rfqView = lineOf(rfq.json() as PartsRequest, SKU.a).rfq!
    expect(rfqView.code).toMatch(/^RFQ-\d{4}-\d{4}$/)
    await send('POST', `/parts/rfqs/${rfqView.id}/quotes`, parts, { supplierId: SUPPLIER.s2, partKind: 'aftermarket', unitCostHalalas: 15_000, etaDays: 1 })
    const quoted = await send('POST', `/parts/rfqs/${rfqView.id}/quotes`, parts, { supplierId: SUPPLIER.s1, partKind: 'oem', unitCostHalalas: 23_000, etaDays: 3 })
    expect(quoted.statusCode, quoted.body).toBe(201)
    const after = lineOf(quoted.json() as PartsRequest, SKU.a)
    const oem = after.rfq!.quotes.find((q) => q.partKind === 'oem')!
    expect(after.rfq!.suggestion).toMatchObject({ quoteId: oem.id, suggestionOnly: true, label: 'اقتراح فقط · Suggestion only' })
    /* Shown, not applied. */
    expect(after.state).toBe('rfq')
    expect(after.chosenQuoteId).toBeNull()

    const notInvited = await send('POST', `/parts/rfqs/${rfqView.id}/quotes`, parts, { supplierId: ulid(), partKind: 'oem', unitCostHalalas: 1, etaDays: 1 })
    expect(notInvited.statusCode).toBe(422)
    const early = await send('POST', `/parts/requests/${request.id}/send`, parts)
    expect(early.statusCode).toBe(422)
  })

  it('records the storekeeper’s pick with who and when', async () => {
    const line = lineOf(request, SKU.a)
    const view = (await send('GET', `/parts/requests/${request.id}`, parts)).json() as PartsRequest
    const oem = lineOf(view, SKU.a).rfq!.quotes.find((q) => q.partKind === 'oem')!
    const picked = await send('POST', `/parts/lines/${line.id}/pick`, parts, { quoteId: oem.id })
    expect(picked.statusCode, picked.body).toBe(200)
    const a = lineOf(picked.json() as PartsRequest, SKU.a)
    expect(a).toMatchObject({ state: 'picked', chosenQuoteId: oem.id, chosenBy: principalId('parts') })
    expect(a.chosenAt).not.toBeNull()
    request = await quoteAndPick(picked.json() as PartsRequest, SKU.b, [{ supplierId: SUPPLIER.s1, partKind: 'oem', unitCostHalalas: 18_000, etaDays: 2 }], 0)
    expect(request.step).toBe('pick')
  })

  it('refuses to send to the customer while the parts markup is unset, in both languages', async () => {
    const res = await send('POST', `/parts/requests/${request.id}/send`, parts)
    expect(res.statusCode).toBe(422)
    const error = (res.json() as { error: { code: string; messages: { en: string; ar: string } } }).error
    expect(error.code).toBe('rule_violated')
    expect(error.messages.en).toMatch(/markup/i)
    expect(error.messages.ar).toMatch(/هامش/)
  })

  it('sends at sale prices: stock at catalogue price, supplier parts at cost × (1 + markup)', async () => {
    await presetOrgDecisions(harness.env, { 'inventory.partsMarkupBps': 2_500 })
    const res = await send('POST', `/parts/requests/${request.id}/send`, parts)
    expect(res.statusCode, res.body).toBe(200)
    request = res.json() as PartsRequest
    expect(request.status).toBe('sent_to_customer')
    expect(lineOf(request, SKU.a).saleUnitHalalas).toBe(28_750)
    expect(lineOf(request, SKU.b).saleUnitHalalas).toBe(22_500)
    expect(request.totals).toEqual({ subtotalHalalas: 160_500, vatHalalas: 24_075, totalHalalas: 184_575 })
    expect(new Date(request.priceValidUntil!).getTime()).toBeGreaterThan(Date.now())
  })

  it('never serialises a supplier cost, a supplier or the markup to the customer', async () => {
    const res = await send('GET', `/parts/requests/${request.id}/offer`, customer)
    expect(res.statusCode, res.body).toBe(200)
    const offer = res.json() as PartsCustomerOffer
    expect(offer.totals).toEqual({ subtotalHalalas: 160_500, vatHalalas: 24_075, totalHalalas: 184_575 })
    expect(offer.expired).toBe(false)
    const keys = keysOf(offer)
    expect(keys.filter((k) => /cost|supplier|markup|quote|margin/i.test(k))).toEqual([])
    for (const cost of ['23000', '18000', '15000', 'Genuine Parts', 'Aftermarket Hub']) expect(res.body).not.toContain(cost)
    expect(offer.lines.find((l) => l.partSku === SKU.a)).toMatchObject({ saleUnitHalalas: 28_750, lineTotalHalalas: 57_500, partKind: 'oem', etaDays: 3 })

    expect((await send('GET', `/parts/requests/${request.id}/offer`, otherCustomer)).statusCode).toBe(404)
  })

  it('records the customer’s approval with the keep-old-parts flag', async () => {
    const res = await send('POST', `/parts/requests/${request.id}/decision`, customer, { decision: 'approve', keepOldParts: true })
    expect(res.statusCode, res.body).toBe(200)
    const out = res.json() as { offer: PartsCustomerOffer; estimateVersionId: string | null }
    expect(out.offer).toMatchObject({ status: 'customer_approved', keepOldParts: true })
    /* The estimate was undecided: the parts join it as a new version. */
    expect(out.estimateVersionId).toBeTruthy()
    const [est] = await platformSql((q) => q`select estimate_id from estimate_versions where id = ${out.estimateVersionId}`)
    const version = (await versionsOf(est!.estimate_id as string)).find((v) => v.id === out.estimateVersionId)!
    expect(version).toMatchObject({ supplementary: false, status: 'draft' })
    expect(version.lines.map((l) => [l.type, l.qty, l.unitHalalas])).toEqual([
      ['labour', 1, 10_000],
      ['part', 1, 13_000],
      ['part', 2, 28_750],
      ['part', 4, 22_500],
    ])
    const linked = (await send('GET', `/parts/requests/${request.id}`, parts)).json() as PartsRequest
    expect(new Set(linked.lines.map((l) => l.estimateLineId))).toEqual(new Set(version.lines.slice(1).map((l) => l.id)))
    const [row] = await platformSql((q) => q`select decision, user_id, channel, total_halalas from parts_customer_approvals where parts_request_id = ${request.id}`)
    expect(row).toMatchObject({ decision: 'approved', user_id: CUSTOMER_USER, channel: 'portal' })
    expect(Number(row!.total_halalas)).toBe(184_575)
    await expect(platformSql((q) => q`update parts_customer_approvals set note = 'x' where parts_request_id = ${request.id}`)).rejects.toThrow(/append-only/)
    expect((await send('POST', `/parts/requests/${request.id}/decision`, customer, { decision: 'approve' })).statusCode).toBe(409)
  })

  it('raises one purchase order per chosen supplier for the non-stock lines only', async () => {
    const res = await send('POST', `/parts/requests/${request.id}/purchase-orders`, parts)
    expect(res.statusCode, res.body).toBe(201)
    const rows = (res.json() as { rows: { id: string; supplierId: string; lineIds: string[] }[] }).rows
    expect(rows).toHaveLength(1)
    expect(rows[0]!.supplierId).toBe(SUPPLIER.s1)
    expect(rows[0]!.lineIds).toHaveLength(2)
    purchaseOrderId = rows[0]!.id
    request = (await send('GET', `/parts/requests/${request.id}`, parts)).json() as PartsRequest
    expect(lineOf(request, SKU.a).state).toBe('ordered')
    expect(lineOf(request, SKU.stock).state).toBe('reserved')
    expect(request.step).toBe('purchase_order')
  })

  it('receives on a GRN with the ok / damaged split, bin location and photos', async () => {
    const receiveKey = `grn-${ulid()}`
    expect((await send('POST', `/procurement/purchase-orders/${purchaseOrderId}/approve`, owner, {})).statusCode).toBe(200)
    const lines = (await send('GET', `/procurement/purchase-orders/${purchaseOrderId}/lines`, parts)).json() as { rows: { _id?: string; id?: string; partSku: string }[] }
    const idOf = (sku: string) => {
      const l = lines.rows.find((r) => r.partSku === sku)!
      return (l._id ?? l.id)!
    }
    const res = await send(
      'POST',
      `/procurement/purchase-orders/${purchaseOrderId}/receive`,
      parts,
      {
        lines: [
          { lineId: idOf(SKU.a), qty: 2, binLocation: 'A-01' },
          { lineId: idOf(SKU.b), qty: 4, damagedQty: 1, binLocation: 'B-02' },
        ],
        photoRefs: ['inspection-photo-1'],
      },
      { 'idempotency-key': receiveKey },
    )
    expect(res.statusCode, res.body).toBe(200)
    grn = (res.json() as { goodsReceipt: GoodsReceipt }).goodsReceipt
    /* A retry with the same Idempotency-Key replays the first answer: one
     * GRN, the same code, and no second stock booking. */
    const stockAfterFirst = [await partRow(SKU.a), await partRow(SKU.b)]
    const replay = await send(
      'POST',
      `/procurement/purchase-orders/${purchaseOrderId}/receive`,
      parts,
      {
        lines: [
          { lineId: idOf(SKU.a), qty: 2, binLocation: 'A-01' },
          { lineId: idOf(SKU.b), qty: 4, damagedQty: 1, binLocation: 'B-02' },
        ],
        photoRefs: ['inspection-photo-1'],
      },
      { 'idempotency-key': receiveKey },
    )
    expect(replay.statusCode, replay.body).toBe(200)
    expect((replay.json() as { goodsReceipt: GoodsReceipt }).goodsReceipt.code).toBe(grn.code)
    expect([await partRow(SKU.a), await partRow(SKU.b)]).toEqual(stockAfterFirst)
    const [grns] = await platformSql((q) => q`select count(*)::int as n from goods_receipts where purchase_order_id = ${purchaseOrderId}`)
    expect(grns!.n).toBe(1)
    expect(grn.code).toMatch(/^GRN-\d{4}-\d{4}$/)
    expect(grn.receivedValueHalalas).toBe(118_000)
    expect(grn.lines.map((l) => l.receivedValueHalalas).sort((x, y) => x - y)).toEqual([46_000, 72_000])
    expect(grn.photoRefs).toEqual(['inspection-photo-1'])
    const b = grn.lines.find((l) => l.damagedQty === 1)!
    expect(b).toMatchObject({ receivedQty: 4, acceptedQty: 3, binLocation: 'B-02' })
    /* Only accepted units reach the shelf, held for the job. */
    expect(await partRow(SKU.b)).toEqual({ onHand: 3, reserved: 3 })
    request = (await send('GET', `/parts/requests/${request.id}`, parts)).json() as PartsRequest
    expect(lineOf(request, SKU.a).state).toBe('received')
    expect(lineOf(request, SKU.b).state).toBe('waiting_replacement')
  })

  it('returns damaged-on-arrival units to the supplier against an expected credit note', async () => {
    const b = grn.lines.find((l) => l.damagedQty === 1)!
    const res = await send('POST', `/parts/goods-receipt-lines/${b.id}/return`, parts, { qty: 1, note: 'Cracked housing' })
    expect(res.statusCode, res.body).toBe(201)
    const ret = res.json() as SupplierReturn
    expect(ret).toMatchObject({ reason: 'damaged_on_arrival', qty: 1, status: 'requested' })
    expect(ret.code).toMatch(/^RTN-\d{4}-\d{4}$/)
    expect(ret.expectedCreditNote).toMatchObject({ amountHalalas: 18_000, subtotalHalalas: 18_000, vatHalalas: 2_700, totalHalalas: 20_700, status: 'expected', supplierId: SUPPLIER.s1 })
    expect((await send('POST', `/parts/goods-receipt-lines/${b.id}/return`, parts, { qty: 1 })).statusCode).toBe(422)
  })

  it('3-way matches PO ↔ GRN ↔ supplier invoice, flags a price mismatch, and never edits the invoice', async () => {
    const pending = (await send('GET', `/parts/purchase-orders/${purchaseOrderId}/match`, parts)).json() as ThreeWayMatch
    expect(pending.status).toBe('awaiting_invoice')
    const billId = ulid()
    await platformSql((q) => q`insert into supplier_bills (id, org_id, branch_id, code, supplier_id, supplier_name, supplier_bill_number, bill_date, due_date, purchase_order_id)
      values (${billId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`BILL-T-${SUFFIX}`}, ${SUPPLIER.s1}, 'Genuine Parts Co.', 'SUP-INV-77', current_date, current_date + 30, ${purchaseOrderId})`)
    const accountant = await harness.token('accountant')
    const a = grn.lines.find((l) => l.damagedQty === 0)!
    const b = grn.lines.find((l) => l.damagedQty === 1)!
    expect((await send('POST', `/parts/supplier-bills/${billId}/lines`, parts, { lines: [] })).statusCode).toBe(403)
    const res = await send('POST', `/parts/supplier-bills/${billId}/lines`, accountant, {
      lines: [
        { purchaseOrderLineId: a.purchaseOrderLineId, qty: 2, unitHalalas: 23_000 },
        { purchaseOrderLineId: b.purchaseOrderLineId, qty: 4, unitHalalas: 18_500 },
      ],
    })
    expect(res.statusCode, res.body).toBe(201)
    const match = res.json() as ThreeWayMatch
    expect(match.status).toBe('mismatch')
    expect(match.lines.find((l) => l.purchaseOrderLineId === a.purchaseOrderLineId)).toMatchObject({ status: 'matched', qtyMismatch: false, priceMismatch: false })
    expect(match.lines.find((l) => l.purchaseOrderLineId === b.purchaseOrderLineId)).toMatchObject({
      status: 'mismatch',
      qtyMismatch: false,
      priceMismatch: true,
      receivedQty: 4,
      acceptedQty: 3,
      damagedQty: 1,
    })
    const again = await send('POST', `/parts/supplier-bills/${billId}/lines`, accountant, {
      lines: [{ purchaseOrderLineId: b.purchaseOrderLineId, qty: 4, unitHalalas: 18_000 }],
    })
    expect(again.statusCode).toBe(409)
    await expect(platformSql((q) => q`update supplier_invoice_lines set unit_halalas = 18000 where supplier_bill_id = ${billId}`)).rejects.toThrow(/never edited/)
    await expect(platformSql((q) => q`delete from supplier_invoice_lines where supplier_bill_id = ${billId}`)).rejects.toThrow(/never edited/)
  })

  it('issues from the reservation, from the receipt, or records the wait for a replacement', async () => {
    const stockLine = lineOf(request, SKU.stock)
    const before = await partRow(SKU.stock)
    const fromReserved = await send('POST', '/parts/issue', parts, { lineId: stockLine.id, source: 'reserved', technicianId })
    expect(fromReserved.statusCode, fromReserved.body).toBe(200)
    expect(lineOf(fromReserved.json() as PartsRequest, SKU.stock)).toMatchObject({ state: 'issued', status: 'issued' })
    expect(await partRow(SKU.stock)).toEqual({ onHand: before.onHand - 1, reserved: before.reserved - 1 })

    const aLine = lineOf(request, SKU.a)
    expect((await send('POST', '/parts/issue', parts, { lineId: aLine.id, source: 'reserved', technicianId })).statusCode).toBe(422)
    /* Received in full: there is no replacement to wait for. */
    const noWait = await send('POST', '/parts/issue', parts, { lineId: aLine.id, source: 'waiting_replacement', technicianId })
    expect(noWait.statusCode, noWait.body).toBe(422)
    expect((noWait.json() as { error: { messages: unknown } }).error.messages).toEqual(PARTS_FLOW_MESSAGES.receivedNoReplacement)
    expect(lineOf((await send('GET', `/parts/requests/${request.id}`, parts)).json() as PartsRequest, SKU.a).state).toBe('received')
    const fromReceipt = await send('POST', '/parts/issue', parts, { lineId: aLine.id, source: 'receipt', technicianId })
    expect(fromReceipt.statusCode, fromReceipt.body).toBe(200)
    expect(lineOf(fromReceipt.json() as PartsRequest, SKU.a).state).toBe('issued')
    expect(await partRow(SKU.a)).toEqual({ onHand: 0, reserved: 0 })

    const bLine = lineOf(request, SKU.b)
    expect((await send('POST', '/parts/issue', parts, { lineId: bLine.id, source: 'receipt', technicianId })).statusCode).toBe(422)
    const waiting = await send('POST', '/parts/issue', parts, { lineId: bLine.id, source: 'waiting_replacement', technicianId })
    expect(waiting.statusCode, waiting.body).toBe(200)
    const b = lineOf(waiting.json() as PartsRequest, SKU.b)
    /* Still approved and not issued: the release gate's parts check keeps
     * counting it as outstanding. */
    expect(b).toMatchObject({ state: 'waiting_replacement', status: 'approved' })
    const [row] = await platformSql((q) => q`select count(*) filter (where status in ('requested','approved'))::int as outstanding from job_part_requests where job_card_id = ${jobId}`)
    expect(row!.outstanding).toBe(1)
  })

  it('returns an unused part to stock or to its supplier', async () => {
    const before = await partRow(SKU.stock)
    const toStock = await send('POST', `/parts/lines/${lineOf(request, SKU.stock).id}/return`, parts, { destination: 'stock', reason: 'Not needed after inspection' })
    expect(toStock.statusCode, toStock.body).toBe(200)
    expect(lineOf((toStock.json() as { request: PartsRequest }).request, SKU.stock).state).toBe('returned_to_stock')
    expect((await partRow(SKU.stock)).onHand).toBe(before.onHand + 1)

    const toSupplier = await send('POST', `/parts/lines/${lineOf(request, SKU.a).id}/return`, parts, { destination: 'supplier', reason: 'Wrong size' })
    expect(toSupplier.statusCode, toSupplier.body).toBe(200)
    const out = toSupplier.json() as { request: PartsRequest; supplierReturn: SupplierReturn }
    expect(out.supplierReturn).toMatchObject({ reason: 'unused', qty: 2, expectedCreditNote: { amountHalalas: 46_000, vatHalalas: 6_900, totalHalalas: 52_900, status: 'expected' } })
    expect(lineOf(out.request, SKU.a).state).toBe('returned_to_supplier')
  })

  it('keeps flow lines out of the GL-05 approve / issue routes', async () => {
    const res = await send('POST', `/part-requests/${lineOf(request, SKU.b).id}/issue`, parts, {})
    expect(res.statusCode).toBe(422)
  })
})

describe('parts flow — the customer’s other answers', () => {
  it('approves some lines and declines the rest, releasing their reservation', async () => {
    const jobId = await newJob()
    const request = await newRequest(jobId, [
      { partSku: SKU.stock, qty: 2, description: 'Oil filter pair' },
      { partSku: SKU.stock, qty: 1, description: 'Spare oil filter' },
    ])
    expect((await send('POST', `/parts/requests/${request.id}/send`, parts)).statusCode).toBe(200)
    const before = await partRow(SKU.stock)
    const keep = request.lines.find((l) => l.qty === 2)!
    const res = await send('POST', `/parts/requests/${request.id}/decision`, customer, { decision: 'approve', lineIds: [keep.id] })
    expect(res.statusCode, res.body).toBe(200)
    const offer = (res.json() as { offer: PartsCustomerOffer }).offer
    expect(offer.lines.find((l) => l.lineId === keep.id)!.state).toBe('reserved')
    expect(offer.lines.find((l) => l.lineId !== keep.id)!.state).toBe('declined')
    expect(offer.totals).toEqual({ subtotalHalalas: 26_000, vatHalalas: 3_900, totalHalalas: 29_900 })
    expect((await partRow(SKU.stock)).reserved).toBe(before.reserved - 1)
  })

  it('rejects all lines only with a reason', async () => {
    const jobId = await newJob()
    const request = await newRequest(jobId, [{ partSku: SKU.stock, qty: 1 }])
    expect((await send('POST', `/parts/requests/${request.id}/send`, parts)).statusCode).toBe(200)
    expect((await send('POST', `/parts/requests/${request.id}/decision`, customer, { decision: 'reject' })).statusCode).toBe(400)
    const res = await send('POST', `/parts/requests/${request.id}/decision`, customer, { decision: 'reject', note: 'Use an aftermarket filter instead' })
    expect(res.statusCode, res.body).toBe(200)
    expect((res.json() as { offer: PartsCustomerOffer }).offer.status).toBe('customer_rejected')
  })

  it('refuses an approval after the price expired, in both languages', async () => {
    const jobId = await newJob()
    const request = await newRequest(jobId, [{ partSku: SKU.stock, qty: 1 }])
    expect((await send('POST', `/parts/requests/${request.id}/send`, parts)).statusCode).toBe(200)
    await platformSql((q) => q`update parts_requests set price_valid_until = now() - interval '1 minute' where id = ${request.id}`)
    expect(((await send('GET', `/parts/requests/${request.id}/offer`, customer)).json() as PartsCustomerOffer).expired).toBe(true)
    const res = await send('POST', `/parts/requests/${request.id}/decision`, customer, { decision: 'approve' })
    expect(res.statusCode).toBe(422)
    const error = (res.json() as { error: { messages: { en: string; ar: string } } }).error
    expect(error.messages.en).toMatch(/valid until the end of the day/)
    expect(error.messages.ar.length).toBeGreaterThan(0)
    /* The desk can send it again at today's price. */
    expect((await send('POST', `/parts/requests/${request.id}/send`, parts)).statusCode).toBe(200)
  })

  it('turns approved parts into a supplementary version when the estimate was already decided', async () => {
    const jobId = await newJob(CUSTOMER_ID, { estimate: false })
    const move = async (to: string) =>
      send('POST', `/jobs/${jobId}/transition`, owner, { to, ...(await recordBefore(harness.app, owner, jobId, to)) })
    expect((await move('inspection')).statusCode).toBe(200)
    expect((await move('estimate')).statusCode).toBe(200)
    const estimate = await send('POST', '/estimates', owner, {
      jobCardId: jobId,
      customerName: 'Parts customer',
      vehicleLabel: 'Toyota Camry 2022',
      lines: [{ description: 'Inspection', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
    })
    expect(estimate.statusCode, estimate.body).toBe(201)
    const estimateId = (estimate.json() as { _id: string })._id
    const v = (await send('POST', `/estimates/${estimateId}/versions`, owner, { lines: [{ type: 'labour', description: 'Brake service', qty: 1, unitHalalas: 20_000 }] })).json() as EstimateVersion
    expect((await send('POST', `/estimate-versions/${v.id}/send`, owner)).statusCode).toBe(200)
    const decided = await send('POST', `/estimate-versions/${v.id}/decisions`, manager, { decisions: v.lines.map((l) => ({ lineId: l.id, decision: 'approved' })) })
    expect(decided.statusCode, decided.body).toBe(200)
    expect((await move('repair')).statusCode).toBe(200)

    const request = await newRequest(jobId, [{ partSku: SKU.stock, qty: 1, description: 'Oil filter (found in repair)' }])
    expect((await send('POST', `/parts/requests/${request.id}/send`, parts)).statusCode).toBe(200)
    const res = await send('POST', `/parts/requests/${request.id}/decision`, manager, { decision: 'approve' })
    expect(res.statusCode, res.body).toBe(200)
    const versionId = (res.json() as { estimateVersionId: string }).estimateVersionId
    expect(versionId).toBeTruthy()
    const versions = (await send('GET', `/estimates/${estimateId}/versions`, owner)).json() as { rows?: EstimateVersion[] } | EstimateVersion[]
    const list = Array.isArray(versions) ? versions : versions.rows!
    const supplement = list.find((x) => x.id === versionId)!
    expect(supplement).toMatchObject({ supplementary: true, status: 'draft' })
    expect(supplement.lines).toHaveLength(1)
    expect(supplement.lines[0]).toMatchObject({ type: 'part', unitHalalas: 13_000 })
  })

  it('refuses an approval that could not reach a bill: no estimate on the card', async () => {
    const jobId = await newJob(CUSTOMER_ID, { estimate: false })
    const request = await newRequest(jobId, [{ partSku: SKU.stock, qty: 1 }])
    expect((await send('POST', `/parts/requests/${request.id}/send`, parts)).statusCode).toBe(200)
    const res = await send('POST', `/parts/requests/${request.id}/decision`, manager, { decision: 'approve' })
    expect(res.statusCode, res.body).toBe(409)
    const error = (res.json() as { error: { messages: { en: string; ar: string } } }).error
    expect(error.messages.en).toMatch(/no estimate/)
    expect(error.messages.ar).toMatch(/تقدير/)
    /* Nothing moved: still waiting for the customer. */
    expect(((await send('GET', `/parts/requests/${request.id}`, parts)).json() as PartsRequest).status).toBe('sent_to_customer')
  })

  it('a portal decline releases the hold through the inventory writer, with its audit row', async () => {
    const jobId = await newJob()
    const request = await newRequest(jobId, [{ partSku: SKU.stock, qty: 2 }])
    expect((await send('POST', `/parts/requests/${request.id}/send`, parts)).statusCode).toBe(200)
    const before = await partRow(SKU.stock)
    const res = await send('POST', `/parts/requests/${request.id}/decision`, customer, { decision: 'reject', note: 'Not now' })
    expect(res.statusCode, res.body).toBe(200)
    expect((await partRow(SKU.stock)).reserved).toBe(before.reserved - 2)
    const audits = await platformSql((q) => q`select action, reason from audit_log
                                               where entity = 'part' and action = 'release' and after->>'ref' = ${request.code}`)
    expect(audits).toHaveLength(1)
    expect(audits[0]).toMatchObject({ action: 'release', reason: 'Declined by the customer' })
  })

  it('on an insurance card, purchase and issue wait for the payer’s decision on the estimate line', async () => {
    const jobId = await newJob()
    const [partner] = await platformSql((q) => q`select id from partners where org_id = ${SEED.orgId} and customer_id = ${CUSTOMER_ID}`)
    await platformSql((q) => q`update job_cards set payer_type = 'insurance', payer_partner_id = ${partner!.id} where id = ${jobId}`)
    let request = await newRequest(jobId, [
      { partSku: SKU.stock, qty: 1 },
      { partSku: SKU.a, qty: 1 },
    ])
    request = await quoteAndPick(request, SKU.a, [{ supplierId: SUPPLIER.s1, partKind: 'oem', unitCostHalalas: 10_000, etaDays: 2 }], 0)
    expect((await send('POST', `/parts/requests/${request.id}/send`, parts)).statusCode).toBe(200)
    const decided = await send('POST', `/parts/requests/${request.id}/decision`, manager, { decision: 'approve' })
    expect(decided.statusCode, decided.body).toBe(200)
    const versionId = (decided.json() as { estimateVersionId: string }).estimateVersionId

    /* The customer said yes; the insurer has not. */
    const po = await send('POST', `/parts/requests/${request.id}/purchase-orders`, parts)
    expect(po.statusCode, po.body).toBe(409)
    expect((po.json() as { error: { messages: { ar: string } } }).error.messages.ar).toMatch(/الدافع/)
    const stockLine = lineOf(request, SKU.stock)
    expect((await send('POST', '/parts/issue', parts, { lineId: stockLine.id, source: 'reserved', technicianId })).statusCode).toBe(409)

    /* The version goes to the insurer (C6). Staff cannot decide it; the
     * insurer's own assessor does, through the insurer portal. */
    expect((await send('POST', `/estimate-versions/${versionId}/send`, owner)).statusCode).toBe(200)
    expect((await send('POST', `/estimate-versions/${versionId}/decisions`, manager, { decisions: [] })).statusCode).not.toBe(200)
    const assessorId = ulid()
    await platformSql((q) => q`insert into users (id, org_id, branch_id, email, name, role, payer_partner_id)
                               values (${assessorId}, ${SEED.orgId}, null, ${`${assessorId.toLowerCase()}@fixture.test`}, 'Assessor', 'insurer_assessor', ${partner!.id})`)
    const accountant = await harness.token('accountant')
    const claimBody = {
      insurerPartnerId: partner!.id,
      policyNumber: 'POL-PARTS-1',
      najmNumber: 'NJM-PARTS-1',
      liabilityPct: 100,
      coverageType: 'comprehensive',
      accidentDate: '2026-11-01',
      deductibleHalalas: 0,
    }
    const upsert = await send('PUT', `/jobs/${jobId}/insurance-claim`, accountant, claimBody)
    expect(upsert.statusCode, upsert.body).toBe(200)
    const submitted = await send('POST', `/jobs/${jobId}/insurance-claim/submit`, accountant, {})
    expect(submitted.statusCode, submitted.body).toBe(200)
    const claimId = (submitted.json() as { claim: { claimId: string } }).claim.claimId
    const assessor = await harness.token('insurer_assessor', { sub: assessorId, branchId: null })
    const version = (await versionsOf((await platformSql((q) => q`select estimate_id from estimate_versions where id = ${versionId}`))[0]!.estimate_id as string)).find((v) => v.id === versionId)!
    const insurerSays = await send('POST', `/portal/insurer/claims/${claimId}/decision`, assessor, {
      action: 'approve',
      decisions: version.lines.filter((l) => !l.rework).map((l) => ({ lineId: l.id, decision: 'approved' })),
    })
    expect(insurerSays.statusCode, insurerSays.body).toBe(200)
    expect((await send('POST', `/parts/requests/${request.id}/purchase-orders`, parts)).statusCode).toBe(201)
    expect((await send('POST', '/parts/issue', parts, { lineId: stockLine.id, source: 'reserved', technicianId })).statusCode).toBe(200)
  })

  it('rework parts are never billed: lines at 0 as rework, no supplement, no payer wait', async () => {
    const jobId = await newJob()
    const [partner] = await platformSql((q) => q`select id from partners where org_id = ${SEED.orgId} and customer_id = ${CUSTOMER_ID}`)
    await platformSql((q) => q`update job_cards set payer_type = 'insurance', payer_partner_id = ${partner!.id} where id = ${jobId}`)
    const request = await newRequest(jobId, [{ partSku: SKU.stock, qty: 1, description: 'Oil filter (rework)' }], true)
    expect(request.rework).toBe(true)
    const sent = await send('POST', `/parts/requests/${request.id}/send`, parts)
    expect(sent.statusCode, sent.body).toBe(200)
    expect((sent.json() as PartsRequest).totals).toEqual({ subtotalHalalas: 0, vatHalalas: 0, totalHalalas: 0 })
    const decided = await send('POST', `/parts/requests/${request.id}/decision`, manager, { decision: 'approve' })
    expect(decided.statusCode, decided.body).toBe(200)
    const versionId = (decided.json() as { estimateVersionId: string }).estimateVersionId
    const [est] = await platformSql((q) => q`select estimate_id from estimate_versions where id = ${versionId}`)
    const versions = await versionsOf(est!.estimate_id as string)
    expect(versions.some((v) => v.supplementary)).toBe(false)
    const line = versions.find((v) => v.id === versionId)!.lines.find((l) => l.rework)!
    expect(line).toMatchObject({ type: 'part', unitHalalas: 0, totalHalalas: 0, rework: true })
    const issued = await send('POST', '/parts/issue', parts, { lineId: request.lines[0]!.id, source: 'reserved', technicianId })
    expect(issued.statusCode, issued.body).toBe(200)
  })
})

describe('parts flow — review round 2', () => {
  it('P1: a refusal names the status by its label in each language, not its code', async () => {
    const jobId = await newJob()
    const request = await newRequest(jobId, [{ partSku: SKU.stock, qty: 1 }])
    expect((await send('POST', `/parts/requests/${request.id}/send`, parts)).statusCode).toBe(200)
    expect((await send('POST', `/parts/requests/${request.id}/decision`, manager, { decision: 'approve' })).statusCode).toBe(200)
    const res = await send('POST', `/parts/requests/${request.id}/send`, parts)
    expect(res.statusCode).toBe(422)
    const { messages } = (res.json() as { error: { messages: { en: string; ar: string } } }).error
    expect(messages.en).toContain('approved by the customer')
    expect(messages.ar).toContain('وافق عليه العميل')
    expect(messages.ar).not.toContain('customer_approved')
  })

  it('P2: carried rework lines stay rework at 0; a sent base the payer has begun deciding is refused', async () => {
    const jobId = await newJob()
    const [est] = await platformSql((q) => q`select id from estimates where job_card_id = ${jobId}`)
    const estimateId = est!.id as string
    const v = (await send('POST', `/estimates/${estimateId}/versions`, owner, {
      lines: [
        { type: 'labour', description: 'Brake service', qty: 1, unitHalalas: 20_000 },
        { type: 'labour', description: 'Redo alignment', qty: 1, unitHalalas: 0 },
      ],
    })).json() as EstimateVersion
    await platformSql((q) => q`update estimate_lines set is_rework = true where id = ${v.lines[1]!.id}`)
    const request = await newRequest(jobId, [{ partSku: SKU.stock, qty: 1 }])
    expect((await send('POST', `/parts/requests/${request.id}/send`, parts)).statusCode).toBe(200)
    const res = await send('POST', `/parts/requests/${request.id}/decision`, manager, { decision: 'approve' })
    expect(res.statusCode, res.body).toBe(200)
    const versionId = (res.json() as { estimateVersionId: string }).estimateVersionId
    const created = (await versionsOf(estimateId)).find((x) => x.id === versionId)!
    expect(created.lines.map((l) => [l.description, l.rework, l.unitHalalas])).toEqual([
      ['Brake service', false, 20_000],
      ['Redo alignment', true, 0],
      [`Part ${SKU.stock}`, false, 13_000],
    ])

    /* The payer is part-way through deciding: the parts wait. */
    expect((await send('POST', `/estimate-versions/${versionId}/send`, owner)).statusCode).toBe(200)
    const partial = await send('POST', `/estimate-versions/${versionId}/decisions`, manager, { decisions: [{ lineId: created.lines[0]!.id, decision: 'approved' }] })
    expect(partial.statusCode, partial.body).toBe(200)
    const second = await newRequest(jobId, [{ partSku: SKU.stock, qty: 1 }])
    expect((await send('POST', `/parts/requests/${second.id}/send`, parts)).statusCode).toBe(200)
    const refused = await send('POST', `/parts/requests/${second.id}/decision`, manager, { decision: 'approve' })
    expect(refused.statusCode, refused.body).toBe(409)
    expect((refused.json() as { error: { messages: { ar: string } } }).error.messages.ar).toMatch(/الدافع/)
  })
})

describe('parts flow — the workshop phone on the offer', () => {
  it('is the job branch’s stored phone, else the organization’s contact phone, else null', async () => {
    const jobId = await newJob()
    const request = await newRequest(jobId, [{ partSku: SKU.stock, qty: 1 }])
    expect((await send('POST', `/parts/requests/${request.id}/send`, parts)).statusCode).toBe(200)
    const offerPhone = async () => ((await send('GET', `/parts/requests/${request.id}/offer`, customer)).json() as PartsCustomerOffer).workshopPhone
    const [saved] = await platformSql((q) => q`select b.phone, (select contact_phone from org_settings s where s.org_id = b.org_id and s.branch_id is null and s.deleted_at is null limit 1) as org_phone
                                               from branches b join job_cards j on j.branch_id = b.id where j.id = ${jobId}`)
    const [job] = await platformSql((q) => q`select branch_id, org_id from job_cards where id = ${jobId}`)
    try {
      await platformSql((q) => q`update branches set phone = '+966112345678' where id = ${job!.branch_id}`)
      expect(await offerPhone()).toBe('+966112345678')
      await platformSql((q) => q`update branches set phone = null where id = ${job!.branch_id}`)
      await platformSql(async (q) => {
        const [row] = await q`select id from org_settings where org_id = ${job!.org_id} and branch_id is null and deleted_at is null`
        if (row) await q`update org_settings set contact_phone = '+966118765432' where id = ${row.id}`
        else await q`insert into org_settings (id, org_id, contact_phone) values (${ulid()}, ${job!.org_id}, '+966118765432')`
      })
      expect(await offerPhone()).toBe('+966118765432')
      await platformSql((q) => q`update org_settings set contact_phone = null where org_id = ${job!.org_id} and branch_id is null and deleted_at is null`)
      expect(await offerPhone()).toBeNull()
    } finally {
      await platformSql(async (q) => {
        await q`update branches set phone = ${saved!.phone ?? null} where id = ${job!.branch_id}`
        await q`update org_settings set contact_phone = ${saved!.org_phone ?? null} where org_id = ${job!.org_id} and branch_id is null and deleted_at is null`
      })
    }
  })
})

describe('parts flow — who may do what, and whose rows', () => {
  it('refuses roles without the grant and staff deciding their own request', async () => {
    const technician = await harness.token('technician')
    const advisor = await harness.token('advisor')
    const jobId = await newJob()
    expect((await send('POST', '/parts/requests', technician, { jobCardId: jobId, reason: 'x', lines: [{ partSku: SKU.stock, description: 'x', qty: 1 }] })).statusCode).toBe(403)
    const request = await newRequest(jobId, [{ partSku: SKU.stock, qty: 1 }])
    expect((await send('GET', `/parts/requests/${request.id}`, technician)).statusCode).toBe(403)
    expect((await send('GET', `/parts/requests/${request.id}`, advisor)).statusCode).toBe(403)
    expect((await send('POST', `/parts/requests/${request.id}/send`, advisor)).statusCode).toBe(403)
    expect((await send('POST', `/parts/requests/${request.id}/purchase-orders`, advisor)).statusCode).toBe(403)
    expect((await send('POST', '/parts/issue', advisor, { lineId: request.lines[0]!.id, source: 'reserved', technicianId })).statusCode).toBe(403)
    /* Not sent yet: the customer cannot see it. */
    expect((await send('GET', `/parts/requests/${request.id}/offer`, customer)).statusCode).toBe(404)
    expect((await send('POST', `/parts/requests/${request.id}/send`, parts)).statusCode).toBe(200)
    /* `parts` holds no approve authority on estimates. */
    expect((await send('POST', `/parts/requests/${request.id}/decision`, parts, { decision: 'approve' })).statusCode).toBe(403)
    expect((await send('POST', `/parts/requests/${request.id}/decision`, otherCustomer, { decision: 'approve' })).statusCode).toBe(404)
    /* Whoever raised the request does not approve it for the customer. */
    const ownerRaised = await send('POST', '/parts/requests', owner, { jobCardId: jobId, reason: 'x', lines: [{ partSku: SKU.stock, description: 'x', qty: 1 }] })
    const ownerRequest = ownerRaised.json() as PartsRequest
    expect((await send('POST', `/parts/requests/${ownerRequest.id}/send`, owner)).statusCode).toBe(200)
    expect((await send('POST', `/parts/requests/${ownerRequest.id}/decision`, owner, { decision: 'approve' })).statusCode).toBe(403)
  })

  it('isolates tenants and keeps row security on every new table', async () => {
    const jobId = await newJob()
    const request = await newRequest(jobId, [{ partSku: SKU.stock, qty: 1 }])
    const outsider = await harness.token('parts', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await send('GET', `/parts/requests/${request.id}`, outsider)).statusCode).toBe(404)
    expect((await send('POST', `/parts/requests/${request.id}/send`, outsider)).statusCode).toBe(404)
    expect((await send('POST', '/parts/issue', outsider, { lineId: request.lines[0]!.id, source: 'reserved', technicianId })).statusCode).toBe(404)
    expect((await send('POST', '/parts/requests', outsider, { jobCardId: jobId, reason: 'x', lines: [{ partSku: SKU.stock, description: 'x', qty: 1 }] })).statusCode).toBe(404)

    const tables = ['parts_requests', 'parts_line_prices', 'rfqs', 'rfq_suppliers', 'supplier_quotes', 'parts_customer_approvals', 'goods_receipts', 'goods_receipt_lines', 'supplier_invoice_lines', 'supplier_returns', 'supplier_credit_notes_expected']
    const rows = await admin`select relname, relrowsecurity, relforcerowsecurity from pg_class where relname in ${admin(tables)}`
    expect(rows).toHaveLength(tables.length)
    for (const row of rows) expect([row.relname, row.relrowsecurity, row.relforcerowsecurity]).toEqual([row.relname, true, true])
    const policies = await admin`select tablename, array_agg(policyname order by policyname) as names from pg_policies where tablename in ${admin(tables)} group by tablename`
    for (const p of policies) expect(p.names).toEqual(['p_tenant', 'r_branch', 'r_external', 'r_self'])

  })
})
