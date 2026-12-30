/** The fleet payer flow (C5) end to end at the HTTP boundary: the portal
 *  (service requests, walk-ins, approvals, terms, pickup code, statements,
 *  disputes, payment notices), the desk (check-in, release with the pickup
 *  code and the finance override, billing, statements, notices), and the
 *  fleet payer strategy (auto-approval off by default, never on a supplement;
 *  rework never billed). Every portal read is the caller's own fleet: another
 *  fleet's id answers 404. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { ulid } from 'ulid'
import { QC_ITEM_KEYS, type EstimateVersion } from '@salis/contract'
import { insertUser, presetOrgDecisions, principalId, startHarness, SEED, type Harness } from './harness'
import { recordBefore } from './stage-records'
import { withTenant, type Principal } from '../src/db/tenant'

let harness: Harness
let admin: ReturnType<typeof postgres>
let owner: string
let manager: string
let accountant: string
let fleetA: string
let fleetB: string

const API = '/api/v1'
const SUFFIX = ulid().slice(-5)
const ids = {
  fleetA: ulid(),
  fleetB: ulid(),
  managerA: ulid(),
  managerAUser: ulid(),
  managerB: ulid(),
  managerBUser: ulid(),
  driverA: ulid(),
  driverB: ulid(),
  retail: ulid(),
}
const plates = {
  a1: `FA1${SUFFIX}`,
  a2: `FA2${SUFFIX}`,
  a3: `FA3${SUFFIX}`,
  a4: `FA4${SUFFIX}`,
  a5: `FA5${SUFFIX}`,
  a6: `FA6${SUFFIX}`,
  b1: `FB1${SUFFIX}`,
  r1: `RT1${SUFFIX}`,
}
const vehicleIds: Record<keyof typeof plates, string> = {
  a1: ulid(),
  a2: ulid(),
  a3: ulid(),
  a4: ulid(),
  a5: ulid(),
  a6: ulid(),
  b1: ulid(),
  r1: ulid(),
}

const PHOTOS = ['front', 'rear', 'right', 'left', 'dashboard', 'existing_damage'].map((slot) => ({ slot, mediaId: ulid() }))
const LINES = [
  { type: 'part', description: 'Brake pads', qty: 1, unitHalalas: 40_000, partSku: 'BP-1' },
  { type: 'labour', description: 'Fit pads', qty: 2, unitHalalas: 15_000 },
  { type: 'paint', description: 'Touch-up', qty: 1, unitHalalas: 20_000 },
] as const

type ErrorBody = { error: { code: string; field?: string; messages?: { en: string; ar: string } } }

function send(method: 'GET' | 'POST' | 'PUT', url: string, token: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `${API}${url}`,
    headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

async function platformSql<T>(fn: (q: postgres.TransactionSql) => Promise<T>): Promise<T> {
  return admin.begin(async (q) => {
    await q`select set_config('app.scope', 'platform', true)`
    return fn(q)
  }) as Promise<T>
}

/** The fleet check-in records the odometer, fuel and complaint itself, so only
 *  the inspection is recorded here before its stage gate. */
const move = async (jobId: string, to: string, token = owner) => {
  if (to === 'estimate') await recordBefore(harness.app, owner, jobId, to)
  return send('POST', `/jobs/${jobId}/transition`, token, { to })
}
const errorOf = (res: { json(): unknown }) => (res.json() as ErrorBody).error

function bilingual(res: { json(): unknown }) {
  const e = errorOf(res)
  expect(e.messages?.en.length).toBeGreaterThan(0)
  expect(e.messages?.ar).toMatch(/[؀-ۿ]/)
  return e
}

async function serviceRequest(vehicle: keyof typeof plates, token = fleetA, extra: object = {}) {
  const res = await send('POST', '/portal/fleet/service-requests', token, {
    vehicleId: vehicleIds[vehicle],
    branchId: SEED.mainBranchId,
    serviceType: 'repair',
    complaint: 'Brakes squeal',
    preferredDate: '2026-12-01',
    driverName: 'Saleh',
    ...extra,
  })
  return res
}

function checkInBody(plate: string, serviceRequestId: string | null, extra: object = {}) {
  return {
    serviceRequestId,
    plate,
    vin: null,
    poNumber: null,
    odometerKm: 42_000,
    fuelLevel: 'half',
    dropOffDriverName: 'Saleh Al-Harbi',
    dropOffDriverIdLast4: '1234',
    complaint: 'Brakes squeal',
    photos: PHOTOS,
    ...extra,
  }
}

/** A fleet card from a service request, at `estimate`, with a draft version. */
async function fleetCardWithVersion(vehicle: keyof typeof plates, lines: readonly object[] = LINES) {
  const request = await serviceRequest(vehicle)
  expect(request.statusCode, request.body).toBe(201)
  const checkIn = await send('POST', '/fleet/check-ins', owner, checkInBody(plates[vehicle], (request.json() as { id: string }).id))
  expect(checkIn.statusCode, checkIn.body).toBe(201)
  const jobId = (checkIn.json() as { jobCardId: string }).jobCardId
  expect((await move(jobId, 'inspection')).statusCode).toBe(200)
  expect((await move(jobId, 'estimate')).statusCode).toBe(200)
  const estimate = await send('POST', '/estimates', owner, {
    jobCardId: jobId,
    customerName: 'Fleet driver A',
    vehicleLabel: 'Toyota Hilux 2024',
    lines: [{ description: 'Inspection', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
  })
  expect(estimate.statusCode, estimate.body).toBe(201)
  const estimateId = (estimate.json() as { _id: string })._id
  const version = await send('POST', `/estimates/${estimateId}/versions`, owner, { lines })
  expect(version.statusCode, version.body).toBe(201)
  return { jobId, estimateId, version: version.json() as EstimateVersion }
}

async function sendVersion(versionId: string): Promise<EstimateVersion> {
  const res = await send('POST', `/estimate-versions/${versionId}/send`, owner)
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as EstimateVersion
}

async function finishAllLines(jobId: string): Promise<void> {
  const lines = (await send('GET', `/jobs/${jobId}/work-lines`, owner)).json() as { rows: { lineId: string; done: boolean }[] }
  for (const line of lines.rows.filter((l) => !l.done)) {
    const done = await send('POST', `/jobs/${jobId}/work-lines/${line.lineId}/done`, owner, {})
    expect(done.statusCode, done.body).toBe(200)
  }
}

const qcRound = (fail?: string, rework?: object[]) => ({
  items: QC_ITEM_KEYS.map((key, n) => (fail && n === 0 ? { key, pass: false, reason: fail } : { key, pass: true })),
  ...(rework ? { rework } : {}),
})

async function insertVehicle(id: string, plate: string, customerId: string) {
  await platformSql((q) => q`insert into vehicles (id, org_id, branch_id, plate, make_model, customer_id)
                             values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${plate}, 'Toyota Hilux 2024', ${customerId})`)
}

beforeAll(async () => {
  harness = await startHarness()
  admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
  await presetOrgDecisions(harness.env, { 'workshop.gateCustomerApproval': false })
  await withTenant(harness.handle.db, { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'platform' } as Principal, async (tx) => {
    for (const role of ['owner', 'manager', 'accountant'] as const) await insertUser(tx, { id: principalId(role), role })
  })
  await platformSql(async (q) => {
    await q`insert into fleets (id, org_id, branch_id, name, contact_phone) values
              (${ids.fleetA}, ${SEED.orgId}, null, ${`Riyadh Logistics ${SUFFIX}`}, ${`+96650${SUFFIX}01`}),
              (${ids.fleetB}, ${SEED.orgId}, null, ${`Jeddah Couriers ${SUFFIX}`}, ${`+96650${SUFFIX}02`})`
    await q`insert into customers (id, org_id, branch_id, name, phone, type, fleet_id, fleet_portal_manager) values
              (${ids.managerA}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Fleet A manager', ${`+96651${SUFFIX}01`}, 'fleet', ${ids.fleetA}, true),
              (${ids.managerB}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Fleet B manager', ${`+96651${SUFFIX}02`}, 'fleet', ${ids.fleetB}, true),
              (${ids.driverA}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Fleet driver A', ${`+96652${SUFFIX}01`}, 'fleet', ${ids.fleetA}, false),
              (${ids.driverB}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Fleet driver B', ${`+96652${SUFFIX}02`}, 'fleet', ${ids.fleetB}, false),
              (${ids.retail}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Retail owner', ${`+96653${SUFFIX}01`}, 'individual', null, false)`
    await q`insert into users (id, org_id, branch_id, email, name, role, customer_id) values
              (${ids.managerAUser}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`${ids.managerAUser.toLowerCase()}@fleet.test`}, 'Waleed', 'fleet_manager', ${ids.managerA}),
              (${ids.managerBUser}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`${ids.managerBUser.toLowerCase()}@fleet.test`}, 'Fahad', 'fleet_manager', ${ids.managerB})`
  })
  for (const key of ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'] as const) await insertVehicle(vehicleIds[key], plates[key], ids.driverA)
  await insertVehicle(vehicleIds.b1, plates.b1, ids.driverB)
  await insertVehicle(vehicleIds.r1, plates.r1, ids.retail)
  owner = await harness.token('owner')
  manager = await harness.token('manager')
  accountant = await harness.token('accountant')
  fleetA = await harness.token('fleet_manager', { sub: ids.managerAUser, customerId: ids.managerA, name: 'Waleed' })
  fleetB = await harness.token('fleet_manager', { sub: ids.managerBUser, customerId: ids.managerB, name: 'Fahad' })

  /* The fleet's billing account: linked on first use, then given the VAT
   * number and national address a B2B invoice needs. */
  for (const fleetId of [ids.fleetA, ids.fleetB]) {
    const account = await send('GET', `/fleets/${fleetId}/account`, owner)
    expect(account.statusCode, account.body).toBe(200)
    const partnerId = (account.json() as { partnerId: string }).partnerId
    await platformSql((q) => q`update partners set vat_number = '310000000000003', street = 'King Fahd Road', building_number = '1234',
                                 district = 'Olaya', city = 'Riyadh', postal_code = '12345' where id = ${partnerId}`)
  }
}, 180_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await harness?.close()
})

describe('portal access and self-scope', () => {
  it('home, vehicles and garages are the caller’s own fleet', async () => {
    const home = await send('GET', '/portal/fleet/home', fleetA)
    expect(home.statusCode, home.body).toBe(200)
    expect((home.json() as { fleet: { id: string } }).fleet.id).toBe(ids.fleetA)
    const vehicles = (await send('GET', '/portal/fleet/vehicles', fleetA)).json() as { plate: string }[]
    expect(vehicles.map((v) => v.plate).sort()).toEqual([plates.a1, plates.a2, plates.a3, plates.a4, plates.a5, plates.a6].sort())
    expect(vehicles.some((v) => v.plate === plates.b1)).toBe(false)
    const garages = await send('GET', '/portal/fleet/garages', fleetA)
    expect(garages.statusCode).toBe(200)
    expect((garages.json() as { branchId: string }[]).some((g) => g.branchId === SEED.mainBranchId)).toBe(true)
  })

  it('refuses staff and plain customers on the portal', async () => {
    const staff = await send('GET', '/portal/fleet/home', owner)
    expect(staff.statusCode).toBe(403)
    const technician = await send('GET', '/portal/fleet/home', await harness.token('technician'))
    expect(technician.statusCode).toBe(403)
    const plain = await send('GET', '/portal/fleet/home', await harness.token('customer', { customerId: ids.driverA }))
    expect(plain.statusCode).toBe(403)
  })
})

describe('service requests (F1)', () => {
  it('creates REQ-YYYY-NNNN, lists and cancels; a cancelled request cannot be cancelled again', async () => {
    const res = await serviceRequest('a1')
    expect(res.statusCode, res.body).toBe(201)
    const view = res.json() as { id: string; code: string; status: string; cancellable: boolean }
    expect(view.code).toMatch(/^REQ-\d{4}-\d{4,}$/)
    expect(view).toMatchObject({ status: 'requested', cancellable: true })
    const listed = (await send('GET', '/portal/fleet/service-requests?status=requested', fleetA)).json() as { id: string }[]
    expect(listed.some((r) => r.id === view.id)).toBe(true)

    /* Another fleet: invisible, and its cancel is a 404. */
    const otherList = (await send('GET', '/portal/fleet/service-requests', fleetB)).json() as { id: string }[]
    expect(otherList.some((r) => r.id === view.id)).toBe(false)
    expect((await send('POST', `/portal/fleet/service-requests/${view.id}/cancel`, fleetB, {})).statusCode).toBe(404)

    const cancelled = await send('POST', `/portal/fleet/service-requests/${view.id}/cancel`, fleetA, { reason: 'Driver on leave' })
    expect(cancelled.statusCode, cancelled.body).toBe(200)
    expect(cancelled.json()).toMatchObject({ status: 'cancelled', cancellable: false })
    const again = await send('POST', `/portal/fleet/service-requests/${view.id}/cancel`, fleetA, {})
    expect(again.statusCode).toBe(409)
    expect(bilingual(again).code).toBe('conflict')
  })

  it('refuses a vehicle of another fleet (404) and a missing PO when the fleet requires one (422)', async () => {
    const foreign = await serviceRequest('b1')
    expect(foreign.statusCode).toBe(404)
    bilingual(foreign)
    const terms = await send('PUT', '/portal/fleet/settings', fleetB, { autoApprovalEnabled: false, autoApprovalLimitHalalas: null, poRequired: true })
    expect(terms.statusCode, terms.body).toBe(200)
    const noPo = await serviceRequest('b1', fleetB)
    expect(noPo.statusCode).toBe(422)
    expect(bilingual(noPo).field).toBe('poNumber')
    const withPo = await serviceRequest('b1', fleetB, { poNumber: 'PO-77' })
    expect(withPo.statusCode, withPo.body).toBe(201)
    await send('PUT', '/portal/fleet/settings', fleetB, { autoApprovalEnabled: false, autoApprovalLimitHalalas: null, poRequired: false })
  })
})

describe('terms and pickup code', () => {
  it('auto-approval is off by default; turning it on needs a limit; staff cannot set the limit', async () => {
    const initial = (await send('GET', '/portal/fleet/settings', fleetA)).json() as { autoApprovalEnabled: boolean; pickupCodeSet: boolean }
    expect(initial).toMatchObject({ autoApprovalEnabled: false, pickupCodeSet: false })
    const noLimit = await send('PUT', '/portal/fleet/settings', fleetA, { autoApprovalEnabled: true, autoApprovalLimitHalalas: null, poRequired: false })
    expect(noLimit.statusCode).toBe(422)
    expect(bilingual(noLimit).field).toBe('autoApprovalLimitHalalas')

    const staffPut = await send('PUT', `/fleets/${ids.fleetA}/portal-settings`, owner, {
      monthlyBudgetHalalas: null,
      autoApprovalLimitHalalas: 999_999,
      managerCustomerIds: [ids.managerA],
    })
    expect(staffPut.statusCode, staffPut.body).toBe(200)
    const after = (await send('GET', '/portal/fleet/settings', fleetA)).json() as { autoApprovalLimitHalalas: number | null }
    expect(after.autoApprovalLimitHalalas).toBeNull()
  })

  it('sets the pickup code; the code itself is never returned or stored in clear', async () => {
    const res = await send('PUT', '/portal/fleet/pickup-code', fleetA, { code: '482913' })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ pickupCodeSet: true })
    expect(res.body).not.toContain('482913')
    const [row] = await platformSql((q) => q`select pickup_code_hash from fleets where id = ${ids.fleetA}`)
    expect(String(row!.pickup_code_hash)).toMatch(/^scrypt\$/)
    expect(String(row!.pickup_code_hash)).not.toContain('482913')
    expect((await send('PUT', '/portal/fleet/pickup-code', fleetA, { code: '12ab' })).statusCode).toBe(400)
  })
})

describe('check-in and walk-ins (G1)', () => {
  it('refuses a check-in with a photo missing (400, bilingual)', async () => {
    const res = await send('POST', '/fleet/check-ins', owner, checkInBody(plates.a2, null, { photos: PHOTOS.slice(1) }))
    expect(res.statusCode).toBe(400)
    expect(bilingual(res).field).toBe('photos')
  })

  it('a walk-in waits for the fleet; nothing is sent to the fleet until it confirms; a decision is final', async () => {
    const res = await send('POST', '/fleet/check-ins', owner, checkInBody(plates.a2, null))
    expect(res.statusCode, res.body).toBe(201)
    const view = res.json() as { jobCardId: string; status: string; fleetNotified: boolean; fleetId: string }
    expect(view).toMatchObject({ status: 'awaiting_fleet_confirmation', fleetNotified: true, fleetId: ids.fleetA })
    const events = await platformSql((q) => q`select kind from fleet_events where job_card_id = ${view.jobCardId}`)
    expect(events.map((e) => e.kind)).toEqual(['walk_in_arrived'])

    const home = (await send('GET', '/portal/fleet/home', fleetA)).json() as { walkIns: { jobCardId: string; status: string }[] }
    expect(home.walkIns.find((w) => w.jobCardId === view.jobCardId)?.status).toBe('awaiting_fleet_confirmation')

    expect((await move(view.jobCardId, 'inspection')).statusCode).toBe(200)
    expect((await move(view.jobCardId, 'estimate')).statusCode).toBe(200)
    const estimate = await send('POST', '/estimates', owner, {
      jobCardId: view.jobCardId,
      customerName: 'Fleet driver A',
      vehicleLabel: 'Toyota Hilux 2024',
      lines: [{ description: 'Inspection', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
    })
    const estimateId = (estimate.json() as { _id: string })._id
    const version = (await send('POST', `/estimates/${estimateId}/versions`, owner, { lines: LINES })).json() as EstimateVersion
    const early = await send('POST', `/estimate-versions/${version.id}/send`, owner)
    expect(early.statusCode).toBe(409)
    bilingual(early)

    expect((await send('POST', `/portal/fleet/walk-ins/${view.jobCardId}/decision`, fleetB, { decision: 'confirm' })).statusCode).toBe(404)
    const confirmed = await send('POST', `/portal/fleet/walk-ins/${view.jobCardId}/decision`, fleetA, { decision: 'confirm', poNumber: 'PO-1' })
    expect(confirmed.statusCode, confirmed.body).toBe(200)
    expect(confirmed.json()).toMatchObject({ status: 'checked_in', fleetId: ids.fleetA })
    const again = await send('POST', `/portal/fleet/walk-ins/${view.jobCardId}/decision`, fleetA, { decision: 'decline' })
    expect(again.statusCode).toBe(409)
    bilingual(again)
    expect((await send('POST', `/estimate-versions/${version.id}/send`, owner)).statusCode).toBe(200)
  })

  it('a declined walk-in becomes a retail card; a plate on no fleet is retail from the start', async () => {
    const res = await send('POST', '/fleet/check-ins', owner, checkInBody(plates.a3, null))
    const jobId = (res.json() as { jobCardId: string }).jobCardId
    const declined = await send('POST', `/portal/fleet/walk-ins/${jobId}/decision`, fleetA, { decision: 'decline', note: 'Private trip' })
    expect(declined.statusCode, declined.body).toBe(200)
    expect(declined.json()).toMatchObject({ status: 'retail', fleetId: null })
    const [job] = await platformSql((q) => q`select payer_type, payer_partner_id from job_cards where id = ${jobId}`)
    expect(job).toMatchObject({ payer_type: 'retail', payer_partner_id: null })

    const retail = await send('POST', '/fleet/check-ins', owner, checkInBody(plates.r1, null))
    expect(retail.statusCode, retail.body).toBe(201)
    expect(retail.json()).toMatchObject({ status: 'retail', fleetId: null, fleetNotified: false })
  })
})

describe('approvals (F2)', () => {
  it('auto-approval off: a version waits; approve-selected keeps the rest as next-visit recommendations; replay is safe', async () => {
    const { version } = await fleetCardWithVersion('a4')
    const sent = await sendVersion(version.id)
    expect(sent.status).toBe('sent')
    expect(sent.lines.every((l) => l.decision === 'pending')).toBe(true)

    const queue = (await send('GET', '/portal/fleet/approvals', fleetA)).json() as { versionId: string; aboveLimit: boolean; kind: string }[]
    expect(queue.find((q) => q.versionId === version.id)).toMatchObject({ aboveLimit: true, kind: 'estimate' })
    expect(((await send('GET', '/portal/fleet/approvals', fleetB)).json() as { versionId: string }[]).some((q) => q.versionId === version.id)).toBe(false)
    expect((await send('GET', `/portal/fleet/approvals/${version.id}`, fleetB)).statusCode).toBe(404)
    const detail = await send('GET', `/portal/fleet/approvals/${version.id}`, fleetA)
    expect(detail.statusCode, detail.body).toBe(200)
    const lines = (detail.json() as { lines: { lineId: string; netHalalas: number }[] }).lines
    expect(lines).toHaveLength(3)

    /* Staff never decide for a fleet. */
    const staff = await send('POST', `/estimate-versions/${version.id}/decisions`, manager, {
      decisions: sent.lines.map((l) => ({ lineId: l.id, decision: 'approved' })),
    })
    expect(staff.statusCode).toBe(403)
    /* Another fleet deciding through the shared decisions route: 404, never a 403 that confirms the version. */
    const otherFleet = await send('POST', `/estimate-versions/${version.id}/decisions`, await harness.token('customer', { customerId: ids.managerB }), {
      decisions: sent.lines.map((l) => ({ lineId: l.id, decision: 'approved' })),
    })
    expect(otherFleet.statusCode, otherFleet.body).toBe(404)
    bilingual(otherFleet)

    const empty = await send('POST', `/portal/fleet/approvals/${version.id}/decision`, fleetA, { action: 'approve_selected', lineIds: [] })
    expect(empty.statusCode).toBe(422)
    bilingual(empty)
    const noNote = await send('POST', `/portal/fleet/approvals/${version.id}/decision`, fleetA, { action: 'ask_revision' })
    expect(noNote.statusCode).toBe(422)
    bilingual(noNote)
    const foreignLine = await send('POST', `/portal/fleet/approvals/${version.id}/decision`, fleetA, { action: 'approve_selected', lineIds: [ulid()] })
    expect(foreignLine.statusCode).toBe(422)
    expect(bilingual(foreignLine).field).toBe('lineIds')
    expect((await send('POST', `/portal/fleet/approvals/${version.id}/decision`, fleetB, { action: 'reject_all' })).statusCode).toBe(404)

    const body = { action: 'approve_selected', lineIds: [sent.lines[0]!.id, sent.lines[1]!.id] }
    const decided = await send('POST', `/portal/fleet/approvals/${version.id}/decision`, fleetA, body)
    expect(decided.statusCode, decided.body).toBe(200)
    expect(decided.json()).toMatchObject({ replayed: false, approvedLineIds: body.lineIds, rejectedLineIds: [sent.lines[2]!.id] })
    const [rest] = await platformSql((q) => q`select payer_decision, recommend_next_visit from estimate_lines where id = ${sent.lines[2]!.id}`)
    expect(rest).toMatchObject({ payer_decision: 'rejected', recommend_next_visit: true })
    const [approval] = await platformSql((q) => q`select channel, user_id from estimate_approvals where version_id = ${version.id}`)
    expect(approval).toMatchObject({ channel: 'portal', user_id: ids.managerAUser })

    const replay = await send('POST', `/portal/fleet/approvals/${version.id}/decision`, fleetA, body)
    expect(replay.statusCode).toBe(200)
    expect(replay.json()).toMatchObject({ replayed: true })
    const other = await send('POST', `/portal/fleet/approvals/${version.id}/decision`, fleetA, { action: 'reject_all' })
    expect(other.statusCode).toBe(409)
    bilingual(other)
  })

  it('auto-approval on: an estimate within the limit approves itself, a supplement never does', async () => {
    const on = await send('PUT', '/portal/fleet/settings', fleetA, { autoApprovalEnabled: true, autoApprovalLimitHalalas: 200_000, poRequired: false })
    expect(on.statusCode, on.body).toBe(200)
    try {
      const { jobId, estimateId, version } = await fleetCardWithVersion('a5')
      const sent = await sendVersion(version.id)
      expect(sent.status).toBe('decided')
      expect(sent.lines.every((l) => l.decision === 'approved')).toBe(true)
      const [approval] = await platformSql((q) => q`select channel, user_id from estimate_approvals where version_id = ${version.id}`)
      expect(approval).toMatchObject({ channel: 'auto', user_id: ids.managerAUser })

      expect((await move(jobId, 'repair')).statusCode).toBe(200)
      const sup = await send('POST', `/estimates/${estimateId}/supplements`, owner, { lines: [{ type: 'part', description: 'Wiper', qty: 1, unitHalalas: 1 }] })
      expect(sup.statusCode, sup.body).toBe(201)
      const supSent = await sendVersion((sup.json() as EstimateVersion).id)
      expect(supSent.status).toBe('sent')
      expect(supSent.lines[0]!.decision).toBe('pending')
      const queue = (await send('GET', '/portal/fleet/approvals?kind=supplement', fleetA)).json() as { versionId: string; aboveLimit: boolean }[]
      expect(queue.find((q) => q.versionId === supSent.id)).toMatchObject({ aboveLimit: true })
      const rejected = await send('POST', `/portal/fleet/approvals/${supSent.id}/decision`, fleetA, { action: 'reject_all', note: 'Not now' })
      expect(rejected.statusCode, rejected.body).toBe(200)
    } finally {
      await send('PUT', '/portal/fleet/settings', fleetA, { autoApprovalEnabled: false, autoApprovalLimitHalalas: null, poRequired: false })
    }
  })
})

describe('release (G4), billing and statements (X1, F3)', () => {
  let jobId: string
  let invoiceId: string

  it('a wrong pickup code blocks the release and tells the fleet; the credit limit blocks until finance allows once', async () => {
    const card = await fleetCardWithVersion('a1')
    jobId = card.jobId
    const sent = await sendVersion(card.version.id)
    const approve = await send('POST', `/portal/fleet/approvals/${sent.id}/decision`, fleetA, { action: 'approve_selected', lineIds: sent.lines.map((l) => l.id) })
    expect(approve.statusCode, approve.body).toBe(200)
    expect((await move(jobId, 'repair')).statusCode).toBe(200)
    await finishAllLines(jobId)
    expect((await move(jobId, 'qc')).statusCode).toBe(200)
    /* A failed round adds rework, which is never billed. */
    const failed = await send('POST', `/jobs/${jobId}/qc-rounds`, manager, qcRound('Weep at the caliper', [{ type: 'labour', description: 'Re-seat caliper', qty: 1 }]))
    expect(failed.statusCode, failed.body).toBe(201)
    await finishAllLines(jobId)
    expect((await move(jobId, 'qc')).statusCode).toBe(200)
    expect((await send('POST', `/jobs/${jobId}/qc-rounds`, manager, qcRound())).statusCode).toBe(201)
    expect((await move(jobId, 'delivery', manager)).statusCode).toBe(200)

    /* No collector: a fleet gate pass needs one. */
    expect((await send('POST', `/job-cards/${jobId}/gate-pass`, owner, {})).statusCode).toBe(400)

    const wrong = await send('POST', `/job-cards/${jobId}/gate-pass`, owner, { driverName: 'Someone Else', driverIdLast4: '9999', pickupCode: '000000' })
    expect(wrong.statusCode).toBe(422)
    expect(bilingual(wrong).field).toBe('pickupCode')
    const checks = await platformSql((q) => q`select code_matches, different_driver from fleet_pickup_checks where job_card_id = ${jobId}`)
    expect(checks).toEqual([{ code_matches: false, different_driver: true }])
    const told = await platformSql((q) => q`select kind from fleet_events where job_card_id = ${jobId} and kind = 'pickup_code_wrong'`)
    expect(told).toHaveLength(1)
    expect(await platformSql((q) => q`select id from gate_passes where job_card_id = ${jobId}`)).toHaveLength(0)

    const check = await send('POST', `/fleet/jobs/${jobId}/collector-check`, owner, { driverName: ' saleh  al-harbi ', driverIdLast4: '1234', pickupCode: '482913' })
    expect(check.statusCode, check.body).toBe(200)
    expect(check.json()).toEqual({ codeMatches: true, differentDriver: false, fleetNotified: false })

    /* Over the credit limit: blocked until finance allows it once. */
    const [fleet] = await platformSql((q) => q`select partner_id from fleets where id = ${ids.fleetA}`)
    await platformSql((q) => q`update partners set credit_limit_halalas = 1 where id = ${fleet!.partner_id}`)
    const view = await send('GET', `/fleet/jobs/${jobId}/release`, owner)
    expect(view.statusCode, view.body).toBe(200)
    const release = view.json() as { canRelease: boolean; invoiceTotalHalalas: number; overLimitHalalas: number; options: string[] }
    /* 40,000 + 2×15,000 + 20,000 = 90,000 + 15% = 103,500; the rework line adds nothing. */
    expect(release).toMatchObject({ canRelease: false, invoiceTotalHalalas: 103_500, overLimitHalalas: 103_499 })
    expect(release.options).toContain('finance_override')
    const blocked = await send('POST', `/job-cards/${jobId}/gate-pass`, owner, { driverName: 'Saleh Al-Harbi', driverIdLast4: '1234', pickupCode: '482913' })
    expect(blocked.statusCode).toBe(409)
    bilingual(blocked)

    const asked = await send('POST', `/fleet/jobs/${jobId}/release-overrides`, owner, { reason: 'Fleet pays Thursday' })
    expect(asked.statusCode, asked.body).toBe(201)
    const override = asked.json() as { id: string; code: string; status: string }
    expect(override.code).toMatch(/^RLO-\d{4}-\d{4,}$/)
    expect((await send('POST', `/fleet/jobs/${jobId}/release-overrides`, owner, { reason: 'again' })).statusCode).toBe(409)
    const self = await send('POST', `/fleet/release-overrides/${override.id}/decision`, owner, { decision: 'allow_once' })
    expect(self.statusCode).toBe(403)
    const allowed = await send('POST', `/fleet/release-overrides/${override.id}/decision`, accountant, { decision: 'allow_once' })
    expect(allowed.statusCode, allowed.body).toBe(200)
    expect(allowed.json()).toMatchObject({ status: 'approved' })
    expect((await send('POST', `/fleet/release-overrides/${override.id}/decision`, accountant, { decision: 'decline', note: 'x' })).statusCode).toBe(409)

    const pass = await send('POST', `/job-cards/${jobId}/gate-pass`, owner, { driverName: 'Saleh Al-Harbi', driverIdLast4: '1234', pickupCode: '482913' })
    expect(pass.statusCode, pass.body).toBe(201)
    const result = pass.json() as { gatePassCode: string; invoiceIds: string[]; overrideId: string; fleetNotified: boolean; collector: { codeMatches: boolean } }
    expect(result).toMatchObject({ overrideId: override.id, fleetNotified: true, collector: { codeMatches: true } })
    expect(result.invoiceIds).toHaveLength(1)
    invoiceId = result.invoiceIds[0]!
    const [inv] = await platformSql((q) => q`select invoice_kind, total_halalas, tax_halalas from invoices where id = ${invoiceId}`)
    expect(inv).toMatchObject({ invoice_kind: 'b2b', total_halalas: '103500', tax_halalas: '13500' })
    /* Gap A: ZATCA is not configured here, so the gate pass leaves the invoice a draft; nothing pretends clearance. */
    expect((await platformSql((q) => q`select status, zatca_status, issued_at from invoices where id = ${invoiceId}`))[0]).toMatchObject({
      status: 'draft',
      zatca_status: null,
      issued_at: null,
    })
    const [used] = await platformSql((q) => q`select status, gate_pass_id from fleet_release_overrides where id = ${override.id}`)
    expect(used!.status).toBe('used')
    await platformSql((q) => q`update partners set credit_limit_halalas = null where id = ${fleet!.partner_id}`)
  })

  it('five wrong pickup codes lock the card until finance lifts it; the code is trimmed the same at set and check', async () => {
    const card = await fleetCardWithVersion('a6')
    const sent = await sendVersion(card.version.id)
    expect((await send('POST', `/portal/fleet/approvals/${sent.id}/decision`, fleetA, { action: 'approve_selected', lineIds: sent.lines.map((l) => l.id) })).statusCode).toBe(200)
    expect((await move(card.jobId, 'repair')).statusCode).toBe(200)
    await finishAllLines(card.jobId)
    expect((await move(card.jobId, 'qc')).statusCode).toBe(200)
    expect((await send('POST', `/jobs/${card.jobId}/qc-rounds`, manager, qcRound())).statusCode).toBe(201)
    expect((await move(card.jobId, 'delivery', manager)).statusCode).toBe(200)

    const collector = { driverName: 'Saleh Al-Harbi', driverIdLast4: '1234' }
    for (let n = 1; n <= 5; n += 1) {
      const wrong = await send('POST', `/job-cards/${card.jobId}/gate-pass`, owner, { ...collector, pickupCode: '111111' })
      expect(wrong.statusCode).toBe(422)
    }
    const told = await platformSql((q) => q`select message_en from fleet_events where job_card_id = ${card.jobId} and kind = 'pickup_code_wrong' order by created_at`)
    expect(told).toHaveLength(5)
    expect(String(told[4]!.message_en)).toMatch(/locked/)
    const locked = await send('POST', `/job-cards/${card.jobId}/gate-pass`, owner, { ...collector, pickupCode: '482913' })
    expect(locked.statusCode).toBe(409)
    expect(bilingual(locked).field).toBe('pickupCode')
    expect((await send('POST', `/fleet/jobs/${card.jobId}/collector-check`, owner, { ...collector, pickupCode: '482913' })).statusCode).toBe(409)

    const asked = await send('POST', `/fleet/jobs/${card.jobId}/release-overrides`, owner, { reason: 'Driver confirmed by phone' })
    expect(asked.statusCode, asked.body).toBe(201)
    const allowed = await send('POST', `/fleet/release-overrides/${(asked.json() as { id: string }).id}/decision`, accountant, { decision: 'allow_once' })
    expect(allowed.statusCode, allowed.body).toBe(200)
    const pass = await send('POST', `/job-cards/${card.jobId}/gate-pass`, owner, { ...collector, pickupCode: '  482913 ' })
    expect(pass.statusCode, pass.body).toBe(201)
  })

  it('issues the month’s statement once, shows it to its fleet only, and takes a payment notice', async () => {
    /* Item 2: a draft never reaches the fleet — not disputable, not on the home balance. */
    const draftDispute = await send('POST', `/portal/fleet/invoices/${invoiceId}/disputes`, fleetA, { invoiceLineId: null, reasonCode: 'billed_twice', note: 'x' })
    expect(draftDispute.statusCode).toBe(404)
    /* The invoice as billing issues it (ZATCA clearance is billing's own suite). */
    await platformSql((q) => q`update invoices set status = 'unpaid', issued_at = now(), zatca_status = 'cleared', signed_xml = '<Invoice/>',
                                 zatca_uuid = gen_random_uuid(), hash_scheme = 'zatca', hash_self = repeat('a', 64) where id = ${invoiceId}`)
    const month = new Date().toISOString().slice(0, 7)
    const issued = await send('POST', '/fleet/statements/issue', accountant, { month })
    expect(issued.statusCode, issued.body).toBe(200)
    const result = issued.json() as { issued: { statementId: string; code: string; fleetId: string }[]; skipped: string[] }
    const mine = result.issued.find((s) => s.fleetId === ids.fleetA)!
    expect(mine.code).toMatch(/^STM-\d{4}-\d{4,}$/)
    const again = (await send('POST', '/fleet/statements/issue', accountant, { month })).json() as { skipped: string[] }
    expect(again.skipped).toContain(ids.fleetA)

    const list = (await send('GET', '/portal/fleet/statements', fleetA)).json() as { id: string; balanceDueHalalas: number }[]
    expect(list.find((s) => s.id === mine.statementId)?.balanceDueHalalas).toBe(103_500)
    expect((await send('GET', `/portal/fleet/statements/${mine.statementId}`, fleetB)).statusCode).toBe(404)
    const detail = await send('GET', `/portal/fleet/statements/${mine.statementId}`, fleetA)
    expect(detail.statusCode, detail.body).toBe(200)
    expect((detail.json() as { invoices: { invoiceId: string }[] }).invoices.map((i) => i.invoiceId)).toEqual([invoiceId])

    const sadad = await send('POST', '/portal/fleet/payments', fleetA, { statementId: mine.statementId, amountMode: 'full', method: 'sadad', reference: 'SADAD-1' })
    expect(sadad.statusCode).toBe(503)
    expect(bilingual(sadad).code).toBe('external_dependency_unavailable')
    const noAmount = await send('POST', '/portal/fleet/payments', fleetA, { statementId: mine.statementId, amountMode: 'other', method: 'bank_transfer', reference: 'TT-0' })
    expect(noAmount.statusCode).toBe(422)
    bilingual(noAmount)
    const over = await send('POST', '/portal/fleet/payments', fleetA, { statementId: mine.statementId, amountMode: 'other', amountHalalas: 999_999_999, method: 'bank_transfer', reference: 'TT-X' })
    expect(over.statusCode).toBe(422)
    bilingual(over)
    expect((await send('POST', '/portal/fleet/payments', fleetB, { statementId: mine.statementId, amountMode: 'full', method: 'bank_transfer', reference: 'TT-B' })).statusCode).toBe(404)

    const notice = await send('POST', '/portal/fleet/payments', fleetA, { statementId: mine.statementId, amountMode: 'full', method: 'bank_transfer', reference: 'TT-1001' })
    expect(notice.statusCode, notice.body).toBe(201)
    const noticeView = notice.json() as { id: string; amountHalalas: number; status: string }
    expect(noticeView).toMatchObject({ amountHalalas: 103_500, status: 'submitted' })
    const second = (await send('POST', '/portal/fleet/payments', fleetA, { statementId: mine.statementId, amountMode: 'other', amountHalalas: 100, method: 'bank_transfer', reference: 'TT-1002' })).json() as { id: string }

    const board = await send('GET', '/fleet/billing', accountant)
    expect(board.statusCode, board.body).toBe(200)
    const overview = board.json() as { invoices: { id: string; fleetId: string }[]; paymentNotices: { id: string }[]; aging: { fleetId: string; totalHalalas: number }[] }
    expect(overview.invoices.find((i) => i.id === invoiceId)?.fleetId).toBe(ids.fleetA)
    expect(overview.paymentNotices.map((n) => n.id)).toEqual(expect.arrayContaining([noticeView.id, second.id]))
    expect(overview.aging.find((a) => a.fleetId === ids.fleetA)?.totalHalalas).toBe(103_500)

    const allocated = await send('POST', `/fleet/payment-notices/${noticeView.id}/allocate`, accountant, { mode: 'oldest_first' })
    expect(allocated.statusCode, allocated.body).toBe(200)
    expect(allocated.json()).toMatchObject({ amountHalalas: 103_500, allocatedHalalas: 103_500, unallocatedHalalas: 0 })
    const twice = await send('POST', `/fleet/payment-notices/${noticeView.id}/allocate`, accountant, { mode: 'oldest_first' })
    expect(twice.statusCode).toBe(409)
    bilingual(twice)
    const rejected = await send('POST', `/fleet/payment-notices/${second.id}/reject`, accountant, { reason: 'No such transfer on the statement' })
    expect(rejected.statusCode, rejected.body).toBe(200)
    expect(rejected.json()).toMatchObject({ status: 'rejected' })
  })

  it('the fleet disputes its own cleared invoice once; another fleet cannot', async () => {
    const body = { invoiceLineId: null, reasonCode: 'billed_twice', note: 'Pads billed on the last visit too' }
    expect((await send('POST', `/portal/fleet/invoices/${invoiceId}/disputes`, fleetB, body)).statusCode).toBe(404)
    const first = await send('POST', `/portal/fleet/invoices/${invoiceId}/disputes`, fleetA, body)
    expect(first.statusCode, first.body).toBe(201)
    const again = await send('POST', `/portal/fleet/invoices/${invoiceId}/disputes`, fleetA, body)
    expect(again.statusCode).toBe(409)
    bilingual(again)
  })

  it('the account panel and release terms are staff’s', async () => {
    const panel = await send('GET', `/fleets/${ids.fleetA}/account`, owner)
    expect(panel.statusCode, panel.body).toBe(200)
    expect(panel.json()).toMatchObject({ fleetId: ids.fleetA, releaseMode: 'on_account', pickupCodeSet: true, autoApprovalLimitHalalas: null })
    const terms = await send('PUT', `/fleets/${ids.fleetA}/release-terms`, owner, { releaseMode: 'pay_at_release' })
    expect(terms.statusCode, terms.body).toBe(200)
    expect(terms.json()).toMatchObject({ releaseMode: 'pay_at_release' })
    await send('PUT', `/fleets/${ids.fleetA}/release-terms`, owner, { releaseMode: 'on_account' })
    expect((await send('PUT', `/fleets/${ids.fleetA}/release-terms`, await harness.token('technician'), { releaseMode: 'on_account' })).statusCode).toBe(403)
  })
})
