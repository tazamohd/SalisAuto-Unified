/** The workshop's side of the supplier flow (`src/routes/workshop-supplier.ts`).
 *
 *  Proved against the real routes and tables:
 *
 *  - COMPARE: the workshop reads a partner supplier's original and commercial
 *    offers on its own parts request, under its own tenant policy; another
 *    workshop gets a 404, never a 403.
 *  - ACCEPT: an offer becomes an ordinary DRAFT purchase order priced from the
 *    stored offer (never from the body), siblings are rejected, the request is
 *    ordered, and a second acceptance is refused. Accepting needs `network:a`
 *    and `procurement:c`.
 *  - SEND, TRACK, RECEIVE: approve -> send makes the order visible to the
 *    supplier; its confirm / dispatch / deliver show on the workshop's tracking
 *    list as awaiting / confirmed / on the road / delivered with the receiver's
 *    name as proof.
 *  - INVOICE: the supplier's invoice is listed with its match against what has
 *    actually been received (not received -> matched), and drafts, other
 *    workshops and unauthorised roles see nothing.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { PartnerKind, PartnerRole } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'

let harness: Harness
let workshopC = ''
let owner = ''
let procurement = ''
let manager = ''
let technician = ''
let workshopCOwner = ''

interface Partner {
  partnerOrgId: string
  homeOrgId: string
  token: string
}
let sup: Partner
let driver: { token: string; memberId: string }

let vendorId = ''
let requestId = ''
let requestCode = ''
let oemOffer = ''
let commercialOffer = ''
let poId = ''

async function api(method: 'GET' | 'POST', url: string, bearer?: string, payload?: unknown, headers: Record<string, string> = {}) {
  const response = await harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { ...(bearer ? { authorization: `Bearer ${bearer}` } : {}), ...headers },
    ...(payload === undefined ? {} : { payload: payload as object }),
  })
  let body: any
  try {
    body = response.json()
  } catch {
    body = undefined
  }
  return { status: response.statusCode, body }
}

async function makePartner(kind: PartnerKind, label: string): Promise<Partner> {
  const homeOrgId = ulid()
  const partnerOrgId = ulid()
  const userId = ulid()
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`insert into organizations (id, name, slug, kind, plan, status)
      values (${homeOrgId}, ${`${label} partner`}, ${`${label}-${homeOrgId.slice(-6).toLowerCase()}`}, ${kind}, 'starter', 'active')`)
    await tx.execute(sql`insert into partner_organizations (id, org_id, kind, name, status)
      values (${partnerOrgId}, ${homeOrgId}, ${kind}, ${`${label} partner`}, 'active')`)
    await tx.execute(sql`insert into users (id, org_id, email, name, role, status, password_hash)
      values (${userId}, ${homeOrgId}, ${`${label}@partner.test`}, ${`${label} owner`}, 'partner', 'active', null)`)
    await tx.execute(sql`insert into partner_members (id, org_id, partner_org_id, user_id, partner_role, status, approval_limit_halalas)
      values (${ulid()}, ${homeOrgId}, ${partnerOrgId}, ${userId}, 'partner_owner', 'active', 6000000)`)
    await tx.execute(sql`insert into user_mfa (id, org_id, user_id, totp_confirmed_at) values (${ulid()}, ${homeOrgId}, ${userId}, now())`)
  })
  const token = await harness.token('partner', { sub: userId, orgId: homeOrgId, branchId: null })
  return { partnerOrgId, homeOrgId, token }
}

async function addMember(p: Partner, label: string, role: PartnerRole) {
  const userId = ulid()
  const memberId = ulid()
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`insert into users (id, org_id, email, name, role, status, password_hash)
      values (${userId}, ${p.homeOrgId}, ${`${label}-${userId.slice(-6)}@partner.test`}, ${label}, 'partner', 'active', null)`)
    await tx.execute(sql`insert into partner_members (id, org_id, partner_org_id, user_id, partner_role, status, mfa_required)
      values (${memberId}, ${p.homeOrgId}, ${p.partnerOrgId}, ${userId}, ${role}, 'active', false)`)
  })
  return { memberId, token: await harness.token('partner', { sub: userId, orgId: p.homeOrgId, branchId: null }) }
}

async function activeLink(partnerOrgId: string, orgId: string): Promise<string> {
  const id = ulid()
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`insert into partner_workshop_links (id, org_id, partner_org_id, status, initiated_by, responded_at)
      values (${id}, ${orgId}, ${partnerOrgId}, 'active', 'workshop', now())`),
  )
  return id
}

beforeAll(async () => {
  harness = await startHarness({})
  workshopC = ulid()
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`insert into organizations (id, name, slug, kind, plan, status) values (${workshopC}, 'Workshop C', 'workshop-c-wsup', 'garage', 'starter', 'active')`),
  )
  owner = await harness.token('owner')
  procurement = await harness.token('procurement')
  manager = await harness.token('manager')
  technician = await harness.token('technician')
  workshopCOwner = await harness.token('owner', { orgId: workshopC, branchId: null })

  sup = await makePartner('supplier', 'wsup')
  driver = await addMember(sup, 'driver', 'sup_driver')
  const linkId = await activeLink(sup.partnerOrgId, SEED.orgId)
  const vendor = await api('POST', `/partner-links/${linkId}/vendor`, owner, {})
  vendorId = vendor.body.supplierId

  requestId = ulid()
  requestCode = 'NRQ-WSUP-1'
  const memberId = ulid()
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`insert into parts_network_members (id, org_id, code, name, kind, supplier_id) values (${memberId}, ${SEED.orgId}, 'M-WSUP', 'member', 'supplier', ${vendorId})`)
    await tx.execute(sql`insert into parts_network_requests (id, org_id, code, direction, member_id, part_name, part_number, qty, urgency, status)
      values (${requestId}, ${SEED.orgId}, ${requestCode}, 'outgoing', ${memberId}, 'Camry rear pads', 'RP-100', 2, 'normal', 'open')`)
  })
}, 180_000)

afterAll(async () => {
  await harness?.close()
})

describe('comparing a supplier\'s offers', () => {
  it('is empty until the supplier answers', async () => {
    const r = await api('GET', `/parts-network/requests/${requestId}/supplier-offers`, owner)
    expect(r.status).toBe(200)
    expect(r.body.offers).toEqual([])
    expect(r.body.request).toMatchObject({ code: requestCode, qty: 2 })
  })

  it('shows the original and the commercial price, by the request id or its code', async () => {
    const sent = await api('POST', `/partner/supplier/requests/${requestId}/quotes`, sup.token, {
      offers: [
        { condition: 'oem', unitPriceHalalas: 31000, qtyAvailable: 4, deliveryWindow: '2h', warrantyMonths: 12 },
        { condition: 'aftermarket', unitPriceHalalas: 19000, qtyAvailable: 8, deliveryWindow: 'today' },
      ],
    })
    expect(sent.status).toBe(200)
    const r = await api('GET', `/parts-network/requests/${requestCode}/supplier-offers`, owner)
    expect(r.status).toBe(200)
    expect(r.body.offers.map((o: any) => [o.condition, o.unitPriceHalalas, o.status])).toEqual([
      ['aftermarket', 19000, 'sent'],
      ['oem', 31000, 'sent'],
    ])
    // The name is the workshop's own vendor record.
    expect(r.body.offers[0].supplierName).toBeTruthy()
    commercialOffer = r.body.offers[0].id
    oemOffer = r.body.offers[1].id
  })

  it('is a 404 for another workshop and a 403 for a role with no parts-network grant', async () => {
    expect((await api('GET', `/parts-network/requests/${requestId}/supplier-offers`, workshopCOwner)).status).toBe(404)
    expect((await api('GET', `/parts-network/requests/${requestId}/supplier-offers`, technician)).status).toBe(403)
    expect((await api('GET', `/parts-network/requests/${requestId}/supplier-offers`)).status).toBe(401)
  })
})

describe('accepting an offer into a purchase order', () => {
  it('needs approval authority on the network and the right to raise an order', async () => {
    expect((await api('POST', `/parts-network/supplier-offers/${commercialOffer}/accept`, manager, {})).status).toBe(403)
    expect((await api('POST', `/parts-network/supplier-offers/${commercialOffer}/accept`, technician, {})).status).toBe(403)
  })

  it('refuses a price in the body, more than the supplier has, and another workshop\'s offer', async () => {
    expect((await api('POST', `/parts-network/supplier-offers/${commercialOffer}/accept`, owner, { unitPriceHalalas: 1 })).status).toBe(400)
    expect((await api('POST', `/parts-network/supplier-offers/${oemOffer}/accept`, owner, { qty: 5 })).status).toBe(422)
    expect((await api('POST', `/parts-network/supplier-offers/${commercialOffer}/accept`, workshopCOwner, {})).status).toBe(404)
  })

  it('raises a draft order priced from the offer, rejects the sibling and orders the request', async () => {
    const r = await api('POST', `/parts-network/supplier-offers/${commercialOffer}/accept`, owner, { expectedDate: '2030-01-15' })
    expect(r.status).toBe(201)
    // 2 x 190.00 = 380.00 + 15% VAT = 437.00, in halalas.
    expect(r.body.purchaseOrder).toMatchObject({ status: 'draft', totalHalalas: 43700 })
    expect(r.body.rejectedOfferCount).toBe(1)
    poId = r.body.purchaseOrder.id

    const after = await api('GET', `/parts-network/requests/${requestId}/supplier-offers`, owner)
    expect(after.body.request.status).toBe('ordered')
    expect(after.body.offers.map((o: any) => [o.condition, o.status])).toEqual([
      ['aftermarket', 'accepted'],
      ['oem', 'rejected'],
    ])
    const lines = await api('GET', `/procurement/purchase-orders/${poId}/lines`, owner)
    expect(lines.body.rows).toHaveLength(1)
    expect(lines.body.rows[0]).toMatchObject({ qty: 2, unitPriceHalalas: 19000 })
  })

  it('does not accept the same request twice', async () => {
    expect((await api('POST', `/parts-network/supplier-offers/${commercialOffer}/accept`, owner, {})).status).toBe(422)
    expect((await api('POST', `/parts-network/supplier-offers/${oemOffer}/accept`, owner, {})).status).toBe(422)
  })
})

describe('sending the order and tracking its delivery', () => {
  it('is not visible to the supplier, or to the tracking list, while a draft', async () => {
    expect((await api('GET', '/partner/supplier/orders?tab=all', sup.token)).body.orders).toEqual([])
    expect((await api('GET', '/procurement/supplier-deliveries', owner)).body.deliveries).toEqual([])
  })

  it('cannot be sent before it is approved', async () => {
    expect((await api('POST', `/procurement/purchase-orders/${poId}/send`, owner)).status).toBe(422)
  })

  it('is approved by someone other than the raiser, then sent', async () => {
    const approved = await api('POST', `/procurement/purchase-orders/${poId}/approve`, procurement, {})
    expect(approved.status).toBe(200)
    expect((await api('POST', `/procurement/purchase-orders/${poId}/send`, technician)).status).toBe(403)
    const sent = await api('POST', `/procurement/purchase-orders/${poId}/send`, owner)
    expect(sent.status).toBe(200)
    expect(sent.body.purchaseOrder.status).toBe('sent')
    expect((await api('POST', `/procurement/purchase-orders/${poId}/send`, owner)).status).toBe(422)
  })

  it('shows the sent order as awaiting the supplier', async () => {
    const r = await api('GET', '/procurement/supplier-deliveries', owner)
    expect(r.status).toBe(200)
    expect(r.body.counts).toMatchObject({ all: 1, awaiting: 1, delivered: 0 })
    expect(r.body.deliveries[0]).toMatchObject({ purchaseOrderId: poId, stage: 'awaiting', fulfilmentId: null })
  })

  it('follows confirm, dispatch and delivery, with the receiver\'s name as proof', async () => {
    await api('POST', `/partner/supplier/orders/${poId}/confirm`, sup.token, {})
    expect((await api('GET', '/procurement/supplier-deliveries?filter=confirmed', owner)).body.deliveries).toHaveLength(1)

    await api('POST', `/partner/supplier/orders/${poId}/dispatch`, sup.token, { driverMemberId: driver.memberId })
    const road = await api('GET', '/procurement/supplier-deliveries?filter=on_the_road', owner)
    expect(road.body.deliveries[0]).toMatchObject({ stage: 'on_the_road' })
    expect(road.body.deliveries[0].driverName).toBeTruthy()
    expect((await api('GET', '/procurement/supplier-deliveries?filter=delivered', owner)).body.deliveries).toEqual([])

    await api('POST', `/partner/supplier/orders/${poId}/deliver`, driver.token, { receivedByName: 'Khaled', note: 'Left at the desk' })
    const one = await api('GET', `/procurement/purchase-orders/${poId}/fulfilment`, owner)
    expect(one.body.delivery).toMatchObject({ stage: 'delivered', receivedByName: 'Khaled', deliveryNote: 'Left at the desk' })
    expect(one.body.delivery.deliveredAt).toBeTruthy()
  })

  it('keeps another workshop out of the list and the record', async () => {
    expect((await api('GET', '/procurement/supplier-deliveries', workshopCOwner)).body.deliveries).toEqual([])
    expect((await api('GET', `/procurement/purchase-orders/${poId}/fulfilment`, workshopCOwner)).status).toBe(404)
    expect((await api('GET', '/procurement/supplier-deliveries', technician)).status).toBe(403)
  })

  it('an order with no partner supplier has no delivery record', async () => {
    const plain = ulid()
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`insert into purchase_orders (id, org_id, code, supplier_name, status, subtotal_halalas, tax_halalas, total_halalas)
        values (${plain}, ${SEED.orgId}, 'PO-WSUP-PLAIN', 'Walk-in vendor', 'sent', 1000, 150, 1150)`),
    )
    const r = await api('GET', `/procurement/purchase-orders/${plain}/fulfilment`, owner)
    expect(r.status).toBe(200)
    expect(r.body.delivery).toBeNull()
  })
})

describe('supplier invoices against the order and the receipt', () => {
  let invoiceId = ''

  it('lists nothing while the supplier has not invoiced', async () => {
    const r = await api('GET', '/procurement/supplier-invoices', owner)
    expect(r.status).toBe(200)
    expect(r.body.invoices).toEqual([])
  })

  it('lists an issued invoice as not yet received against, then matched once the goods are received', async () => {
    const made = await api('POST', '/partner/supplier/finance/invoices', sup.token, { purchaseOrderId: poId, termDays: 30 })
    expect(made.status).toBe(201)
    invoiceId = made.body.invoice.id

    const before = await api('GET', '/procurement/supplier-invoices', owner)
    expect(before.body.invoices).toHaveLength(1)
    expect(before.body.invoices[0]).toMatchObject({
      purchaseOrderId: poId,
      subtotalHalalas: 38000,
      totalHalalas: 43700,
      outstandingHalalas: 43700,
      match: 'not_received',
      zatcaStatus: 'not_submitted',
    })
    expect(before.body.counts).toMatchObject({ all: 1, to_review: 1, unpaid: 1, paid: 0 })

    const lines = await api('GET', `/procurement/purchase-orders/${poId}/lines`, owner)
    const received = await api(
      'POST',
      `/procurement/purchase-orders/${poId}/receive`,
      owner,
      { lines: [{ lineId: lines.body.rows[0]._id, qty: 2 }] },
      { 'idempotency-key': `wsup-receipt-${ulid()}` },
    )
    expect(received.status, JSON.stringify(received.body)).toBeLessThan(300)

    const after = await api('GET', '/procurement/supplier-invoices?filter=to_review', owner)
    expect(after.body.invoices).toEqual([])
    const all = await api('GET', '/procurement/supplier-invoices', owner)
    expect(all.body.invoices[0]).toMatchObject({ match: 'matched', receivedValueHalalas: 38000, orderSubtotalHalalas: 38000 })
  })

  it('reads one invoice with its order lines, payments and delivery proof', async () => {
    const today = new Date().toISOString().slice(0, 10)
    await api('POST', `/partner/supplier/finance/invoices/${invoiceId}/payments`, sup.token, { amountHalalas: 10000, receivedOn: today, method: 'bank_transfer', reference: 'TRF-9' })
    const r = await api('GET', `/procurement/supplier-invoices/${invoiceId}`, owner)
    expect(r.status).toBe(200)
    expect(r.body.invoice).toMatchObject({ status: 'partially_paid', paidHalalas: 10000, outstandingHalalas: 33700 })
    expect(r.body.lines[0]).toMatchObject({ orderedQty: 2, receivedQty: 2, unitPriceHalalas: 19000 })
    expect(r.body.payments).toEqual([{ id: expect.any(String), amountHalalas: 10000, receivedOn: today, method: 'bank_transfer', reference: 'TRF-9' }])
    expect(r.body.delivery).toMatchObject({ stage: 'delivered', receivedByName: 'Khaled' })
    expect(r.body.supplierBill).toBeNull()
  })

  it('is a 404 for another workshop and a 403 without the procurement grant', async () => {
    expect((await api('GET', `/procurement/supplier-invoices/${invoiceId}`, workshopCOwner)).status).toBe(404)
    expect((await api('GET', '/procurement/supplier-invoices', workshopCOwner)).body.invoices).toEqual([])
    expect((await api('GET', `/procurement/supplier-invoices/${invoiceId}`, technician)).status).toBe(403)
  })

  it('lists a voided invoice as void, counted as neither unpaid nor to review', async () => {
    await withAuthPlane(harness.handle.db, (tx) => tx.execute(sql`update supplier_invoices set status = 'void', void_reason = 'test', voided_at = now() where id = ${invoiceId}`))
    const r = await api('GET', '/procurement/supplier-invoices', owner)
    expect(r.body.invoices.map((i: any) => i.status)).toEqual(['void'])
    expect(r.body.counts).toMatchObject({ unpaid: 0, to_review: 0 })
  })
})
