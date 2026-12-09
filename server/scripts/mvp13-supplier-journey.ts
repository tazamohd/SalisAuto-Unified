/** MVP-13 — the garage-to-supplier journey (GP-MVP-03) against the live API.
 *
 *  Drives the eleven steps the journey manifest names — parts requirement,
 *  requisition, approval, purchase order, network request/quotation/order,
 *  delivery advice, goods receipt (partial + replay + over-receipt), stock
 *  movement, supplier bill, accounts-payable payment — over real HTTP against
 *  a running server (`server/scripts/e2e-live-server.ts`, default
 *  http://127.0.0.1:4100), including the boundaries the manifest lists:
 *  segregation of duties, the approval ceiling, duplicate submissions under
 *  one idempotency key, and the supplier's cross-party row visibility.
 *
 *  It then reconciles what the API reported against the database: on-hand
 *  equals the movement ledger, and the payables ledger zeroes out across
 *  receipt → bill → payment.
 *
 *  Presented rows carry the row's ULID as `_id` (`present.ts` meta) and its
 *  human code as `id`/`code`; every write that names another record takes the
 *  ULID. Money is integer halalas; the ceilings are enforced in halalas
 *  (SAR × 100). No provider, government or payment endpoint is contacted.
 *
 *      cd server && npx tsx scripts/mvp13-supplier-journey.ts
 *      BASE_URL=http://127.0.0.1:4100/api/v1 npx tsx scripts/mvp13-supplier-journey.ts
 */
import postgres from 'postgres'
import { DEMO_PASSWORD } from '@salis/contract'
import { loadDotEnvFile } from '../src/env'

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:4100/api/v1'

/** Per-run nonce for idempotency keys: a re-run against the same database must
 *  not replay the previous run's stored responses. */
const RUN = Date.now().toString(36)

const ACCOUNTS = {
  cash: '1000',
  inventory: '1200',
  inputVat: '1400',
  accountsPayable: '2000',
  operatingExpenses: '6000',
} as const

/* ------------------------------------------------------------------ harness */

interface Step {
  name: string
  detail: string
}

const steps: Step[] = []
let failures = 0

function pass(name: string, detail: string): void {
  steps.push({ name, detail })
  process.stdout.write(`  PASS ${name} — ${detail}\n`)
}

function fail(name: string, detail: string): void {
  failures += 1
  steps.push({ name, detail })
  process.stdout.write(`  FAIL ${name} — ${detail}\n`)
}

function check(name: string, ok: boolean, detail: string): void {
  if (ok) pass(name, detail)
  else fail(name, detail)
}

async function login(email: string): Promise<{ token: string; orgId: string }> {
  const res = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: DEMO_PASSWORD }),
  })
  if (res.status !== 200) throw new Error(`login ${email} failed: ${res.status} ${await res.text()}`)
  const body = (await res.json()) as { accessToken: string }
  const claims = JSON.parse(Buffer.from(body.accessToken.split('.')[1]!, 'base64url').toString())
  return { token: body.accessToken, orgId: claims.org_id }
}

interface CallResult {
  status: number
  body: any
}

async function call(
  token: string,
  method: 'GET' | 'POST' | 'PATCH',
  path: string,
  body?: unknown,
  headers?: Record<string, string>,
): Promise<CallResult> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/json',
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(headers ?? {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  let parsed: unknown = null
  try {
    parsed = text ? JSON.parse(text) : null
  } catch {
    parsed = text.slice(0, 400)
  }
  return { status: res.status, body: parsed }
}

/** Asserts status and returns the body; on mismatch fails and returns null. */
async function expect(
  actor: string,
  name: string,
  method: string,
  path: string,
  want: number,
  res: CallResult,
): Promise<any> {
  const ok = res.status === want
  const detail = `${method} ${path} as ${actor} → ${res.status} (want ${want})`
  if (ok) pass(name, detail)
  else fail(name, `${detail} — body: ${JSON.stringify(res.body).slice(0, 300)}`)
  return ok ? res.body : null
}

/* ----------------------------------------------------------------- journey */

async function journey(): Promise<Record<string, unknown>> {
  process.stdout.write(`\nMVP-13 garage-to-supplier journey against ${BASE_URL}\n\n`)
  /* Everything this run writes is stamped after this instant, so the
   * reconciliation can tell this run's ledger rows from an earlier run's. */
  const runStartedAt = new Date()

  const sessions = {
    parts: await login('parts@salisauto.sa'),
    procurement: await login('procurement@salisauto.sa'),
    manager: await login('manager@salisauto.sa'),
    owner: await login('owner@salisauto.sa'),
    accountant: await login('finance@salisauto.sa'),
    supplier: await login('supplier@aljazira.sa'),
  }
  const tokens = Object.fromEntries(Object.entries(sessions).map(([k, v]) => [k, v.token])) as Record<
    keyof typeof sessions,
    string
  >
  const orgId = sessions.parts.orgId
  pass('sign-in', 'six journey actors signed in through POST /auth/login (live JWTs)')

  /* ── SUP-01 · parts requirement ────────────────────────────────────────── */
  const invBefore = await expect('parts', 'SUP-01 list inventory', 'GET', '/inventory', 200, await call(tokens.parts, 'GET', '/inventory'))
  const parts: any[] = invBefore?.rows ?? []
  check('SUP-01 inventory has rows', parts.length >= 2, `${parts.length} parts visible`)
  const skuA = parts[0]!
  const skuB = parts.find((p) => p._id !== skuA._id)!
  const beforeOnHandA: number = skuA.stock
  const beforeOnHandB: number = skuB.stock
  const reorderStatus = await expect('parts', 'SUP-01 reorder status', 'GET', '/procurement/reorder/status', 200, await call(tokens.parts, 'GET', '/procurement/reorder/status'))
  const evaluate = await expect('parts', 'SUP-01 reorder evaluate', 'POST', '/procurement/reorder/evaluate', 200, await call(tokens.parts, 'POST', '/procurement/reorder/evaluate', {}))
  process.stdout.write(`    (reorder rules: ${reorderStatus?.rules?.length ?? reorderStatus?.counts?.rules ?? '?'}; evaluate: rulesEvaluated=${evaluate?.rulesEvaluated}, drafted=${evaluate?.created?.length ?? 0})\n`)

  /* ── SUP-05 (part 1) · requisition draft + boundaries ──────────────────── */
  const today = new Date().toISOString().slice(0, 10)
  const neededBy = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  const reqLines = [
    { partSku: skuA.sku, description: `MVP-13 live run: ${skuA.name}`, qty: 40, estUnitPriceHalalas: 2900 },
    { partSku: skuB.sku, description: `MVP-13 live run: ${skuB.name}`, qty: 10, estUnitPriceHalalas: 3900 },
  ]
  const reqA = await expect('parts', 'SUP-05 create requisition (draft)', 'POST', '/procurement/requisitions', 201, await call(tokens.parts, 'POST', '/procurement/requisitions', {
    requesterName: 'MVP-13 Live Run',
    department: 'Workshop',
    priority: 'high',
    neededBy,
    notes: 'MVP-13 garage-to-supplier live run.',
    lines: reqLines,
  }))
  check('SUP-05 estimated total is server-computed', reqA?.estimatedTotalHalalas === 155000, `estimatedTotalHalalas = ${reqA?.estimatedTotalHalalas} (want 155000)`)

  /* Boundary: the supplier role holds only procurement:v — creating is denied. */
  await expect('supplier', 'boundary: supplier cannot create a requisition', 'POST', '/procurement/requisitions', 403, await call(tokens.supplier, 'POST', '/procurement/requisitions', { requesterName: 'x', lines: reqLines }))

  /* Ceiling fixture: a requisition above the manager's SAR 50,000 ceiling. */
  const reqB = await expect('parts', 'SUP-05 create over-ceiling requisition', 'POST', '/procurement/requisitions', 201, await call(tokens.parts, 'POST', '/procurement/requisitions', {
    requesterName: 'MVP-13 Live Run (ceiling)',
    priority: 'normal',
    lines: [{ partSku: skuA.sku, description: 'MVP-13 ceiling check', qty: 1, estUnitPriceHalalas: 6000001 }],
  }))

  /* parts may create a requisition (procurement:c) but not edit it, so the
   * procurement agent submits: it then holds both sides of the SoD pair below. */
  await expect('procurement', 'SUP-05 submit requisition A', 'POST', `/procurement/requisitions/${reqA._id}/submit`, 200, await call(tokens.procurement, 'POST', `/procurement/requisitions/${reqA._id}/submit`))
  await expect('procurement', 'boundary: duplicate submit is a 409', 'POST', '…/submit (again)', 409, await call(tokens.procurement, 'POST', `/procurement/requisitions/${reqA._id}/submit`))
  await expect('procurement', 'SUP-05 submit requisition B', 'POST', `/procurement/requisitions/${reqB._id}/submit`, 200, await call(tokens.procurement, 'POST', `/procurement/requisitions/${reqB._id}/submit`))

  /* Boundary: the raiser may not approve their own requisition. Procurement
   * holds the approval letter and the amount is inside its ceiling, so this
   * 403 is segregation of duties, not a missing grant. */
  await expect('procurement', 'boundary: raiser cannot approve own requisition (SoD)', 'POST', '…/approve (raiser)', 403, await call(tokens.procurement, 'POST', `/procurement/requisitions/${reqA._id}/approve`, {}))

  /* Boundary: a purchase order cannot be raised from an unapproved requisition. */
  await expect('procurement', 'boundary: PO from unapproved requisition refused', 'POST', '/procurement/purchase-orders', 422, await call(tokens.procurement, 'POST', '/procurement/purchase-orders', {
    supplierName: 'Unapproved source',
    requisitionId: reqB._id,
    lines: reqLines.map((l) => ({ partSku: l.partSku, description: l.description, qty: l.qty, unitPriceHalalas: l.estUnitPriceHalalas })),
  }))

  /* Ceiling: the manager's approval above SAR 50,000 is refused; the owner's is not. */
  await expect('manager', 'boundary: approval above manager ceiling refused', 'POST', '…/approve (over ceiling)', 403, await call(tokens.manager, 'POST', `/procurement/requisitions/${reqB._id}/approve`, {}))
  const reqBApproved = await expect('owner', 'SUP-05 owner approves the over-ceiling requisition', 'POST', '…/approve (owner)', 200, await call(tokens.owner, 'POST', `/procurement/requisitions/${reqB._id}/approve`, { reason: 'MVP-13 ceiling escalation' }))
  check('SUP-05 escalation approved and stamped', reqBApproved?.status === 'approved' && Boolean(reqBApproved?.approvedBy), `status = ${reqBApproved?.status}`)
  await expect('owner', 'boundary: duplicate approve is a 409', 'POST', '…/approve (again)', 409, await call(tokens.owner, 'POST', `/procurement/requisitions/${reqB._id}/approve`, {}))

  /* Manager approves requisition A (SAR 1,550, inside the ceiling). */
  await expect('manager', 'SUP-05 manager approves requisition A', 'POST', '…/approve (manager)', 200, await call(tokens.manager, 'POST', `/procurement/requisitions/${reqA._id}/approve`, { reason: 'MVP-13 live run' }))

  /* ── SUP-05 (part 2) · purchase order ──────────────────────────────────── */
  const suppliers = await expect('procurement', 'list suppliers', 'GET', '/procurement/suppliers', 200, await call(tokens.procurement, 'GET', '/procurement/suppliers'))
  const supplierRows: any[] = suppliers?.rows ?? []
  const linkedSupplier = supplierRows.find((s) => /al jazira/i.test(s.name)) ?? supplierRows[0]!
  const otherSupplier = supplierRows.find((s) => s._id !== linkedSupplier._id)
  process.stdout.write(`    (suppliers: ${supplierRows.map((s) => `${s.code} ${s.name}`).join(' | ')}; supplier login = ${linkedSupplier.code})\n`)

  const poA = await expect('procurement', 'SUP-05 raise PO from approved requisition', 'POST', '/procurement/purchase-orders', 201, await call(tokens.procurement, 'POST', '/procurement/purchase-orders', {
    supplierId: linkedSupplier._id,
    requisitionId: reqA._id,
    expectedDate: neededBy,
    lines: reqLines.map((l) => ({ partSku: l.partSku, description: l.description, qty: l.qty, unitPriceHalalas: l.estUnitPriceHalalas })),
  }))
  check('SUP-05 PO totals are server-computed (VAT 15%)', poA?.subtotalHalalas === 155000 && poA?.taxHalalas === 23250 && poA?.totalHalalas === 178250, `subtotal=${poA?.subtotalHalalas} tax=${poA?.taxHalalas} total=${poA?.totalHalalas} (want 155000/23250/178250)`)
  /* The requisition is now ordered: raising from it again is refused. */
  await expect('procurement', 'boundary: PO from an already-ordered requisition refused', 'POST', '/procurement/purchase-orders', 422, await call(tokens.procurement, 'POST', '/procurement/purchase-orders', {
    supplierId: linkedSupplier._id,
    requisitionId: reqA._id,
    lines: reqLines.map((l) => ({ partSku: l.partSku, description: l.description, qty: l.qty, unitPriceHalalas: l.estUnitPriceHalalas })),
  }))
  const poAApproved = await expect('manager', 'SUP-05 manager approves PO A', 'POST', '…/approve', 200, await call(tokens.manager, 'POST', `/procurement/purchase-orders/${poA._id}/approve`, { reason: 'MVP-13 live run' }))
  check('SUP-05 PO approved by a different approver', poAApproved?.status === 'approved' && poAApproved?.approvedBy !== poAApproved?.submittedBy, `status = ${poAApproved?.status}`)
  await expect('manager', 'boundary: duplicate PO approve is a 409', 'POST', '…/approve (again)', 409, await call(tokens.manager, 'POST', `/procurement/purchase-orders/${poA._id}/approve`, {}))

  /* A second PO addressed to the OTHER supplier — the cross-party probe the
   * supplier portal must not leak. */
  let otherSupplierId = otherSupplier?._id ?? null
  if (!otherSupplierId) {
    const created = await expect('procurement', 'create second supplier row', 'POST', '/procurement/suppliers', 201, await call(tokens.procurement, 'POST', '/procurement/suppliers', { name: 'MVP-13 Other Supplier (live run)', status: 'active' }))
    otherSupplierId = created?._id ?? null
  }
  const poB = await expect('procurement', 'raise PO B for the other supplier', 'POST', '/procurement/purchase-orders', 201, await call(tokens.procurement, 'POST', '/procurement/purchase-orders', {
    supplierId: otherSupplierId,
    lines: [{ partSku: skuB.sku, description: 'MVP-13 cross-party probe', qty: 3, unitPriceHalalas: 1000 }],
  }))

  /* ── SUP-02/03/04 · network request, quotations, comparison ───────────── */
  const member1 = await expect('parts', 'SUP-02 register network member (linked supplier)', 'POST', '/parts-network/members', 201, await call(tokens.parts, 'POST', '/parts-network/members', {
    name: `${linkedSupplier.name} — MVP-13`,
    kind: 'supplier',
    supplierId: linkedSupplier._id,
    status: 'active',
  }))
  const member2 = await expect('parts', 'SUP-02 register second network member', 'POST', '/parts-network/members', 201, await call(tokens.parts, 'POST', '/parts-network/members', {
    name: 'MVP-13 Garage Member (live run)',
    kind: 'garage',
    status: 'active',
  }))
  const nreq = await expect('parts', 'SUP-02 send network request', 'POST', '/parts-network/requests', 201, await call(tokens.parts, 'POST', '/parts-network/requests', {
    direction: 'outgoing',
    memberId: member1._id,
    memberName: member1.name,
    partSku: skuA.sku,
    partName: skuA.name,
    qty: 4,
    urgency: 'high',
    neededBy,
  }))
  /* Boundary: a request needs a part name. */
  await expect('parts', 'boundary: network request without a part name refused', 'POST', '/parts-network/requests', 400, await call(tokens.parts, 'POST', '/parts-network/requests', { direction: 'outgoing', qty: 1 }))

  const quote1 = await expect('supplier', 'SUP-03 supplier quotes on the request', 'POST', '/parts-network/quotations', 201, await call(tokens.supplier, 'POST', '/parts-network/quotations', {
    requestId: nreq._id,
    memberId: member1._id,
    memberName: member1.name,
    unitPriceHalalas: 12000,
    qtyAvailable: 4,
    leadTimeDays: 2,
    condition: 'new',
  }))
  const quote2 = await expect('parts', 'SUP-03 second member quotes', 'POST', '/parts-network/quotations', 201, await call(tokens.parts, 'POST', '/parts-network/quotations', {
    requestId: nreq._id,
    memberId: member2._id,
    memberName: member2.name,
    unitPriceHalalas: 13500,
    qtyAvailable: 6,
    leadTimeDays: 1,
    condition: 'new',
  }))
  const comparison = await expect('parts', 'SUP-04 read the request (quotation count)', 'GET', `/parts-network/requests/${nreq._id}`, 200, await call(tokens.parts, 'GET', `/parts-network/requests/${nreq._id}`))
  check('SUP-04 both quotations recorded on the request', comparison?.quotationCount === 2, `quotationCount = ${comparison?.quotationCount} (want 2)`)

  /* Boundary: the supplier may quote (network:c) but not accept (no network:a). */
  await expect('supplier', 'boundary: supplier cannot accept a quotation', 'POST', '…/accept (supplier)', 403, await call(tokens.supplier, 'POST', `/parts-network/quotations/${quote1._id}/accept`, {}))

  /* ── SUP-06 · accept → network order ───────────────────────────────────── */
  const accept1 = await expect('procurement', 'SUP-06 accept the winning quotation', 'POST', '…/accept (procurement)', 201, await call(tokens.procurement, 'POST', `/parts-network/quotations/${quote1._id}/accept`, { expectedAt: neededBy }))
  check('SUP-06 order total computed from the quotation', accept1?.order?.totalHalalas === 48000, `order total = ${accept1?.order?.totalHalalas} (want 4 × 12000 = 48000)`)
  check('SUP-06 losing quotation rejected by the same transaction', Array.isArray(accept1?.rejectedQuotationCodes) && accept1.rejectedQuotationCodes.includes(quote2.code), `rejected: ${JSON.stringify(accept1?.rejectedQuotationCodes)}`)
  /* The rejected sibling can no longer be accepted. */
  await expect('procurement', 'boundary: accepting the rejected quotation refused', 'POST', '…/accept (rejected)', 422, await call(tokens.procurement, 'POST', `/parts-network/quotations/${quote2._id}/accept`, {}))

  /* ── SUP-07 · delivery advice on the network order ─────────────────────── */
  const advice = await expect('parts', 'SUP-07 advise dispatch (network order → shipped)', 'PATCH', `/parts-network/orders/${accept1.order._id}`, 200, await call(tokens.parts, 'PATCH', `/parts-network/orders/${accept1.order._id}`, { status: 'shipped', trackingRef: 'MVP13-TRK-1' }))
  check('SUP-07 order carries the shipped status', advice?.status === 'shipped', `status = ${advice?.status}`)
  const deliveries = await expect('procurement', 'SUP-07 read the deliveries report', 'GET', '/procurement/deliveries', 200, await call(tokens.procurement, 'GET', '/procurement/deliveries'))
  process.stdout.write(`    (deliveries report rows: ${Array.isArray(deliveries?.rows) ? deliveries.rows.length : typeof deliveries})\n`)

  /* ── supplier portal · cross-party visibility, before any receipt ─────── */
  /* `drizzle/0069_portal_scopes.sql` confines the supplier to its own orders
   * AND to the statuses that mean the order has actually been sent to it:
   * "a `draft` or merely `approved` order is still the workshop's internal
   * paperwork". So an approved PO is deliberately invisible here; it becomes
   * visible at `receiving`, which the receipts below produce. */
  const overview0 = await expect('supplier', 'supplier portal overview (before receipt)', 'GET', '/portal/supplier/overview', 200, await call(tokens.supplier, 'GET', '/portal/supplier/overview'))
  const poCodes0: string[] = (overview0?.purchaseOrders ?? []).map((o: any) => o.code)
  check('cross-party: an approved PO is not yet the supplier\'s business', !poCodes0.includes(poA.code), `${poA.code} (approved) absent — overview holds [${poCodes0.join(', ')}]`)
  check('cross-party: exactly one supplier row resolves to this login', Boolean(overview0?.supplier?.code), `supplier = ${overview0?.supplier?.code} ${overview0?.supplier?.name}`)

  /* ── SUP-08 · goods receipt: partial, replay, over-receipt, complete ──── */
  /* The receiving actor is `procurement`: `procurement:e` is what the route
   * requires, and the enforced matrix gives the `parts` storekeeper only `vc`
   * on that module (PERMS in packages/contract/src/rbac.ts). */
  const poLinesRes = await expect('procurement', 'SUP-08 read PO lines', 'GET', `/procurement/purchase-orders/${poA._id}/lines`, 200, await call(tokens.procurement, 'GET', `/procurement/purchase-orders/${poA._id}/lines`))
  const poLines: any[] = poLinesRes?.rows ?? []
  const lineA = poLines.find((l) => l.partSku === skuA.sku)
  const lineB = poLines.find((l) => l.partSku === skuB.sku)
  if (!lineA || !lineB) throw new Error('PO lines not found by SKU')

  /* Boundary: a role that holds neither `procurement:e` nor `receiving:e`
   * cannot receive. The accountant reads and approves orders but books no
   * stock. (The storekeeper may: `receiving:e` is theirs, see the route.) */
  await expect('accountant', 'boundary: accountant cannot receive (no procurement:e, no receiving:e)', 'POST', '…/receive (accountant)', 403, await call(tokens.accountant, 'POST', `/procurement/purchase-orders/${poA._id}/receive`, { lines: [{ lineId: lineA._id, qty: 1 }] }, { 'idempotency-key': `mvp13-recv-accountant-${RUN}` }))

  /* No Idempotency-Key: refused. */
  await expect('procurement', 'boundary: receipt without Idempotency-Key refused', 'POST', '…/receive (no key)', 400, await call(tokens.procurement, 'POST', `/procurement/purchase-orders/${poA._id}/receive`, { lines: [{ lineId: lineA._id, qty: 25 }] }))

  /* Partial receipt: 25 of 40 on line A. */
  const recv1 = await expect('procurement', 'SUP-08 partial receipt (25 of 40)', 'POST', '…/receive', 200, await call(tokens.procurement, 'POST', `/procurement/purchase-orders/${poA._id}/receive`, { lines: [{ lineId: lineA._id, qty: 25 }], reason: 'MVP-13 partial delivery' }, { 'idempotency-key': `mvp13-recv-partial-${RUN}` }))
  check('SUP-08 partial receipt leaves the order open', recv1?.status === 'receiving', `order status = ${recv1?.status} (want receiving)`)
  check('SUP-08 receipt stocked the shelf', recv1?.stocked?.length === 1 && recv1.stocked[0].qty === 25 && recv1.stocked[0].onHand === beforeOnHandA + 25, `stocked ${JSON.stringify(recv1?.stocked)}`)

  /* Duplicate submission: the same key replays the stored response and books nothing. */
  const replay = await call(tokens.procurement, 'POST', `/procurement/purchase-orders/${poA._id}/receive`, { lines: [{ lineId: lineA._id, qty: 25 }], reason: 'MVP-13 partial delivery' }, { 'idempotency-key': `mvp13-recv-partial-${RUN}` })
  const replayBody = await expect('procurement', 'duplicate receipt replays the stored response', 'POST', '…/receive (same key)', 200, replay)
  check('duplicate receipt books once', replayBody?.status === 'receiving' && replayBody?.stocked?.[0]?.onHand === recv1.stocked[0].onHand, `replayed onHand = ${replayBody?.stocked?.[0]?.onHand} (unchanged)`)
  const invAfterReplay = await call(tokens.parts, 'GET', '/inventory')
  const skuAAfterReplay = ((invAfterReplay.body?.rows ?? []) as any[]).find((p) => p._id === skuA._id)
  check('duplicate receipt did not move stock', skuAAfterReplay?.stock === recv1.stocked[0].onHand, `onHand = ${skuAAfterReplay?.stock} (want ${recv1.stocked[0].onHand})`)

  /* The order is now `receiving`, so it is the supplier's business and appears. */
  const overview1 = await expect('supplier', 'supplier portal overview (after first receipt)', 'GET', '/portal/supplier/overview', 200, await call(tokens.supplier, 'GET', '/portal/supplier/overview'))
  const poCodes1: string[] = (overview1?.purchaseOrders ?? []).map((o: any) => o.code)
  check('cross-party: supplier now sees its own receiving order', poCodes1.includes(poA.code), `overview POs: [${poCodes1.join(', ')}]; want ${poA.code} present`)
  check('cross-party: the other supplier\'s PO stays invisible', !poCodes1.includes(poB.code), `${poB.code} (Gulf Spare) absent from Al Jazira's overview`)
  const seenReceived = (overview1?.purchaseOrders ?? []).find((o: any) => o.code === poA.code)
  check('cross-party: the supplier sees its received quantity, not the garage\'s ledger', seenReceived?.receivedQty === 25, `receivedQty = ${seenReceived?.receivedQty} (want 25)`)

  /* Over-receipt beyond the ordered quantity is refused unless explicitly approved. */
  await expect('procurement', 'boundary: over-receipt without approval refused', 'POST', '…/receive (over)', 422, await call(tokens.procurement, 'POST', `/procurement/purchase-orders/${poA._id}/receive`, { lines: [{ lineId: lineA._id, qty: 100 }] }, { 'idempotency-key': `mvp13-recv-over-1-${RUN}` }))

  /* Complete receipt: the rest of A and all of B. */
  const recv2 = await expect('procurement', 'SUP-08 complete receipt (15 + 10)', 'POST', '…/receive', 200, await call(tokens.procurement, 'POST', `/procurement/purchase-orders/${poA._id}/receive`, { lines: [{ lineId: lineA._id, qty: 15 }, { lineId: lineB._id, qty: 10 }], reason: 'MVP-13 remaining delivery' }, { 'idempotency-key': `mvp13-recv-complete-${RUN}` }))
  check('SUP-08 fully-received order closes at received', recv2?.status === 'received', `order status = ${recv2?.status} (want received)`)
  /* A received order takes no further receipts. */
  await expect('procurement', 'boundary: receiving against a received order refused', 'POST', '…/receive (again)', 422, await call(tokens.procurement, 'POST', `/procurement/purchase-orders/${poA._id}/receive`, { lines: [{ lineId: lineA._id, qty: 1 }] }, { 'idempotency-key': `mvp13-recv-after-1-${RUN}` }))

  /* The explicit over-receipt path, on PO B: refused unflagged, accepted when
   * the flag is set by a caller who holds procurement approval authority —
   * never silent either way. */
  const poBLines = await expect('procurement', 'read PO B lines', 'GET', `/procurement/purchase-orders/${poB._id}/lines`, 200, await call(tokens.procurement, 'GET', `/procurement/purchase-orders/${poB._id}/lines`))
  const lineBo = (poBLines?.rows ?? [])[0]
  await expect('procurement', 'approve PO B', 'POST', '…/approve', 200, await call(tokens.owner, 'POST', `/procurement/purchase-orders/${poB._id}/approve`, {}))
  await expect('procurement', 'boundary: PO B over-receipt unflagged refused', 'POST', '…/receive (B over)', 422, await call(tokens.procurement, 'POST', `/procurement/purchase-orders/${poB._id}/receive`, { lines: [{ lineId: lineBo._id, qty: 5 }] }, { 'idempotency-key': `mvp13-recvb-1-${RUN}` }))
  const recvB = await expect('procurement', 'SUP-08 approved over-receipt is accepted and recorded', 'POST', '…/receive (B over, approved)', 200, await call(tokens.procurement, 'POST', `/procurement/purchase-orders/${poB._id}/receive`, { lines: [{ lineId: lineBo._id, qty: 5 }], overReceiptApproved: true, reason: 'MVP-13 approved over-receipt' }, { 'idempotency-key': `mvp13-recvb-2-${RUN}` }))
  check('SUP-08 over-receipt booked the approved quantity', recvB?.stocked?.[0]?.qty === 5, `stocked ${JSON.stringify(recvB?.stocked)}`)

  /* ── SUP-09 · stock ledger ─────────────────────────────────────────────── */
  const mvOut = await expect('parts', 'SUP-09 stock movement out (consumption)', 'POST', `/inventory/${skuA._id}/movement`, 200, await call(tokens.parts, 'POST', `/inventory/${skuA._id}/movement`, { type: 'out', qty: 2, reason: 'MVP-13 consumption' }, { 'idempotency-key': `mvp13-mv-out-${RUN}` }))
  const expectedOnHandA = beforeOnHandA + 40 - 2
  check('SUP-09 on-hand follows the ledger', mvOut?.stock === expectedOnHandA, `onHand = ${mvOut?.stock} (want ${expectedOnHandA})`)
  const movements = await expect('parts', 'SUP-09 read the movement ledger', 'GET', `/inventory/${skuA._id}/movements`, 200, await call(tokens.parts, 'GET', `/inventory/${skuA._id}/movements`))
  const mvRows: any[] = movements?.rows ?? []
  const fromReceipts = mvRows.filter((m) => m.ref === poA.code && m.type === 'in')
  check('SUP-09 receipt movements are on the ledger', fromReceipts.length === 2 && fromReceipts.reduce((s, m) => s + m.qty, 0) === 40, `${fromReceipts.length} receipt movements, Σqty = ${fromReceipts.reduce((s, m) => s + m.qty, 0)} (want 2 / 40)`)

  /* ── SUP-10 · supplier bill, three-way match, post ─────────────────────── */
  const billNet = 155000
  const billVat = 23250
  const bill1 = await expect('accountant', 'SUP-10 record supplier bill (draft)', 'POST', '/accounting/supplier-bills', 201, await call(tokens.accountant, 'POST', '/accounting/supplier-bills', {
    supplierId: linkedSupplier._id,
    supplierBillNumber: `ALJ-MVP13-${RUN}-1`,
    billDate: today,
    dueDate: neededBy,
    netHalalas: billNet,
    vatHalalas: billVat,
    supplierVatNumber: '399999999900003',
    purchaseOrderId: poA._id,
  }, { 'idempotency-key': `bill-1-${RUN}` }))
  check('SUP-10 gross is server-derived', bill1?.grossHalalas === billNet + billVat, `gross = ${bill1?.grossHalalas} (want ${billNet + billVat})`)

  /* Three-way match: a second bill claiming more than was received is refused at post. */
  const bill2Body = await expect('accountant', 'SUP-10 record over-matching bill', 'POST', '/accounting/supplier-bills', 201, await call(tokens.accountant, 'POST', '/accounting/supplier-bills', {
    supplierId: linkedSupplier._id,
    supplierBillNumber: `ALJ-MVP13-${RUN}-2`,
    billDate: today,
    dueDate: neededBy,
    netHalalas: billNet + 1,
    vatHalalas: 0,
    purchaseOrderId: poA._id,
  }, { 'idempotency-key': `bill-2-${RUN}` }))
  await expect('owner', 'boundary: three-way match refuses the over-billing at post', 'POST', '…/post (over)', 422, await call(tokens.owner, 'POST', `/accounting/supplier-bills/${bill2Body._id}/post`, {}))

  /* SoD: the accountant who recorded the bill cannot post it; the owner can. */
  await expect('accountant', 'boundary: recorder cannot post own bill (SoD)', 'POST', '…/post (recorder)', 403, await call(tokens.accountant, 'POST', `/accounting/supplier-bills/${bill1._id}/post`, {}))
  await expect('owner', 'SUP-10 owner posts the bill', 'POST', '…/post', 200, await call(tokens.owner, 'POST', `/accounting/supplier-bills/${bill1._id}/post`, {}))
  await expect('owner', 'boundary: duplicate post is a 409', 'POST', '…/post (again)', 409, await call(tokens.owner, 'POST', `/accounting/supplier-bills/${bill1._id}/post`, {}))

  /* ── SUP-11 · accounts-payable payment ─────────────────────────────────── */
  const gross = billNet + billVat
  const pay1 = await expect('accountant', 'SUP-11 part payment (SAR 500)', 'POST', '…/payments', 201, await call(tokens.accountant, 'POST', `/accounting/supplier-bills/${bill1._id}/payments`, { amountHalalas: 50000, method: 'Cash', reference: 'MVP13-PAY-1' }, { 'idempotency-key': `pay-1-${RUN}` }))
  check('SUP-11 part payment leaves a balance', pay1?.bill?.status === 'partially_paid' && pay1?.bill?.paidHalalas === 50000, `status = ${pay1?.bill?.status}, paid = ${pay1?.bill?.paidHalalas}`)
  const payReplay = await call(tokens.accountant, 'POST', `/accounting/supplier-bills/${bill1._id}/payments`, { amountHalalas: 50000, method: 'Cash', reference: 'MVP13-PAY-1' }, { 'idempotency-key': `pay-1-${RUN}` })
  const payReplayBody = await expect('accountant', 'duplicate payment replays the stored response', 'POST', '…/payments (same key)', 201, payReplay)
  check('duplicate payment books once', payReplayBody?.bill?.paidHalalas === 50000, `paid still = ${payReplayBody?.bill?.paidHalalas}`)
  const pay2 = await expect('accountant', 'SUP-11 settle the balance', 'POST', '…/payments', 201, await call(tokens.accountant, 'POST', `/accounting/supplier-bills/${bill1._id}/payments`, { method: 'Cash', reference: 'MVP13-PAY-2' }, { 'idempotency-key': `pay-2-${RUN}` }))
  check('SUP-11 settled bill is paid in full', pay2?.bill?.status === 'paid' && pay2?.bill?.paidHalalas === gross, `status = ${pay2?.bill?.status}, paid = ${pay2?.bill?.paidHalalas} (want paid / ${gross})`)
  await expect('accountant', 'boundary: paying a paid bill is a 409', 'POST', '…/payments (again)', 409, await call(tokens.accountant, 'POST', `/accounting/supplier-bills/${bill1._id}/payments`, { method: 'Cash' }, { 'idempotency-key': `pay-3-${RUN}` }))
  await expect('owner', 'boundary: voiding a paid bill refused', 'POST', '…/void (paid)', 422, await call(tokens.owner, 'POST', `/accounting/supplier-bills/${bill1._id}/void`, { reason: 'MVP-13 void-after-paid probe' }))
  const paymentsList = await expect('accountant', 'SUP-11 read the bill payments', 'GET', '…/payments', 200, await call(tokens.accountant, 'GET', `/accounting/supplier-bills/${bill1._id}/payments`))
  const payRows: any[] = paymentsList?.rows ?? []
  check('SUP-11 two payment rows on the ledger', payRows.length === 2, `${payRows.length} payment rows (want 2)`)
  const apSummary = await expect('accountant', 'read the payables summary', 'GET', '/accounting/payables/summary', 200, await call(tokens.accountant, 'GET', '/accounting/payables/summary'))
  process.stdout.write(`    (payables summary: ${JSON.stringify(apSummary).slice(0, 200)})\n`)

  return {
    orgId,
    runStartedAt,
    poACode: poA.code,
    billCode: bill1.code,
    skuAId: skuA._id,
    skuBId: skuB._id,
    beforeOnHandA,
    beforeOnHandB,
    expectedOnHandA,
    /* +10 from PO A's completing receipt, +5 from PO B's approved over-receipt. */
    expectedOnHandB: beforeOnHandB + 10 + 5,
    receiptCredits: 72500 + 82500,
    billVatCredit: billVat,
    gross,
  }
}

/* -------------------------------------------------------------- reconcile */

async function reconcile(facts: Record<string, any>): Promise<void> {
  /* The database the API under test is serving: `e2e-live-server.ts` reads the
   * same variable, so a run on a side database reconciles against that one and
   * not against a stale default. */
  const database = process.env.E2E_DATABASE ?? 'salis_auto_e2e'
  process.stdout.write(`\nReconciliation against the live database (${database})\n\n`)
  loadDotEnvFile()
  /* The admin role, not the application role: `salis_app` is non-superuser and
   * RLS is FORCE-d, so a read outside `withTenant` legitimately returns zero
   * rows. Reconciliation is an out-of-band audit of what the journey wrote, so
   * it reads as the owner and scopes by `org_id` in the query itself. */
  const url = new URL(process.env.DATABASE_ADMIN_URL ?? process.env.DATABASE_URL!)
  url.pathname = `/${database}`
  const sql = postgres(url.toString(), { max: 1, connect_timeout: 5, onnotice: () => {} })
  try {
    /* Stock: the on-hand the table holds is the on-hand the API reported, and
     * the whole of this run's change to it arrived through the movement ledger
     * — `parts.on_hand` is never written directly. Movements are scoped to
     * this run, because the database may still carry an earlier run's rows. */
    for (const key of ['A', 'B'] as const) {
      const id = facts[`sku${key}Id`]
      const [part] = await sql`select on_hand from parts where id = ${id}`
      const [sum] = await sql`
        select coalesce(sum(delta), 0)::int as d
          from inventory_movements
         where part_id = ${id} and created_at >= ${facts.runStartedAt}`
      const expected = facts[`expectedOnHand${key}`]
      const opened = facts[`beforeOnHand${key}`]
      const fromLedger = opened + sum.d
      check(
        `stock reconciles (part ${key})`,
        Number(part?.on_hand) === expected && fromLedger === expected,
        `parts.on_hand = ${part?.on_hand}; at run start ${opened} + Σthis run's movements ${sum.d} = ${fromLedger} (want ${expected})`,
      )
    }

    /* Ledger: every account touched by receipt → bill → payment, per source. */
    const ledger = await sql`
      select je.source, jl.account_code,
             coalesce(sum(jl.debit_halalas), 0)::bigint as debits,
             coalesce(sum(jl.credit_halalas), 0)::bigint as credits
        from journal_entries je
        join journal_lines jl on jl.journal_entry_id = je.id and jl.org_id = je.org_id
       where je.org_id = ${facts.orgId}
         and (je.ref = ${facts.poACode} or je.ref = ${facts.billCode})
       group by je.source, jl.account_code
       order by je.source, jl.account_code`
    const cell = (source: string, account: string): { debits: number; credits: number } => {
      const row = ledger.find((r) => r.source === source && r.account_code === account)
      return { debits: Number(row?.debits ?? 0), credits: Number(row?.credits ?? 0) }
    }
    process.stdout.write(`    (ledger: ${ledger.map((r) => `${r.source}/${r.account_code} Dr ${r.debits} Cr ${r.credits}`).join('; ')})\n`)

    const recvInv = cell('goods_receipt', ACCOUNTS.inventory)
    check('ledger: receipts debited inventory for the stocked value', recvInv.debits === facts.receiptCredits && recvInv.credits === 0, `1200 Dr ${recvInv.debits} (want ${facts.receiptCredits})`)

    const billVat = cell('supplier_bill', ACCOUNTS.inputVat)
    const billAp = cell('supplier_bill', ACCOUNTS.accountsPayable)
    check('ledger: posted bill debited input VAT and credited payables for it', billVat.debits === facts.billVatCredit && billAp.credits === facts.billVatCredit && billAp.debits === 0, `1400 Dr ${billVat.debits}, 2000 Cr ${billAp.credits} (want ${facts.billVatCredit}; the receipts already accrued the net)`)

    const payAp = cell('supplier_bill_payment', ACCOUNTS.accountsPayable)
    const payCash = cell('supplier_bill_payment', ACCOUNTS.cash)
    check('ledger: payments debited payables and credited cash for the gross', payAp.debits === facts.gross && payCash.credits === facts.gross, `2000 Dr ${payAp.debits}, 1000 Cr ${payCash.credits} (want ${facts.gross})`)

    /* The payables balance across this journey's documents zeroes out:
     * receipts accrue the net, the bill adds the VAT, the payments settle all. */
    const apRows = ledger.filter((r) => r.account_code === ACCOUNTS.accountsPayable)
    const apMovement = apRows.reduce((s, r) => s + Number(r.credits) - Number(r.debits), 0)
    /* The row count is part of the assertion: an empty ledger also sums to
     * zero, and "nothing was posted" must not read as "it balances". */
    check(
      'payables reconcile to zero across the journey',
      apRows.length === 3 && apMovement === 0,
      `${apRows.length} postings touched 2000 (want 3: receipt, bill, payment); Σcredits − debits = ${apMovement} (want 0)`,
    )

    /* The bill row itself. */
    /* The money columns are bigints, which arrive as strings — compared as
     * numbers, or "155000" + "23250" concatenates instead of adding. */
    const [bill] = await sql`select status, net_halalas, vat_halalas, gross_halalas, paid_halalas from supplier_bills where code = ${facts.billCode} and org_id = ${facts.orgId}`
    const net = Number(bill?.net_halalas)
    const vat = Number(bill?.vat_halalas)
    const grossRow = Number(bill?.gross_halalas)
    const paidRow = Number(bill?.paid_halalas)
    check(
      'bill row: gross = net + vat, paid = gross, status paid',
      bill?.status === 'paid' && grossRow === net + vat && paidRow === grossRow && grossRow === facts.gross,
      `status=${bill?.status} net=${net} vat=${vat} gross=${grossRow} paid=${paidRow}`,
    )
  } finally {
    await sql.end({ timeout: 3 })
  }
}

/* -------------------------------------------------------------------- main */

async function main(): Promise<void> {
  const started = Date.now()
  let facts: Record<string, any> | null = null
  try {
    facts = await journey()
  } catch (error) {
    fail('journey aborted', error instanceof Error ? error.message : String(error))
  }
  if (facts && failures === 0) {
    try {
      await reconcile(facts)
    } catch (error) {
      fail('reconciliation aborted', error instanceof Error ? error.message : String(error))
    }
  }
  const secs = ((Date.now() - started) / 1000).toFixed(1)
  process.stdout.write(`\n${steps.length} checks, ${failures} failures, ${secs}s\n`)
  if (failures > 0) {
    process.stdout.write('MVP-13 live journey: FAIL\n')
    process.exit(1)
  }
  process.stdout.write('MVP-13 live journey: PASS\n')
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`)
  process.exit(1)
})
