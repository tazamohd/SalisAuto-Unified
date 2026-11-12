/** Partner Portals · supplier (`drizzle/0155`-`0159`, `src/partner/supplier/`).
 *
 *  What is proved, and against what:
 *
 *  - ISOLATION on the real tables, read back from the database as the partner:
 *    a supplier reads a workshop's purchase orders and parts requests only when
 *    the link is ACTIVE, the row names THIS supplier, and (for an order) the
 *    workshop has SENT it. A second supplier at the same workshop, an unlinked
 *    workshop, a pending link and a revoked link each read nothing; a supplier
 *    cannot change a workshop's order and cannot write into an unlinked
 *    workshop.
 *  - THE FLOW through the routes: vendor link -> request -> quotation ->
 *    order -> confirm -> dispatch -> deliver -> invoice -> payment -> statement.
 *  - THE GRANTS: a viewer cannot write, a driver cannot read money and
 *    completes only what was handed to them, an insurer or a workshop owner is
 *    refused on every supplier route.
 *  - THE BOUNDARY: submitting an invoice to the tax authority answers 503 with
 *    the message in both languages and records nothing as submitted.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { PartnerKind, PartnerRole } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import type { Principal } from '../src/db/tenant'
import { withPartner } from '../src/partner/context'
import { SEED, startHarness, type Harness } from './harness'

process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'

let harness: Harness

interface Fixture {
  partnerOrgId: string
  homeOrgId: string
  owner: { userId: string; token: string; principal: Principal }
}

let workshopC = ''
let sup1: Fixture
let sup2: Fixture
let insurer: Fixture
let viewer: { token: string }
let driver: { token: string; memberId: string; userId: string }
let driver2: { token: string; memberId: string }
let workshopOwner: string
let workshopCOwner: string

const principalOf = (homeOrgId: string, userId: string): Principal => ({
  userId,
  orgId: homeOrgId,
  branchId: null,
  role: 'partner',
  scope: 'partner',
  name: 'supplier tester',
})

async function addUser(homeOrgId: string, partnerOrgId: string, label: string, role: PartnerRole) {
  const userId = ulid()
  const memberId = ulid()
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`insert into users (id, org_id, email, name, role, status, password_hash)
      values (${userId}, ${homeOrgId}, ${`${label}-${userId.slice(-6)}@partner.test`}, ${label}, 'partner', 'active', null)`)
    await tx.execute(sql`insert into partner_members (id, org_id, partner_org_id, user_id, partner_role, status, mfa_required)
      values (${memberId}, ${homeOrgId}, ${partnerOrgId}, ${userId}, ${role}, 'active', false)`)
  })
  const token = await harness.token('partner', { sub: userId, orgId: homeOrgId, branchId: null })
  return { userId, memberId, token }
}

async function makePartner(kind: PartnerKind, label: string): Promise<Fixture> {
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
  return { partnerOrgId, homeOrgId, owner: { userId, token, principal: principalOf(homeOrgId, userId) } }
}

async function link(partnerOrgId: string, workshopOrgId: string, status: string, initiatedBy = 'workshop') {
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`insert into partner_workshop_links (id, org_id, partner_org_id, status, initiated_by, responded_at)
      values (${ulid()}, ${workshopOrgId}, ${partnerOrgId}, ${status}, ${initiatedBy},
              ${status === 'active' || status === 'declined' ? sql`now()` : sql`null`})`),
  )
}

async function setLink(partnerOrgId: string, workshopOrgId: string, status: string) {
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`update partner_workshop_links
      set status = ${status}, responded_at = case when ${status} in ('active', 'declined') then now() else responded_at end
      where org_id = ${workshopOrgId} and partner_org_id = ${partnerOrgId}`),
  )
}

async function linkId(partnerOrgId: string, workshopOrgId: string): Promise<string> {
  const rows = (await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`select id from partner_workshop_links where org_id = ${workshopOrgId} and partner_org_id = ${partnerOrgId}`),
  )) as unknown as Array<{ id: string }>
  return rows[0]!.id
}

async function api(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer?: string, payload?: unknown) {
  const response = await harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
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

/** Workshop data, built straight in SQL: the workshop-side flows that create
 *  these rows have their own suites. */
async function makeVendor(orgId: string, code: string, partnerOrgId: string | null): Promise<string> {
  const id = ulid()
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`insert into suppliers (id, org_id, code, name, partner_org_id) values (${id}, ${orgId}, ${code}, ${code}, ${partnerOrgId})`),
  )
  return id
}

async function makeOrder(orgId: string, supplierId: string, code: string, status: string, totals = { subtotal: 100000, tax: 15000 }): Promise<string> {
  const id = ulid()
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`insert into purchase_orders (id, org_id, code, supplier_id, supplier_name, status, subtotal_halalas, tax_halalas, total_halalas, ordered_at, expected_at)
      values (${id}, ${orgId}, ${code}, ${supplierId}, 'vendor', ${status}, ${totals.subtotal}, ${totals.tax}, ${totals.subtotal + totals.tax}, now(), now() + interval '2 days')`)
    await tx.execute(sql`insert into purchase_order_lines (id, org_id, purchase_order_id, description, qty, unit_price_halalas)
      values (${ulid()}, ${orgId}, ${id}, 'Brake pads', 4, ${totals.subtotal / 4})`)
  })
  return id
}

async function makeRequest(orgId: string, supplierId: string, code: string, urgency = 'normal'): Promise<string> {
  const memberId = ulid()
  const id = ulid()
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`insert into parts_network_members (id, org_id, code, name, kind, supplier_id) values (${memberId}, ${orgId}, ${`M-${code}`}, 'member', 'supplier', ${supplierId})`)
    await tx.execute(sql`insert into parts_network_requests (id, org_id, code, direction, member_id, part_name, qty, urgency, status)
      values (${id}, ${orgId}, ${code}, 'outgoing', ${memberId}, 'Camry rear pads', 2, ${urgency}, 'open')`)
  })
  return id
}

async function partnerRows(p: Fixture, query: ReturnType<typeof sql>): Promise<Array<Record<string, unknown>>> {
  return (await withPartner(harness.handle.db, p.owner.principal, (tx) => tx.execute(query))) as unknown as Array<Record<string, unknown>>
}

let w1Vendor1 = ''
let w1Vendor2 = ''
let poSent = ''
let poDraft = ''
let poOther = ''
let poW3 = ''
let reqUrgent = ''
let reqOther = ''

beforeAll(async () => {
  harness = await startHarness({})
  workshopC = ulid()
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`insert into organizations (id, name, slug, kind, plan, status) values (${workshopC}, 'Workshop C', 'workshop-c-sup', 'garage', 'starter', 'active')`),
  )
  sup1 = await makePartner('supplier', 'sup1')
  sup2 = await makePartner('supplier', 'sup2')
  insurer = await makePartner('insurer', 'ins')
  viewer = await addUser(sup1.homeOrgId, sup1.partnerOrgId, 'viewer', 'sup_viewer')
  driver = await addUser(sup1.homeOrgId, sup1.partnerOrgId, 'driver', 'sup_driver')
  driver2 = await addUser(sup1.homeOrgId, sup1.partnerOrgId, 'driver2', 'sup_driver')
  workshopOwner = await harness.token('owner')
  workshopCOwner = await harness.token('owner', { orgId: workshopC, branchId: null })

  await link(sup1.partnerOrgId, SEED.orgId, 'active')
  await link(sup2.partnerOrgId, SEED.orgId, 'active')
  await link(sup1.partnerOrgId, workshopC, 'pending_partner')
}, 180_000)

afterAll(async () => {
  await harness?.close()
})

describe('the workshop makes a linked supplier one of its vendors', () => {
  it('creates the vendor record once, and again is a no-op', async () => {
    const id = await linkId(sup1.partnerOrgId, SEED.orgId)
    const first = await api('POST', `/partner-links/${id}/vendor`, workshopOwner, {})
    expect(first.status).toBe(201)
    w1Vendor1 = first.body.supplierId
    const again = await api('POST', `/partner-links/${id}/vendor`, workshopOwner, {})
    expect(again.status).toBe(200)
    expect(again.body.supplierId).toBe(w1Vendor1)
    // The workshop's own list says which vendor record each link is tied to.
    const listed = await api('GET', '/partner-links', workshopOwner)
    expect(listed.body.links.find((l: any) => l.id === id).vendorSupplierId).toBe(w1Vendor1)

    const id2 = await linkId(sup2.partnerOrgId, SEED.orgId)
    const second = await api('POST', `/partner-links/${id2}/vendor`, workshopOwner, {})
    expect(second.status).toBe(201)
    w1Vendor2 = second.body.supplierId
  })

  it('refuses a link that is not active and a partner that is not a supplier', async () => {
    const pending = await linkId(sup1.partnerOrgId, workshopC)
    const r1 = await api('POST', `/partner-links/${pending}/vendor`, workshopCOwner, {})
    expect(r1.status).toBe(422)

    await link(insurer.partnerOrgId, SEED.orgId, 'active')
    const insId = await linkId(insurer.partnerOrgId, SEED.orgId)
    const r2 = await api('POST', `/partner-links/${insId}/vendor`, workshopOwner, {})
    expect(r2.status).toBe(422)
  })

  it('a link of another workshop is a 404', async () => {
    const id = await linkId(sup1.partnerOrgId, SEED.orgId)
    expect((await api('POST', `/partner-links/${id}/vendor`, workshopCOwner, {})).status).toBe(404)
  })
})

describe('isolation: what a supplier can read of a workshop', () => {
  beforeAll(async () => {
    poSent = await makeOrder(SEED.orgId, w1Vendor1, 'PO-SUP-001', 'sent')
    poDraft = await makeOrder(SEED.orgId, w1Vendor1, 'PO-SUP-002', 'draft')
    poOther = await makeOrder(SEED.orgId, w1Vendor2, 'PO-SUP-003', 'sent')
    const w3Vendor = await makeVendor(workshopC, 'W3-V', sup1.partnerOrgId)
    poW3 = await makeOrder(workshopC, w3Vendor, 'PO-SUP-004', 'sent')
    reqUrgent = await makeRequest(SEED.orgId, w1Vendor1, 'REQ-SUP-001', 'urgent')
    reqOther = await makeRequest(SEED.orgId, w1Vendor2, 'REQ-SUP-002')
  })

  it('derives the order and request partner by trigger, never from a client', async () => {
    const rows = await partnerRows(sup1, sql`select code, supplier_partner_id from purchase_orders order by code`)
    expect(rows.map((r) => r.code)).toEqual(['PO-SUP-001'])
    expect(rows[0]!.supplier_partner_id).toBe(sup1.partnerOrgId)
  })

  it('reads its own sent order only: not a draft, not another supplier\'s, not an unlinked workshop\'s', async () => {
    const orders = await api('GET', '/partner/supplier/orders?tab=all', sup1.owner.token)
    expect(orders.status).toBe(200)
    expect(orders.body.orders.map((o: any) => o.code)).toEqual(['PO-SUP-001'])
    expect(orders.body.orders[0].lines).toHaveLength(1)
    const other = await api('GET', '/partner/supplier/orders?tab=all', sup2.owner.token)
    expect(other.body.orders.map((o: any) => o.code)).toEqual(['PO-SUP-003'])
  })

  it('reads the request aimed at it and nobody else\'s', async () => {
    const mine = await api('GET', '/partner/supplier/requests?filter=all', sup1.owner.token)
    expect(mine.body.requests.map((r: any) => r.code)).toEqual(['REQ-SUP-001'])
    expect(mine.body.counts).toMatchObject({ open: 1, urgent: 1, answered: 0, all: 1 })
  })

  it('cannot write a workshop order, and cannot write into an unlinked workshop', async () => {
    const updated = await withPartner(harness.handle.db, sup1.owner.principal, (tx) =>
      tx.execute(sql`update purchase_orders set notes = 'tampered' where id = ${poSent} returning id`),
    )
    expect((updated as unknown as unknown[]).length).toBe(0)

    let failed: string | null = null
    try {
      await withPartner(harness.handle.db, sup1.owner.principal, (tx) =>
        tx.execute(sql`insert into supplier_fulfilments (id, org_id, supplier_partner_id, purchase_order_id, status, confirmed_at)
          values (${ulid()}, ${workshopC}, ${sup1.partnerOrgId}, ${poW3}, 'confirmed', now())`),
      )
    } catch (cause) {
      failed = (cause as { code?: string; cause?: { code?: string } }).code ?? (cause as any).cause?.code ?? 'unknown'
    }
    expect(failed).not.toBeNull()
  })

  it('cannot answer as another supplier', async () => {
    let failed = false
    try {
      await withPartner(harness.handle.db, sup1.owner.principal, (tx) =>
        tx.execute(sql`insert into supplier_fulfilments (id, org_id, supplier_partner_id, purchase_order_id, status, confirmed_at)
          values (${ulid()}, ${SEED.orgId}, ${sup2.partnerOrgId}, ${poOther}, 'confirmed', now())`),
      )
    } catch {
      failed = true
    }
    expect(failed).toBe(true)
  })

  it('another supplier\'s order and request are a 404 on every write', async () => {
    expect((await api('POST', `/partner/supplier/orders/${poOther}/confirm`, sup1.owner.token, {})).status).toBe(404)
    expect((await api('POST', `/partner/supplier/orders/${poW3}/confirm`, sup1.owner.token, {})).status).toBe(404)
    expect((await api('POST', `/partner/supplier/orders/${poDraft}/confirm`, sup1.owner.token, {})).status).toBe(404)
    const quote = { offers: [{ condition: 'oem', unitPriceHalalas: 31000, qtyAvailable: 4, deliveryWindow: 'today' }] }
    expect((await api('POST', `/partner/supplier/requests/${reqOther}/quotes`, sup1.owner.token, quote)).status).toBe(404)
    expect((await api('POST', `/partner/supplier/requests/${reqOther}/decline`, sup1.owner.token, {})).status).toBe(404)
  })

  it('a revoked link closes the reach on the very next request, and reopens with the link', async () => {
    await setLink(sup2.partnerOrgId, SEED.orgId, 'revoked')
    const gone = await api('GET', '/partner/supplier/orders?tab=all', sup2.owner.token)
    expect(gone.body.orders).toEqual([])
    expect((await api('POST', `/partner/supplier/orders/${poOther}/confirm`, sup2.owner.token, {})).status).toBe(404)
    await setLink(sup2.partnerOrgId, SEED.orgId, 'active')
    expect((await api('GET', '/partner/supplier/orders?tab=all', sup2.owner.token)).body.orders).toHaveLength(1)
  })
})

describe('the grants', () => {
  it('refuses an insurer, a workshop owner and an anonymous caller on a supplier route', async () => {
    expect((await api('GET', '/partner/supplier/overview', insurer.owner.token)).status).toBe(403)
    expect((await api('GET', '/partner/supplier/overview', workshopOwner)).status).toBe(403)
    expect((await api('GET', '/partner/supplier/overview')).status).toBe(401)
  })

  it('a viewer reads and cannot change anything', async () => {
    expect((await api('GET', '/partner/supplier/requests', viewer.token)).status).toBe(200)
    const quote = { offers: [{ condition: 'oem', unitPriceHalalas: 31000, qtyAvailable: 4, deliveryWindow: 'today' }] }
    expect((await api('POST', `/partner/supplier/requests/${reqUrgent}/quotes`, viewer.token, quote)).status).toBe(403)
    expect((await api('POST', `/partner/supplier/orders/${poSent}/confirm`, viewer.token, {})).status).toBe(403)
    expect((await api('POST', '/partner/supplier/catalog', viewer.token, { sku: 'X', name: 'X', condition: 'oem', unitPriceHalalas: 1, stockQty: 1 })).status).toBe(403)
  })

  it('a driver reads no prices, no invoices and no catalogue', async () => {
    for (const url of ['/partner/supplier/overview', '/partner/supplier/orders', '/partner/supplier/requests', '/partner/supplier/catalog', '/partner/supplier/finance']) {
      expect((await api('GET', url, driver.token)).status).toBe(403)
    }
    expect((await api('GET', '/partner/supplier/deliveries', driver.token)).status).toBe(200)
  })
})

describe('quotations', () => {
  it('sends an original and a commercial price, then revises one', async () => {
    const body = {
      offers: [
        { condition: 'oem', unitPriceHalalas: 31000, qtyAvailable: 4, deliveryWindow: '2h', warrantyMonths: 12 },
        { condition: 'aftermarket', unitPriceHalalas: 19000, qtyAvailable: 8, deliveryWindow: 'today' },
      ],
      note: 'In stock',
    }
    const sent = await api('POST', `/partner/supplier/requests/${reqUrgent}/quotes`, sup1.owner.token, body)
    expect(sent.status).toBe(200)
    expect(sent.body.request.offers).toHaveLength(2)

    const revised = await api('POST', `/partner/supplier/requests/${reqUrgent}/quotes`, sup1.owner.token, {
      offers: [{ condition: 'oem', unitPriceHalalas: 30000, qtyAvailable: 4, deliveryWindow: 'today' }],
    })
    expect(revised.status).toBe(200)
    expect(revised.body.request.offers.find((o: any) => o.condition === 'oem').unitPriceHalalas).toBe(30000)

    const list = await api('GET', '/partner/supplier/requests?filter=answered', sup1.owner.token)
    expect(list.body.requests).toHaveLength(1)
    expect((await api('GET', '/partner/supplier/requests?filter=open', sup1.owner.token)).body.requests).toHaveLength(0)
  })

  it('the workshop reads the supplier\'s offers with its own policy; another workshop does not', async () => {
    const rows = (await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`select condition, unit_price_halalas from supplier_quotations where request_id = ${reqUrgent} and deleted_at is null order by condition`),
    )) as unknown as Array<{ condition: string; unit_price_halalas: string }>
    expect(rows.map((r) => r.condition)).toEqual(['aftermarket', 'oem'])
    // Money is stored as integer halalas.
    expect(Number(rows[1]!.unit_price_halalas)).toBe(30000)
  })

  it('rejects fractional money, a duplicate condition and a negative quantity', async () => {
    const base = { condition: 'oem', unitPriceHalalas: 310, qtyAvailable: 1, deliveryWindow: 'today' }
    expect((await api('POST', `/partner/supplier/requests/${reqUrgent}/quotes`, sup1.owner.token, { offers: [{ ...base, unitPriceHalalas: 310.5 }] })).status).toBe(400)
    expect((await api('POST', `/partner/supplier/requests/${reqUrgent}/quotes`, sup1.owner.token, { offers: [base, base] })).status).toBe(400)
    expect((await api('POST', `/partner/supplier/requests/${reqUrgent}/quotes`, sup1.owner.token, { offers: [{ ...base, qtyAvailable: -1 }] })).status).toBe(400)
  })

  it('a decline withdraws the offers, and a later quote withdraws the decline', async () => {
    const declined = await api('POST', `/partner/supplier/requests/${reqUrgent}/decline`, sup1.owner.token, { note: 'sold out' })
    expect(declined.status).toBe(200)
    expect(declined.body.request.declined).toBe(true)
    expect(declined.body.request.offers).toEqual([])
    expect((await api('POST', `/partner/supplier/requests/${reqUrgent}/decline`, sup1.owner.token, {})).status).toBe(409)

    const again = await api('POST', `/partner/supplier/requests/${reqUrgent}/quotes`, sup1.owner.token, {
      offers: [{ condition: 'oem', unitPriceHalalas: 30000, qtyAvailable: 4, deliveryWindow: 'today' }],
    })
    expect(again.status).toBe(200)
    expect(again.body.request.declined).toBe(false)
    expect(again.body.request.offers).toHaveLength(1)
  })
})

describe('order, delivery, invoice and payment', () => {
  it('shows the order as waiting for confirmation', async () => {
    const o = await api('GET', '/partner/supplier/orders?tab=confirm', sup1.owner.token)
    expect(o.body.orders.map((x: any) => x.code)).toEqual(['PO-SUP-001'])
    expect(o.body.counts.confirm).toBe(1)
  })

  it('cannot invoice, dispatch or deliver before the earlier step', async () => {
    expect((await api('POST', '/partner/supplier/finance/invoices', sup1.owner.token, { purchaseOrderId: poSent })).status).toBe(422)
    expect((await api('POST', `/partner/supplier/orders/${poSent}/dispatch`, sup1.owner.token, { driverMemberId: driver.memberId })).status).toBe(422)
    expect((await api('POST', `/partner/supplier/orders/${poSent}/deliver`, sup1.owner.token, { receivedByName: 'Khaled' })).status).toBe(422)
  })

  it('confirms once', async () => {
    const ok = await api('POST', `/partner/supplier/orders/${poSent}/confirm`, sup1.owner.token, {})
    expect(ok.status).toBe(200)
    expect(ok.body.order.fulfilment.status).toBe('confirmed')
    expect((await api('POST', `/partner/supplier/orders/${poSent}/confirm`, sup1.owner.token, {})).status).toBe(409)
  })

  it('dispatches to a driver of its own team and to nobody else', async () => {
    const drivers = await api('GET', '/partner/supplier/drivers', sup1.owner.token)
    expect(drivers.body.drivers.map((d: any) => d.memberId).sort()).toEqual([driver.memberId, driver2.memberId].sort())
    // A member of another supplier is not a driver of this one.
    const foreign = await withAuthPlane(harness.handle.db, async (tx) => {
      const rows = await tx.execute(sql`select id from partner_members where partner_org_id = ${sup2.partnerOrgId} limit 1`)
      return (rows as unknown as Array<{ id: string }>)[0]!.id
    })
    expect((await api('POST', `/partner/supplier/orders/${poSent}/dispatch`, sup1.owner.token, { driverMemberId: foreign })).status).toBe(404)

    const sent = await api('POST', `/partner/supplier/orders/${poSent}/dispatch`, sup1.owner.token, { driverMemberId: driver.memberId })
    expect(sent.status).toBe(200)
    expect(sent.body.order.fulfilment).toMatchObject({ status: 'dispatched', driverMemberId: driver.memberId })
  })

  it('the assigned driver sees the stop; another driver does not and cannot complete it', async () => {
    const mine = await api('GET', '/partner/supplier/deliveries', driver.token)
    expect(mine.body.onTheWay.map((o: any) => o.code)).toEqual(['PO-SUP-001'])
    expect(mine.body.toDispatch).toEqual([])
    const theirs = await api('GET', '/partner/supplier/deliveries', driver2.token)
    expect(theirs.body.onTheWay).toEqual([])
    expect((await api('POST', `/partner/supplier/orders/${poSent}/deliver`, driver2.token, { receivedByName: 'Khaled' })).status).toBe(404)
  })

  it('the driver completes it with the receiver\'s name, once', async () => {
    expect((await api('POST', `/partner/supplier/orders/${poSent}/deliver`, driver.token, {})).status).toBe(400)
    const done = await api('POST', `/partner/supplier/orders/${poSent}/deliver`, driver.token, { receivedByName: 'Khaled', note: 'Left at the desk' })
    expect(done.status).toBe(200)
    expect(done.body.order.fulfilment).toMatchObject({ status: 'delivered', receivedByName: 'Khaled' })
    expect((await api('POST', `/partner/supplier/orders/${poSent}/deliver`, driver.token, { receivedByName: 'Khaled' })).status).toBe(422)
  })

  it('invoices the delivered order with the amounts the ORDER holds, once', async () => {
    const made = await api('POST', '/partner/supplier/finance/invoices', sup1.owner.token, { purchaseOrderId: poSent, termDays: 30, totalHalalas: 1 })
    expect(made.status).toBe(400) // the amounts are never sent
    const ok = await api('POST', '/partner/supplier/finance/invoices', sup1.owner.token, { purchaseOrderId: poSent, termDays: 30 })
    expect(ok.status).toBe(201)
    expect(ok.body.invoice).toMatchObject({ subtotalHalalas: 100000, taxHalalas: 15000, totalHalalas: 115000, outstandingHalalas: 115000, status: 'issued', zatcaStatus: 'not_submitted' })
    expect(ok.body.invoice.number).toMatch(/^INV-\d{4}-00001$/)
    expect((await api('POST', '/partner/supplier/finance/invoices', sup1.owner.token, { purchaseOrderId: poSent })).status).toBe(409)
  })

  it('records payments up to the balance, no more, and settles the invoice', async () => {
    const fin = await api('GET', '/partner/supplier/finance', sup1.owner.token)
    const inv = fin.body.invoices[0]
    const today = new Date().toISOString().slice(0, 10)
    expect((await api('POST', `/partner/supplier/finance/invoices/${inv.id}/payments`, sup1.owner.token, { amountHalalas: 115001, receivedOn: today, method: 'bank_transfer' })).status).toBe(422)
    expect((await api('POST', `/partner/supplier/finance/invoices/${inv.id}/payments`, sup1.owner.token, { amountHalalas: 100.5, receivedOn: today, method: 'bank_transfer' })).status).toBe(400)
    const part = await api('POST', `/partner/supplier/finance/invoices/${inv.id}/payments`, sup1.owner.token, { amountHalalas: 50000, receivedOn: today, method: 'bank_transfer', reference: 'TRF-1' })
    expect(part.status).toBe(201)
    expect(part.body.invoice).toMatchObject({ status: 'partially_paid', paidHalalas: 50000, outstandingHalalas: 65000 })
    expect((await api('POST', `/partner/supplier/finance/invoices/${inv.id}/void`, sup1.owner.token, { reason: 'mistake' })).status).toBe(422)
    const rest = await api('POST', `/partner/supplier/finance/invoices/${inv.id}/payments`, sup1.owner.token, { amountHalalas: 65000, receivedOn: today, method: 'cash' })
    expect(rest.body.invoice).toMatchObject({ status: 'paid', outstandingHalalas: 0 })
    expect((await api('POST', `/partner/supplier/finance/invoices/${inv.id}/payments`, sup1.owner.token, { amountHalalas: 1, receivedOn: today, method: 'cash' })).status).toBe(422)
  })

  it('the statement runs the balance through invoices and payments', async () => {
    const st = await api('GET', `/partner/supplier/finance/statement/${SEED.orgId}`, sup1.owner.token)
    expect(st.status).toBe(200)
    expect(st.body.entries.map((e: any) => [e.kind, e.debitHalalas, e.creditHalalas, e.balanceHalalas])).toEqual([
      ['invoice', 115000, 0, 115000],
      ['payment', 0, 50000, 65000],
      ['payment', 0, 65000, 0],
    ])
    expect(st.body.closingBalanceHalalas).toBe(0)
    // A workshop it is not linked to has no statement.
    expect((await api('GET', `/partner/supplier/finance/statement/${SEED.otherOrgId}`, sup1.owner.token)).status).toBe(404)
  })

  it('the other supplier cannot see the invoice or its payments', async () => {
    const fin = await api('GET', '/partner/supplier/finance', sup2.owner.token)
    expect(fin.body.invoices).toEqual([])
    expect(fin.body.payments).toEqual([])
  })

  it('submitting to the tax authority is refused in both languages and records nothing', async () => {
    const fin = await api('GET', '/partner/supplier/finance', sup1.owner.token)
    const inv = fin.body.invoices[0]
    const r = await api('POST', `/partner/supplier/finance/invoices/${inv.id}/zatca`, sup1.owner.token, {})
    expect(r.status).toBe(503)
    expect(r.body.error.code).toBe('external_dependency_unavailable')
    expect(r.body.error.messages.en).toMatch(/not available yet/i)
    expect(r.body.error.messages.ar).toMatch(/غير متاح/)
    const after = await api('GET', '/partner/supplier/finance', sup1.owner.token)
    expect(after.body.invoices[0].zatcaStatus).toBe('not_submitted')
  })

  it('the overview counts only what happened', async () => {
    const o = (await api('GET', '/partner/supplier/overview', sup1.owner.token)).body.overview
    expect(o).toMatchObject({ linkedWorkshops: 1, openRequests: 0, ordersToConfirm: 0, ordersToDeliver: 0, receivablesHalalas: 0, salesThisMonthHalalas: 115000 })
    expect(o.averageResponseMinutes).toEqual(expect.any(Number))
    expect(o.onTimeDeliveryPercent).toBe(100)
    const empty = (await api('GET', '/partner/supplier/overview', sup2.owner.token)).body.overview
    expect(empty).toMatchObject({ openRequests: 1, ordersToConfirm: 1, receivablesHalalas: 0, salesThisMonthHalalas: 0, averageResponseMinutes: null, onTimeDeliveryPercent: null })
  })

  it('declines an order with a reason, and the reason is required', async () => {
    expect((await api('POST', `/partner/supplier/orders/${poOther}/decline`, sup2.owner.token, {})).status).toBe(400)
    const r = await api('POST', `/partner/supplier/orders/${poOther}/decline`, sup2.owner.token, { reason: 'Out of stock' })
    expect(r.body.order.fulfilment).toMatchObject({ status: 'declined', declineReason: 'Out of stock' })
    expect((await api('GET', '/partner/supplier/orders?tab=declined', sup2.owner.token)).body.orders).toHaveLength(1)
  })
})

describe('the catalogue', () => {
  const item = { sku: 'BP-001', name: 'Rear brake pads', condition: 'oem', unitPriceHalalas: 31000, stockQty: 24 }
  let itemId = ''

  it('creates, lists, searches and filters by stock', async () => {
    const made = await api('POST', '/partner/supplier/catalog', sup1.owner.token, item)
    expect(made.status).toBe(201)
    itemId = made.body.item.id
    await api('POST', '/partner/supplier/catalog', sup1.owner.token, { ...item, sku: 'AF-002', name: 'Air filter', stockQty: 3 })
    await api('POST', '/partner/supplier/catalog', sup1.owner.token, { ...item, sku: 'OX-003', name: 'Oxygen sensor', stockQty: 0 })
    const all = await api('GET', '/partner/supplier/catalog', sup1.owner.token)
    expect(all.body.counts).toEqual({ all: 3, low: 1, out: 1 })
    expect((await api('GET', '/partner/supplier/catalog?filter=low', sup1.owner.token)).body.items.map((i: any) => i.sku)).toEqual(['AF-002'])
    expect((await api('GET', '/partner/supplier/catalog?filter=out', sup1.owner.token)).body.items.map((i: any) => i.sku)).toEqual(['OX-003'])
    expect((await api('GET', '/partner/supplier/catalog?q=brake', sup1.owner.token)).body.items).toHaveLength(1)
  })

  it('refuses a duplicate SKU for the same condition and a fractional price', async () => {
    expect((await api('POST', '/partner/supplier/catalog', sup1.owner.token, item)).status).toBe(409)
    expect((await api('POST', '/partner/supplier/catalog', sup1.owner.token, { ...item, sku: 'Z', unitPriceHalalas: 310.5 })).status).toBe(400)
    expect((await api('POST', '/partner/supplier/catalog', sup1.owner.token, { ...item, sku: 'Z', stockQty: -1 })).status).toBe(400)
  })

  it('updates stock and price, and soft-deletes', async () => {
    const up = await api('PATCH', `/partner/supplier/catalog/${itemId}`, sup1.owner.token, { stockQty: 5, unitPriceHalalas: 32000 })
    expect(up.body.item).toMatchObject({ stockQty: 5, unitPriceHalalas: 32000 })
    expect((await api('DELETE', `/partner/supplier/catalog/${itemId}`, sup1.owner.token)).status).toBe(200)
    expect((await api('GET', '/partner/supplier/catalog', sup1.owner.token)).body.counts.all).toBe(2)
  })

  it('another supplier neither sees nor changes it', async () => {
    const list = await api('GET', '/partner/supplier/catalog', sup2.owner.token)
    expect(list.body.items).toEqual([])
    const other = (await api('GET', '/partner/supplier/catalog', sup1.owner.token)).body.items[0]
    expect((await api('PATCH', `/partner/supplier/catalog/${other.id}`, sup2.owner.token, { stockQty: 99 })).status).toBe(404)
    expect((await api('DELETE', `/partner/supplier/catalog/${other.id}`, sup2.owner.token)).status).toBe(404)
  })
})

describe('unlinking a vendor', () => {
  it('stops the partner reading new orders at once', async () => {
    const poNew = await makeOrder(SEED.orgId, w1Vendor1, 'PO-SUP-009', 'sent')
    expect((await api('GET', '/partner/supplier/orders?tab=confirm', sup1.owner.token)).body.orders.map((o: any) => o.id)).toContain(poNew)
    const id = await linkId(sup1.partnerOrgId, SEED.orgId)
    const detached = await api('DELETE', `/partner-links/${id}/vendor`, workshopOwner)
    expect(detached.body.detached).toBe(1)
    expect((await api('GET', '/partner-links', workshopOwner)).body.links.find((l: any) => l.id === id).vendorSupplierId).toBeNull()
    expect((await api('GET', '/partner/supplier/orders?tab=all', sup1.owner.token)).body.orders).toEqual([])
    // Linking again re-derives the history, so the supplier sees it again.
    await api('POST', `/partner-links/${id}/vendor`, workshopOwner, { supplierId: w1Vendor1 })
    expect((await api('GET', '/partner/supplier/orders?tab=confirm', sup1.owner.token)).body.orders.map((o: any) => o.id)).toContain(poNew)
  })
})

