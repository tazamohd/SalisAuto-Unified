/** Parts flow gap tests (T2). Fills what parts-flow.test.ts does not reach: a fleet card's parts wait for
 *  the payer's decision (that file covers insurance), damaged-on-arrival units priced with a half-halala
 *  VAT split, the 3-way match against received (ok + damaged) quantity, a return of more than was damaged,
 *  and a rework request that never raises a supplement or a purchase order. Money here is fixture data only. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { ulid } from 'ulid'
import { PARTS_FLOW_MESSAGES } from '@salis/contract'
import type { EstimateVersion, GoodsReceipt, PartsCustomerOffer, PartsRequest, SupplierReturn, ThreeWayMatch } from '@salis/contract'
import { insertUser, presetOrgDecisions, principalId, startHarness, SEED, type Harness } from './harness'
import { recordBefore } from './stage-records'
import { eq } from 'drizzle-orm'
import { jobCards } from '../src/db/schema'
import { withTenant, type Principal } from '../src/db/tenant'
import { billableDraftLines } from '../src/services/jobcore/billable'
import { retailPayerStrategy } from '../src/services/jobcore/retail'

let harness: Harness
let admin: ReturnType<typeof postgres>
let owner: string
let manager: string
let parts: string
let customer: string
let technicianId: string

const API = '/api/v1'
const SUFFIX = ulid().slice(-6)
const SKU = { stock: `STK-${SUFFIX}`, a: `SUPA-${SUFFIX}`, b: `SUPB-${SUFFIX}` }
const SUPPLIER = { s1: ulid(), s2: ulid() }
const CUSTOMER_ID = ulid()
const CUSTOMER_USER = ulid()
const OTHER_CUSTOMER_ID = ulid()
const OTHER_CUSTOMER_USER = ulid()

function send(method: 'GET' | 'POST' | 'PATCH', url: string, token: string, body?: unknown, headers: Record<string, string> = {}) {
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
}, 180_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await harness?.close()
})


async function approveAndOrder(jobId: string, qty: number, unitCostHalalas: number): Promise<{ request: PartsRequest; purchaseOrderId: string }> {
  await presetOrgDecisions(harness.env, { 'inventory.partsMarkupBps': 2_500 })
  let request = await newRequest(jobId, [{ partSku: SKU.a, qty }])
  request = await quoteAndPick(request, SKU.a, [{ supplierId: SUPPLIER.s1, partKind: 'oem', unitCostHalalas, etaDays: 2 }], 0)
  expect((await send('POST', `/parts/requests/${request.id}/send`, parts)).statusCode).toBe(200)
  expect((await send('POST', `/parts/requests/${request.id}/decision`, manager, { decision: 'approve' })).statusCode).toBe(200)
  const po = await send('POST', `/parts/requests/${request.id}/purchase-orders`, parts)
  expect(po.statusCode, po.body).toBe(201)
  const purchaseOrderId = (po.json() as { rows: { id: string }[] }).rows[0]!.id
  expect((await send('POST', `/procurement/purchase-orders/${purchaseOrderId}/approve`, owner, {})).statusCode).toBe(200)
  return { request, purchaseOrderId }
}

async function receive(purchaseOrderId: string, qty: number, damagedQty: number): Promise<GoodsReceipt> {
  const lines = (await send('GET', `/procurement/purchase-orders/${purchaseOrderId}/lines`, parts)).json() as { rows: { _id?: string; id?: string }[] }
  const lineId = (lines.rows[0]!._id ?? lines.rows[0]!.id)!
  const res = await send(
    'POST',
    `/procurement/purchase-orders/${purchaseOrderId}/receive`,
    parts,
    { lines: [{ lineId, qty, damagedQty, binLocation: 'C-03' }], photoRefs: ['doa-photo'] },
    { 'idempotency-key': `grn-${ulid()}` },
  )
  expect(res.statusCode, res.body).toBe(200)
  return (res.json() as { goodsReceipt: GoodsReceipt }).goodsReceipt
}

async function billFor(purchaseOrderId: string, supplierId: string): Promise<string> {
  const billId = ulid()
  await platformSql((q) => q`insert into supplier_bills (id, org_id, branch_id, code, supplier_id, supplier_name, supplier_bill_number, bill_date, due_date, purchase_order_id)
    values (${billId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`BILL-G-${ulid().slice(-8)}`}, ${supplierId}, 'Genuine Parts Co.', ${`SUP-${ulid().slice(-6)}`}, current_date, current_date + 30, ${purchaseOrderId})`)
  return billId
}

describe('fleet cards: purchase and issue wait for the payer', () => {
  it('a fleet card cannot raise a purchase order or issue a part until the fleet has decided the estimate line', async () => {
    const jobId = await newJob()
    const [partner] = await platformSql((q) => q`select id from partners where org_id = ${SEED.orgId} and customer_id = ${CUSTOMER_ID}`)
    await platformSql((q) => q`update job_cards set payer_type = 'fleet', payer_partner_id = ${partner!.id} where id = ${jobId}`)
    await presetOrgDecisions(harness.env, { 'inventory.partsMarkupBps': 2_500 })
    let request = await newRequest(jobId, [
      { partSku: SKU.stock, qty: 1 },
      { partSku: SKU.b, qty: 1 },
    ])
    request = await quoteAndPick(request, SKU.b, [{ supplierId: SUPPLIER.s2, partKind: 'aftermarket', unitCostHalalas: 9_000, etaDays: 2 }], 0)
    expect((await send('POST', `/parts/requests/${request.id}/send`, parts)).statusCode).toBe(200)
    const decided = await send('POST', `/parts/requests/${request.id}/decision`, manager, { decision: 'approve' })
    expect(decided.statusCode, decided.body).toBe(200)
    const versionId = (decided.json() as { estimateVersionId: string }).estimateVersionId
    const stockLine = lineOf(request, SKU.stock)

    const po = await send('POST', `/parts/requests/${request.id}/purchase-orders`, parts)
    expect(po.statusCode, po.body).toBe(409)
    const msg = (po.json() as { error: { messages: { en: string; ar: string } } }).error.messages
    expect(msg.en.length).toBeGreaterThan(0)
    expect(msg.ar).toMatch(/[؀-ۿ]/)
    expect((await send('POST', '/parts/issue', parts, { lineId: stockLine.id, source: 'reserved', technicianId })).statusCode).toBe(409)
    expect(lineOf((await send('GET', `/parts/requests/${request.id}`, parts)).json() as PartsRequest, SKU.stock).state).toBe('reserved')

    // a sent-but-undecided version does not unblock it either; a rejected line does not
    expect((await send('POST', `/estimate-versions/${versionId}/send`, owner)).statusCode).toBe(200)
    expect((await send('POST', `/parts/requests/${request.id}/purchase-orders`, parts)).statusCode).toBe(409)
    await platformSql((q) => q`update estimate_lines set payer_decision = 'rejected', decision_reason = 'fleet declined' where version_id = ${versionId}`)
    expect((await send('POST', `/parts/requests/${request.id}/purchase-orders`, parts)).statusCode).toBe(409)
    await platformSql((q) => q`update estimate_lines set payer_decision = 'approved', decision_reason = null where version_id = ${versionId}`)
    expect((await send('POST', `/parts/requests/${request.id}/purchase-orders`, parts)).statusCode).toBe(201)
    expect((await send('POST', '/parts/issue', parts, { lineId: stockLine.id, source: 'reserved', technicianId })).statusCode).toBe(200)
  })
})

describe('damaged on arrival: expected credit note and the 3-way match', () => {
  it('2 of 3 units damaged: the expected credit note is 2 x 123.45, VAT 15% rounded once, and no more than the damaged units can be returned', async () => {
    const jobId = await newJob()
    const { purchaseOrderId } = await approveAndOrder(jobId, 3, 12_345)
    const grn = await receive(purchaseOrderId, 3, 2)
    const line = grn.lines[0]!
    expect(line).toMatchObject({ receivedQty: 3, damagedQty: 2, acceptedQty: 1 })

    const tooMany = await send('POST', `/parts/goods-receipt-lines/${line.id}/return`, parts, { qty: 3 })
    expect(tooMany.statusCode, tooMany.body).toBe(422)
    const zero = await send('POST', `/parts/goods-receipt-lines/${line.id}/return`, parts, { qty: 0 })
    expect(zero.statusCode).toBe(400)
    const res = await send('POST', `/parts/goods-receipt-lines/${line.id}/return`, parts, { qty: 2, note: 'Both housings cracked' })
    expect(res.statusCode, res.body).toBe(201)
    const ret = res.json() as SupplierReturn
    // 2 x 12,345 = 24,690; 15% = 3,703.5 -> 3,704 half-up once; total 28,394
    expect(ret.expectedCreditNote).toMatchObject({ subtotalHalalas: 24_690, vatHalalas: 3_704, totalHalalas: 28_394, status: 'expected', supplierId: SUPPLIER.s1 })
    expect(ret.expectedCreditNote!.subtotalHalalas + ret.expectedCreditNote!.vatHalalas).toBe(ret.expectedCreditNote!.totalHalalas)
    // nothing left to return
    expect((await send('POST', `/parts/goods-receipt-lines/${line.id}/return`, parts, { qty: 1 })).statusCode).toBe(422)
    // permission and tenant
    expect((await send('POST', `/parts/goods-receipt-lines/${line.id}/return`, await harness.token('hr'), { qty: 1 })).statusCode).toBe(403)
    const other = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, sub: '01JBBBBBBBBBBBBBBBBBBOWNER' })
    expect((await send('POST', `/parts/goods-receipt-lines/${line.id}/return`, other, { qty: 1 })).statusCode).toBe(404)
  })

  it('3-way match: an invoice for what arrived (ok + damaged) matches and leaves the damage to the credit note; an invoice for the accepted units only is a quantity mismatch', async () => {
    const jobA = await approveAndOrder(await newJob(), 3, 12_345)
    const grnA = await receive(jobA.purchaseOrderId, 3, 2)
    const billA = await billFor(jobA.purchaseOrderId, SUPPLIER.s1)
    const accountant = await harness.token('accountant')
    const okRes = await send('POST', `/parts/supplier-bills/${billA}/lines`, accountant, {
      lines: [{ purchaseOrderLineId: grnA.lines[0]!.purchaseOrderLineId, qty: 3, unitHalalas: 12_345 }],
    })
    expect(okRes.statusCode, okRes.body).toBe(201)
    const matched = okRes.json() as ThreeWayMatch
    expect(matched.status).toBe('matched')
    expect(matched.lines[0]).toMatchObject({ status: 'matched', qtyMismatch: false, priceMismatch: false, receivedQty: 3, acceptedQty: 1, damagedQty: 2 })

    const jobB = await approveAndOrder(await newJob(), 3, 12_345)
    const grnB = await receive(jobB.purchaseOrderId, 3, 2)
    const billB = await billFor(jobB.purchaseOrderId, SUPPLIER.s1)
    const badRes = await send('POST', `/parts/supplier-bills/${billB}/lines`, accountant, {
      lines: [{ purchaseOrderLineId: grnB.lines[0]!.purchaseOrderLineId, qty: 1, unitHalalas: 12_345 }],
    })
    expect(badRes.statusCode, badRes.body).toBe(201)
    const mismatch = badRes.json() as ThreeWayMatch
    expect(mismatch.status).toBe('mismatch')
    expect(mismatch.lines[0]).toMatchObject({ status: 'mismatch', qtyMismatch: true, priceMismatch: false })
    // the invoice is never edited: a corrected one is a new record
    expect((await send('POST', `/parts/supplier-bills/${billB}/lines`, accountant, { lines: [{ purchaseOrderLineId: grnB.lines[0]!.purchaseOrderLineId, qty: 3, unitHalalas: 12_345 }] })).statusCode).toBe(409)
    await expect(platformSql((q) => q`update supplier_invoice_lines set qty = 3 where supplier_bill_id = ${billB}`)).rejects.toThrow(/never edited/)
    expect(((await send('GET', `/parts/purchase-orders/${jobB.purchaseOrderId}/match`, parts)).json() as ThreeWayMatch).status).toBe('mismatch')
    // an invoice for more than arrived is a mismatch too
    const jobC = await approveAndOrder(await newJob(), 2, 10_000)
    const grnC = await receive(jobC.purchaseOrderId, 2, 0)
    const billC = await billFor(jobC.purchaseOrderId, SUPPLIER.s1)
    const over = (await send('POST', `/parts/supplier-bills/${billC}/lines`, accountant, { lines: [{ purchaseOrderLineId: grnC.lines[0]!.purchaseOrderLineId, qty: 3, unitHalalas: 10_000 }] })).json() as ThreeWayMatch
    expect(over.lines[0]).toMatchObject({ qtyMismatch: true, status: 'mismatch' })
  })
})

describe('the 3-way match over several supplier bills', () => {
  it('a voided or deleted bill is not matched, and takes no invoice lines', async () => {
    const { purchaseOrderId } = await approveAndOrder(await newJob(), 2, 10_000)
    const lineId = (await receive(purchaseOrderId, 2, 0)).lines[0]!.purchaseOrderLineId
    const accountant = await harness.token('accountant')
    const record = async (billId: string, qty: number, unitHalalas: number) =>
      send('POST', `/parts/supplier-bills/${billId}/lines`, accountant, { lines: [{ purchaseOrderLineId: lineId, qty, unitHalalas }] })
    const match = async () => (await send('GET', `/parts/purchase-orders/${purchaseOrderId}/match`, parts)).json() as ThreeWayMatch

    const wrong = await billFor(purchaseOrderId, SUPPLIER.s1)
    expect(((await record(wrong, 2, 12_000)).json() as ThreeWayMatch).status).toBe('mismatch')
    await platformSql((q) => q`update supplier_bills set status = 'void', void_reason = 'Entered twice' where id = ${wrong}`)
    expect((await match()).lines[0]).toMatchObject({ status: 'awaiting_invoice', invoicedQty: null, invoicedUnitHalalas: null })

    const right = await billFor(purchaseOrderId, SUPPLIER.s1)
    expect(((await record(right, 2, 10_000)).json() as ThreeWayMatch).lines[0]).toMatchObject({ status: 'matched', invoicedQty: 2, invoicedUnitHalalas: 10_000 })
    await platformSql((q) => q`update supplier_bills set deleted_at = now() where id = ${right}`)
    expect((await match()).status).toBe('awaiting_invoice')

    const voided = await billFor(purchaseOrderId, SUPPLIER.s1)
    await platformSql((q) => q`update supplier_bills set status = 'void', void_reason = 'Entered twice' where id = ${voided}`)
    const refused = await record(voided, 2, 10_000)
    expect(refused.statusCode, refused.body).toBe(409)
    expect((refused.json() as { error: { messages: unknown } }).error.messages).toEqual(PARTS_FLOW_MESSAGES.billVoid)
    const [n] = await platformSql((q) => q`select count(*)::int as n from supplier_invoice_lines where supplier_bill_id = ${voided}`)
    expect(n!.n).toBe(0)
  })

  it.each([
    ['below', 9_000],
    ['above', 11_000],
  ])('two invoices for one line, one of them %s the ordered price, is a price mismatch', async (_side, other) => {
    const { purchaseOrderId } = await approveAndOrder(await newJob(), 2, 10_000)
    const lineId = (await receive(purchaseOrderId, 2, 0)).lines[0]!.purchaseOrderLineId
    const accountant = await harness.token('accountant')
    let last: ThreeWayMatch | undefined
    for (const unitHalalas of [10_000, other]) {
      const res = await send('POST', `/parts/supplier-bills/${await billFor(purchaseOrderId, SUPPLIER.s1)}/lines`, accountant, {
        lines: [{ purchaseOrderLineId: lineId, qty: 1, unitHalalas }],
      })
      expect(res.statusCode, res.body).toBe(201)
      last = res.json() as ThreeWayMatch
    }
    expect(last!.lines[0]).toMatchObject({ status: 'mismatch', qtyMismatch: false, priceMismatch: true, invoicedQty: 2, invoicedUnitHalalas: other })
  })
})

describe('a returned part is not billed', () => {
  const estimateOf = async (jobId: string) => {
    const [row] = await platformSql((q) => q`
      select id, status, subtotal_halalas::int as subtotal, tax_halalas::int as tax, total_halalas::int as total
        from estimates where job_card_id = ${jobId} and deleted_at is null`)
    return row as unknown as { id: string; status: string; subtotal: number; tax: number; total: number }
  }
  const drafts = async (jobId: string) =>
    withTenant(harness.handle.db, { userId: principalId('owner'), orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'owner', scope: 'org' } as Principal, async (tx) => {
      const [job] = await tx.select().from(jobCards).where(eq(jobCards.id, jobId))
      const [invoice] = await retailPayerStrategy.invoicesOnRelease({ tx, principal: null as never, job: job!, meta: {} })
      return { b2c: invoice, shared: await billableDraftLines(tx, jobId) }
    })
  const requestStock = async (jobId: string, description: string): Promise<{ request: PartsRequest; versionId: string }> => {
    const request = await newRequest(jobId, [{ partSku: SKU.stock, qty: 1, description }])
    expect((await send('POST', `/parts/requests/${request.id}/send`, parts)).statusCode).toBe(200)
    const res = await send('POST', `/parts/requests/${request.id}/decision`, manager, { decision: 'approve' })
    expect(res.statusCode, res.body).toBe(200)
    return { request, versionId: (res.json() as { estimateVersionId: string }).estimateVersionId }
  }
  const issue = async (lineId: string, source: 'reserved' | 'receipt') => {
    const res = await send('POST', '/parts/issue', parts, { lineId, source, technicianId })
    expect(res.statusCode, res.body).toBe(200)
  }
  const giveBack = async (lineId: string, destination: 'stock' | 'supplier') => {
    const res = await send('POST', `/parts/lines/${lineId}/return`, parts, { destination, reason: 'Not needed' })
    expect(res.statusCode, res.body).toBe(200)
  }
  const approveVersion = async (versionId: string, estimateId: string) => {
    expect((await send('POST', `/estimate-versions/${versionId}/send`, owner)).statusCode).toBe(200)
    const version = (await versionsOf(estimateId)).find((v) => v.id === versionId)!
    const res = await send('POST', `/estimate-versions/${versionId}/decisions`, manager, {
      decisions: version.lines.map((l) => ({ lineId: l.id, decision: 'approved' })),
    })
    expect(res.statusCode, res.body).toBe(200)
  }

  it('a part returned to stock or to its supplier leaves the drafts, the estimate total and the invoice; the payer’s decision stays', async () => {
    const jobId = await newJob()
    /* Two requests on an undecided estimate: the first one's line is carried
     * onto the version the second one creates, and still follows its part. */
    const first = await requestStock(jobId, 'Oil filter')
    await presetOrgDecisions(harness.env, { 'inventory.partsMarkupBps': 2_500 })
    let bought = await newRequest(jobId, [{ partSku: SKU.a, qty: 1 }])
    bought = await quoteAndPick(bought, SKU.a, [{ supplierId: SUPPLIER.s1, partKind: 'oem', unitCostHalalas: 20_000, etaDays: 2 }], 0)
    expect((await send('POST', `/parts/requests/${bought.id}/send`, parts)).statusCode).toBe(200)
    const approved = await send('POST', `/parts/requests/${bought.id}/decision`, manager, { decision: 'approve' })
    expect(approved.statusCode, approved.body).toBe(200)
    const { id: estimateId } = await estimateOf(jobId)
    const versionId = (approved.json() as { estimateVersionId: string }).estimateVersionId
    await approveVersion(versionId, estimateId)
    expect((await send('PATCH', `/estimates/${estimateId}`, owner, { status: 'sent' })).statusCode).toBe(200)
    expect((await send('POST', `/estimates/${estimateId}/approve`, manager, {})).statusCode).toBe(200)

    const po = await send('POST', `/parts/requests/${bought.id}/purchase-orders`, parts)
    expect(po.statusCode, po.body).toBe(201)
    const purchaseOrderId = (po.json() as { rows: { id: string }[] }).rows[0]!.id
    expect((await send('POST', `/procurement/purchase-orders/${purchaseOrderId}/approve`, owner, {})).statusCode).toBe(200)
    await receive(purchaseOrderId, 1, 0)
    await issue(first.request.lines[0]!.id, 'reserved')
    await issue(lineOf(bought, SKU.a).id, 'receipt')
    // 100.00 inspection + 130.00 filter + 250.00 disc
    expect(await estimateOf(jobId)).toMatchObject({ subtotal: 48_000, tax: 7_200, total: 55_200 })
    expect((await drafts(jobId)).shared.map((l) => l.unitHalalas)).toEqual([10_000, 13_000, 25_000])

    await giveBack(first.request.lines[0]!.id, 'stock')
    expect(await estimateOf(jobId)).toMatchObject({ subtotal: 35_000, tax: 5_250, total: 40_250 })
    expect((await drafts(jobId)).shared.map((l) => l.unitHalalas)).toEqual([10_000, 25_000])

    await giveBack(lineOf(bought, SKU.a).id, 'supplier')
    expect(await estimateOf(jobId)).toMatchObject({ subtotal: 10_000, tax: 1_500, total: 11_500 })
    const { b2c, shared } = await drafts(jobId)
    expect(shared.map((l) => l.unitHalalas)).toEqual([10_000])
    expect(b2c!.totals).toEqual({ subtotalHalalas: 10_000, vatHalalas: 1_500, totalHalalas: 11_500 })

    const version = (await versionsOf(estimateId)).find((v) => v.id === versionId)!
    expect(version.status).toBe('decided')
    expect(version.lines.map((l) => l.decision)).toEqual(['approved', 'approved', 'approved'])

    await platformSql((q) => q`update job_cards set stage = 'delivery' where id = ${jobId}`)
    const invoice = await send('POST', `/estimates/${estimateId}/invoice`, owner, { dueDate: '2031-12-31' })
    expect(invoice.statusCode, invoice.body).toBe(201)
    const billed = await platformSql((q) => q`
      select il.unit_price_halalas::int as unit, i.total_halalas::int as total
        from invoice_lines il join invoices i on i.id = il.invoice_id where i.estimate_id = ${estimateId}`)
    expect(billed.map((l) => [l.unit, l.total])).toEqual([[10_000, 11_500]])
  })

  it('a part returned after the invoice was issued leaves that invoice as it is', async () => {
    const jobId = await newJob()
    const { request, versionId } = await requestStock(jobId, 'Oil filter')
    const { id: estimateId } = await estimateOf(jobId)
    await approveVersion(versionId, estimateId)
    expect((await send('PATCH', `/estimates/${estimateId}`, owner, { status: 'sent' })).statusCode).toBe(200)
    expect((await send('POST', `/estimates/${estimateId}/approve`, manager, {})).statusCode).toBe(200)
    await issue(request.lines[0]!.id, 'reserved')
    await platformSql((q) => q`update job_cards set stage = 'delivery' where id = ${jobId}`)
    const invoice = await send('POST', `/estimates/${estimateId}/invoice`, owner, { dueDate: '2031-12-31' })
    expect(invoice.statusCode, invoice.body).toBe(201)
    const issued = await send('POST', `/invoices/${(invoice.json() as { _id: string })._id}/issue`, owner, {})
    expect(issued.statusCode, issued.body).toBe(200)
    const read = () => platformSql((q) => q`
      select i.version, i.status, i.total_halalas::int as total, (select count(*)::int from invoice_lines l where l.invoice_id = i.id and l.deleted_at is null) as lines
        from invoices i where i.estimate_id = ${estimateId}`)
    const before = [...(await read())]
    expect(before[0]).toMatchObject({ status: 'unpaid', total: 26_450, lines: 2 })
    await giveBack(request.lines[0]!.id, 'stock')
    expect([...(await read())]).toEqual(before)
  })

  it('a part returned before a later request stays off the estimate when its line is carried onto the new version', async () => {
    const jobId = await newJob()
    const first = await requestStock(jobId, 'Oil filter')
    await issue(first.request.lines[0]!.id, 'reserved')
    await giveBack(first.request.lines[0]!.id, 'stock')
    expect(await estimateOf(jobId)).toMatchObject({ subtotal: 10_000, total: 11_500 })
    await requestStock(jobId, 'Second filter')
    // 100.00 inspection + 130.00 second filter; the returned one is carried but not counted
    expect(await estimateOf(jobId)).toMatchObject({ subtotal: 23_000, tax: 3_450, total: 26_450 })
  })

  it('refuses a return while a release draft is open, then bills without the part once the draft is cancelled', async () => {
    const jobId = await newJob()
    const { request, versionId } = await requestStock(jobId, 'Oil filter')
    const { id: estimateId } = await estimateOf(jobId)
    await approveVersion(versionId, estimateId)
    const lineId = request.lines[0]!.id
    await issue(lineId, 'reserved')
    const raise = async () => {
      const res = await send('POST', `/billing/jobs/${jobId}/invoices`, owner)
      expect(res.statusCode, res.body).toBe(201)
      const [row] = await platformSql((q) => q`
        select id, code, estimate_id, total_halalas::int as total from invoices where job_card_id = ${jobId} and status = 'draft'`)
      return row as unknown as { id: string; code: string; estimate_id: string | null; total: number }
    }
    const draft = await raise()
    expect(draft).toMatchObject({ estimate_id: null, total: 26_450 })
    const onHand = async () => Number((await platformSql((q) => q`select on_hand from parts where sku = ${SKU.stock}`))[0]!.on_hand)
    const stockBefore = await onHand()

    const refused = await send('POST', `/parts/lines/${lineId}/return`, parts, { destination: 'stock', reason: 'Not needed' })
    expect(refused.statusCode, refused.body).toBe(409)
    const m = PARTS_FLOW_MESSAGES.draftInvoiceOpen
    expect((refused.json() as { error: { messages: unknown } }).error.messages).toEqual({
      en: m.en.replace('{code}', draft.code),
      ar: m.ar.replace('{code}', draft.code),
    })
    expect(lineOf((await send('GET', `/parts/requests/${request.id}`, parts)).json() as PartsRequest, SKU.stock).state).toBe('issued')
    expect(await onHand()).toBe(stockBefore)

    const cancelled = await send('PATCH', `/invoices/${draft.id}`, owner, { status: 'cancelled' })
    expect(cancelled.statusCode, cancelled.body).toBe(200)
    await giveBack(lineId, 'stock')
    expect((await raise()).total).toBe(11_500)
  })

  it('a returned part is not asked for as work to tick off', async () => {
    const jobId = await newJob()
    const { request, versionId } = await requestStock(jobId, 'Oil filter')
    await approveVersion(versionId, (await estimateOf(jobId)).id)
    await issue(request.lines[0]!.id, 'reserved')
    const rows = async () =>
      ((await send('GET', `/jobs/${jobId}/work-lines`, owner)).json() as { rows: { description: string }[] }).rows.map((r) => r.description)
    expect(await rows()).toEqual(['Inspection', 'Oil filter'])
    await giveBack(request.lines[0]!.id, 'stock')
    expect(await rows()).toEqual(['Inspection'])
  })
})

describe('rework parts and the customer offer', () => {
  it('a rework request on a retail card sells at 0, raises no supplement, and its offer carries no cost or supplier key', async () => {
    const jobId = await newJob()
    await presetOrgDecisions(harness.env, { 'inventory.partsMarkupBps': 2_500 })
    const request = await newRequest(jobId, [{ partSku: SKU.stock, qty: 1, description: 'Oil filter (rework)' }], true)
    expect(request.rework).toBe(true)
    const sent = (await send('POST', `/parts/requests/${request.id}/send`, parts)).json() as PartsRequest
    expect(sent.totals).toEqual({ subtotalHalalas: 0, vatHalalas: 0, totalHalalas: 0 })
    const offer = await send('GET', `/parts/requests/${request.id}/offer`, customer)
    expect(offer.statusCode, offer.body).toBe(200)
    expect(keysOf(offer.json()).filter((k) => /cost|supplier|markup|quote|margin/i.test(k))).toEqual([])
    expect((offer.json() as PartsCustomerOffer).totals).toEqual({ subtotalHalalas: 0, vatHalalas: 0, totalHalalas: 0 })
    const decided = await send('POST', `/parts/requests/${request.id}/decision`, manager, { decision: 'approve' })
    expect(decided.statusCode, decided.body).toBe(200)
    const [est] = await platformSql((q) => q`select estimate_id from estimate_versions where id = ${(decided.json() as { estimateVersionId: string }).estimateVersionId}`)
    expect((await versionsOf(est!.estimate_id as string)).some((v) => v.supplementary)).toBe(false)
    // nothing to order: the line is stock, and a rework request never bills the estimate total
    const [total] = await platformSql((q) => q`select total_halalas::int as t from estimates where id = ${est!.estimate_id}`)
    expect(total!.t).toBe(11_500) // the 100.00 inspection line + VAT, untouched by the rework part
  })
})
