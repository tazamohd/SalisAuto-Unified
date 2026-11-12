/** Partner portals · the fleet portal (`drizzle/0160`–`0164`,
 *  `src/partner/fleet/`).
 *
 *  What is proved, and against what:
 *
 *  - ISOLATION, at the database, on the REAL tables (the four things
 *    `docs/partner-portals/ARCHITECTURE.md` §3.3 asks of every new table): a
 *    fleet reads a linked workshop's rows and not an unlinked one's; a declined
 *    or revoked link opens nothing; a second fleet at the same workshop cannot
 *    read the first's rows; a write into an unlinked workshop is refused. Each
 *    is read back from the table, not from a response.
 *  - THE ACCOUNT FENCE: a linked fleet with no `fleet_account_links` row sees
 *    none of the workshop's invoices, vehicles, job cards or estimates, and a
 *    fleet sees only its own account's, never a draft invoice.
 *  - THE GUARDS: the triggers hold the rules a route bug could not break — a
 *    fleet cannot move an approved total, cannot answer its own request on the
 *    workshop's behalf, cannot reopen a decided estimate.
 *  - THE ROUTES: registry, requests, approvals against the member's OWN limit,
 *    billing, the overview, the two government/payment ports (503 in both
 *    languages), role grants, and the vehicle confinement of a driver.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { PartnerKind, PartnerRole } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { memoryTransport } from '../src/auth/otp'
import {
  customers,
  estimateLines,
  estimates,
  fleetAccountLinks,
  fleetEstimateApprovals,
  fleetServiceRequests,
  fleets,
  invoices,
  jobCards,
  vehicles,
} from '../src/db/schema'
import { withTenant, type Principal } from '../src/db/tenant'
import { withPartner } from '../src/partner/context'
import { SEED, startHarness, type Harness } from './harness'

const documentDir = mkdtempSync(join(tmpdir(), 'salis-fleet-docs-'))
process.env.DOCUMENT_STORAGE_DIR = documentDir
process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'

let harness: Harness

interface Member {
  userId: string
  token: string
  principal: Principal
}
interface Fixture {
  partnerOrgId: string
  homeOrgId: string
  owner: Member
}

const W1 = SEED.orgId
const W2 = SEED.otherOrgId
let W3 = ''

const principalOf = (homeOrgId: string, userId: string): Principal => ({
  userId,
  orgId: homeOrgId,
  branchId: null,
  role: 'partner',
  scope: 'partner',
  name: 'fleet tester',
})

async function makePartner(kind: PartnerKind, label: string): Promise<Fixture> {
  const homeOrgId = ulid()
  const partnerOrgId = ulid()
  const userId = ulid()
  const slug = `${label}-${homeOrgId.slice(-6).toLowerCase()}`
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`insert into organizations (id, name, slug, kind, plan, status)
      values (${homeOrgId}, ${`${label} partner`}, ${slug}, ${kind}, 'starter', 'active')`)
    await tx.execute(sql`insert into partner_organizations (id, org_id, kind, name, status)
      values (${partnerOrgId}, ${homeOrgId}, ${kind}, ${`${label} partner`}, 'active')`)
    await tx.execute(sql`insert into users (id, org_id, email, name, role, status, password_hash)
      values (${userId}, ${homeOrgId}, ${`${label}@partner.test`}, ${`${label} owner`}, 'partner', 'active', null)`)
    await tx.execute(sql`insert into partner_members (id, org_id, partner_org_id, user_id, partner_role, status)
      values (${ulid()}, ${homeOrgId}, ${partnerOrgId}, ${userId}, 'partner_owner', 'active')`)
    await tx.execute(sql`insert into user_mfa (id, org_id, user_id, totp_confirmed_at) values (${ulid()}, ${homeOrgId}, ${userId}, now())`)
  })
  const token = await harness.token('partner', { sub: userId, orgId: homeOrgId, branchId: null })
  return { partnerOrgId, homeOrgId, owner: { userId, token, principal: principalOf(homeOrgId, userId) } }
}

/** A second member of an existing partner, with their own role and limits. */
async function makeMember(
  p: Fixture,
  role: PartnerRole,
  options: { approvalLimit?: number | null; requestLimit?: number | null; vehicleIds?: string[]; name?: string } = {},
): Promise<Member> {
  const userId = ulid()
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`insert into users (id, org_id, email, name, role, status, password_hash)
      values (${userId}, ${p.homeOrgId}, ${`${userId.toLowerCase()}@partner.test`}, ${options.name ?? `member ${role}`}, 'partner', 'active', null)`)
    await tx.execute(sql`insert into partner_members (id, org_id, partner_org_id, user_id, partner_role, status, approval_limit_halalas, request_limit_halalas, scope)
      values (${ulid()}, ${p.homeOrgId}, ${p.partnerOrgId}, ${userId}, ${role}, 'active',
              ${options.approvalLimit ?? null}, ${options.requestLimit ?? null}, ${JSON.stringify({ vehicleIds: options.vehicleIds ?? [] })}::jsonb)`)
    await tx.execute(sql`insert into user_mfa (id, org_id, user_id, totp_confirmed_at) values (${ulid()}, ${p.homeOrgId}, ${userId}, now())`)
  })
  const token = await harness.token('partner', { sub: userId, orgId: p.homeOrgId, branchId: null, name: options.name ?? `member ${role}` })
  return { userId, token, principal: principalOf(p.homeOrgId, userId) }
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
      set status = ${status}, responded_at = case when ${status} in ('active','declined') then now() else responded_at end
      where org_id = ${workshopOrgId} and partner_org_id = ${partnerOrgId}`),
  )
}

async function api(method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, bearer?: string, payload?: unknown) {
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

/** Rows a partner member sees in a table, through the real context helper. */
async function seenBy(m: Member, table: string): Promise<string[]> {
  const rows = await withPartner(harness.handle.db, m.principal, (tx) =>
    tx.execute(sql.raw(`select id from ${table} order by id`)),
  )
  return (rows as unknown as Array<{ id: string }>).map((r) => r.id)
}

async function sqlState(run: () => Promise<unknown>): Promise<string | null> {
  try {
    await run()
    return null
  } catch (cause) {
    const e = cause as { code?: string; cause?: { code?: string } }
    return e.code ?? e.cause?.code ?? 'unknown'
  }
}

const workshopPrincipal = (): Principal => ({ userId: SEED.systemUserId, orgId: W1, branchId: null, role: 'manager', scope: 'all', name: 'workshop manager' })

let fleetF: Fixture // linked to W1 with an account
let fleetG: Fixture // linked to W1, no account
let insurer: Fixture

/* The workshop's own rows at W1. */
const ids = {
  fleet: ulid(),
  customerF: ulid(),
  customerOther: ulid(),
  vehicleF: ulid(),
  vehicleOther: ulid(),
  jobF: ulid(),
  jobOther: ulid(),
  estSent: ulid(),
  estSent2: ulid(),
  estSmall: ulid(),
  estOther: ulid(),
  estDraft: ulid(),
  invIssued: ulid(),
  invDraft: ulid(),
  invOther: ulid(),
  invPartlyPaid: ulid(),
}
const thisMonth = new Date()

beforeAll(async () => {
  harness = await startHarness({ otpTransport: memoryTransport() })
  W3 = ulid()
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`insert into organizations (id, name, slug, kind, plan, status) values (${W3}, 'Workshop Three', 'workshop-three', 'garage', 'starter', 'active')`),
  )
  fleetF = await makePartner('fleet', 'fltf')
  fleetG = await makePartner('fleet', 'fltg')
  insurer = await makePartner('insurer', 'insx')
  await link(fleetF.partnerOrgId, W1, 'active')
  await link(fleetG.partnerOrgId, W1, 'active')
  await link(fleetF.partnerOrgId, W3, 'pending_partner', 'partner')

  const base = { orgId: W1, createdBy: SEED.systemUserId, updatedBy: SEED.systemUserId }
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.insert(fleets).values({
      ...base, id: ids.fleet, name: 'Elite Rental Fleet', contractType: 'maintenance', contractStatus: 'active',
      contractStartDate: '2026-03-01', contractEndDate: '2026-12-31', contractValueHalalas: 120_000_00,
    })
    await tx.insert(customers).values([
      { ...base, id: ids.customerF, name: 'Elite Rental Fleet', phone: '+966500000771', type: 'fleet', fleetId: ids.fleet },
      { ...base, id: ids.customerOther, name: 'Someone Else', phone: '+966500000772', type: 'individual' },
    ])
    await tx.insert(vehicles).values([
      { ...base, id: ids.vehicleF, plate: 'FLT 2290', makeModel: 'Camry 2023', customerId: ids.customerF },
      { ...base, id: ids.vehicleOther, plate: 'ZZZ 1111', makeModel: 'Other 2020', customerId: ids.customerOther },
    ])
    await tx.insert(jobCards).values([
      { ...base, id: ids.jobF, code: 'JC-FLT-1', customerId: ids.customerF, customerName: 'Elite', vehicleId: ids.vehicleF, vehicleLabel: 'Camry FLT 2290', service: 'maintenance', status: 'in_progress' },
      { ...base, id: ids.jobOther, code: 'JC-FLT-2', customerId: ids.customerOther, customerName: 'Other', vehicleId: ids.vehicleOther, vehicleLabel: 'Other ZZZ 1111', service: 'repair', status: 'in_progress' },
    ])
    await tx.insert(estimates).values([
      { ...base, id: ids.estSent, code: 'E-FLT-1', customerId: ids.customerF, customerName: 'Elite', vehicleId: ids.vehicleF, vehicleLabel: 'Camry FLT 2290', totalHalalas: 345_000, subtotalHalalas: 300_000, taxHalalas: 45_000, status: 'sent' },
      { ...base, id: ids.estSent2, code: 'E-FLT-2', customerId: ids.customerF, customerName: 'Elite', vehicleId: ids.vehicleF, vehicleLabel: 'Camry FLT 2290', totalHalalas: 40_000, subtotalHalalas: 34_783, taxHalalas: 5_217, status: 'sent' },
      { ...base, id: ids.estSmall, code: 'E-FLT-5', customerId: ids.customerF, customerName: 'Elite', vehicleId: ids.vehicleF, vehicleLabel: 'Camry FLT 2290', totalHalalas: 40_000, subtotalHalalas: 34_783, taxHalalas: 5_217, status: 'sent' },
      { ...base, id: ids.estOther, code: 'E-FLT-3', customerId: ids.customerOther, customerName: 'Other', vehicleLabel: 'Other ZZZ 1111', totalHalalas: 10_000, status: 'sent' },
      { ...base, id: ids.estDraft, code: 'E-FLT-4', customerId: ids.customerF, customerName: 'Elite', vehicleLabel: 'Camry FLT 2290', totalHalalas: 10_000, status: 'draft' },
    ])
    await tx.insert(estimateLines).values([
      { ...base, id: ulid(), estimateId: ids.estSent, description: 'A/C compressor', kind: 'part', qty: 1, unitPriceHalalas: 238_000, sort: 0 },
      { ...base, id: ulid(), estimateId: ids.estSent, description: 'Labour', kind: 'labor', qty: 1, unitPriceHalalas: 62_000, sort: 1 },
    ])
    await tx.insert(invoices).values([
      { ...base, id: ids.invIssued, code: 'INV-FLT-1', customerId: ids.customerF, customerName: 'Elite', vehicleId: ids.vehicleF, dueDate: '2026-12-01', status: 'issued', totalHalalas: 200_000, issuedAt: thisMonth },
      { ...base, id: ids.invPartlyPaid, code: 'INV-FLT-4', customerId: ids.customerF, customerName: 'Elite', vehicleId: ids.vehicleF, dueDate: '2026-12-02', status: 'partial', totalHalalas: 100_000, paidHalalas: 40_000, issuedAt: thisMonth },
      { ...base, id: ids.invDraft, code: 'INV-FLT-2', customerId: ids.customerF, customerName: 'Elite', dueDate: '2026-12-01', status: 'draft', totalHalalas: 50_000 },
      { ...base, id: ids.invOther, code: 'INV-FLT-3', customerId: ids.customerOther, customerName: 'Other', dueDate: '2026-12-01', status: 'issued', totalHalalas: 70_000, issuedAt: thisMonth },
    ])
    await tx.insert(fleetAccountLinks).values({ ...base, id: ulid(), partnerOrgId: fleetF.partnerOrgId, fleetId: ids.fleet, customerId: ids.customerF })
  })
}, 180_000)

afterAll(async () => {
  await harness?.close()
  rmSync(documentDir, { recursive: true, force: true })
})

/* ====================================================================== */

describe('isolation at the database: the workshop rows a fleet may read', () => {
  it('reads its own account at a linked workshop and nothing else of that workshop', async () => {
    expect(await seenBy(fleetF.owner, 'invoices')).toEqual([ids.invIssued, ids.invPartlyPaid].sort())
    expect(await seenBy(fleetF.owner, 'vehicles')).toEqual([ids.vehicleF])
    expect(await seenBy(fleetF.owner, 'job_cards')).toEqual([ids.jobF])
    expect(await seenBy(fleetF.owner, 'fleets')).toEqual([ids.fleet])
    expect(await seenBy(fleetF.owner, 'fleet_account_links')).toHaveLength(1)
  })

  it('never shows a draft invoice, another customer, or any customer record', async () => {
    const seen = await seenBy(fleetF.owner, 'invoices')
    expect(seen).not.toContain(ids.invDraft)
    expect(seen).not.toContain(ids.invOther)
    expect(await seenBy(fleetF.owner, 'customers')).toEqual([])
  })

  it('a second fleet linked to the same workshop, with no account, sees none of it', async () => {
    for (const table of ['invoices', 'vehicles', 'job_cards', 'fleets', 'fleet_account_links', 'estimates', 'estimate_lines']) {
      expect(await seenBy(fleetG.owner, table), table).toEqual([])
    }
  })

  it('a non-fleet partner linked nowhere sees none of it', async () => {
    for (const table of ['invoices', 'vehicles', 'job_cards', 'fleets', 'estimates']) {
      expect(await seenBy(insurer.owner, table), table).toEqual([])
    }
  })

  it('a fleet cannot write to a workshop table it can read', async () => {
    const update = await withPartner(harness.handle.db, fleetF.owner.principal, (tx) =>
      tx.execute(sql`update invoices set total_halalas = 1 where id = ${ids.invIssued} returning id`),
    )
    expect(update).toHaveLength(0)
    const state = await sqlState(() =>
      withPartner(harness.handle.db, fleetF.owner.principal, (tx) =>
        tx.execute(sql`insert into fleet_account_links (id, org_id, partner_org_id, fleet_id, customer_id)
          values (${ulid()}, ${W1}, ${fleetF.partnerOrgId}, ${ids.fleet}, ${ids.customerOther})`),
      ),
    )
    expect(state).toBe('42501')
  })

  it('revoking the link closes every one of those reads on the next statement', async () => {
    await setLink(fleetF.partnerOrgId, W1, 'revoked')
    for (const table of ['invoices', 'vehicles', 'job_cards', 'fleets', 'fleet_account_links']) {
      expect(await seenBy(fleetF.owner, table), table).toEqual([])
    }
    await setLink(fleetF.partnerOrgId, W1, 'active')
    expect(await seenBy(fleetF.owner, 'vehicles')).toEqual([ids.vehicleF])
  })
})

describe('isolation at the database: service requests and approvals', () => {
  const requestRow = (workshop: string, partnerOrgId: string, code: string) =>
    sql`insert into fleet_service_requests (id, org_id, fleet_partner_id, code, service_kind, logistics, vehicles, requester_name)
        values (${ulid()}, ${workshop}, ${partnerOrgId}, ${code}, 'maintenance', 'driver',
                '[{"fleetVehicleId":"x","plate":"A","vin":null,"makeModel":"M","odometerKm":1}]'::jsonb, 'T')`

  it('writes a request into a linked workshop, and is refused for an unlinked or pending one', async () => {
    expect(await sqlState(() => withPartner(harness.handle.db, fleetF.owner.principal, (tx) => tx.execute(requestRow(W1, fleetF.partnerOrgId, 'FR-DB-1'))))).toBeNull()
    expect(await sqlState(() => withPartner(harness.handle.db, fleetF.owner.principal, (tx) => tx.execute(requestRow(W2, fleetF.partnerOrgId, 'FR-DB-2'))))).toBe('42501')
    expect(await sqlState(() => withPartner(harness.handle.db, fleetF.owner.principal, (tx) => tx.execute(requestRow(W3, fleetF.partnerOrgId, 'FR-DB-3'))))).toBe('42501')
  })

  it('cannot write a request in another partner’s name', async () => {
    expect(await sqlState(() => withPartner(harness.handle.db, fleetF.owner.principal, (tx) => tx.execute(requestRow(W1, fleetG.partnerOrgId, 'FR-DB-4'))))).toBe('42501')
  })

  it('a second fleet at the same workshop cannot read the first fleet’s requests', async () => {
    expect((await seenBy(fleetF.owner, 'fleet_service_requests')).length).toBeGreaterThan(0)
    expect(await seenBy(fleetG.owner, 'fleet_service_requests')).toEqual([])
  })

  it('a fleet may withdraw its own request and change nothing else on it', async () => {
    const [row] = await withPartner(harness.handle.db, fleetF.owner.principal, (tx) =>
      tx.select({ id: fleetServiceRequests.id }).from(fleetServiceRequests).limit(1),
    )
    const state = await sqlState(() =>
      withPartner(harness.handle.db, fleetF.owner.principal, (tx) =>
        tx.execute(sql`update fleet_service_requests set status = 'accepted', responded_at = now() where id = ${row!.id}`),
      ),
    )
    expect(state).toBe('23514')
    const note = await sqlState(() =>
      withPartner(harness.handle.db, fleetF.owner.principal, (tx) =>
        tx.execute(sql`update fleet_service_requests set notes = 'edited' where id = ${row!.id}`),
      ),
    )
    expect(note).toBe('23514')
  })

  it('the estimate itself opens only for the fleet it was sent to', async () => {
    const approvalId = ulid()
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.insert(fleetEstimateApprovals).values({
        id: approvalId, orgId: W1, fleetPartnerId: fleetF.partnerOrgId, estimateId: ids.estSent2, totalHalalas: 40_000,
        createdBy: SEED.systemUserId, updatedBy: SEED.systemUserId,
      }),
    )
    expect(await seenBy(fleetF.owner, 'estimates')).toEqual([ids.estSent2])
    expect(await seenBy(fleetG.owner, 'estimates')).toEqual([])
    expect(await seenBy(fleetG.owner, 'fleet_estimate_approvals')).toEqual([])
    await withAuthPlane(harness.handle.db, (tx) => tx.execute(sql`delete from fleet_estimate_approvals where id = ${approvalId}`))
  })
})

describe('the guards the database holds', () => {
  let approvalId = ''
  beforeAll(async () => {
    approvalId = ulid()
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.insert(fleetEstimateApprovals).values({
        id: approvalId, orgId: W1, fleetPartnerId: fleetF.partnerOrgId, estimateId: ids.estSent2, totalHalalas: 40_000,
        createdBy: SEED.systemUserId, updatedBy: SEED.systemUserId,
      }),
    )
  })

  it('a fleet cannot move the total it is asked to approve', async () => {
    const state = await sqlState(() =>
      withPartner(harness.handle.db, fleetF.owner.principal, (tx) =>
        tx.execute(sql`update fleet_estimate_approvals set total_halalas = 1 where id = ${approvalId}`),
      ),
    )
    expect(state).toBe('23514')
  })

  it('a decided estimate is final, even for the fleet that decided it', async () => {
    await withPartner(harness.handle.db, fleetF.owner.principal, (tx) =>
      tx.execute(sql`update fleet_estimate_approvals set status = 'declined', decided_at = now(), decided_by_name = 'x' where id = ${approvalId}`),
    )
    const state = await sqlState(() =>
      withPartner(harness.handle.db, fleetF.owner.principal, (tx) =>
        tx.execute(sql`update fleet_estimate_approvals set status = 'approved', decided_at = now() where id = ${approvalId}`),
      ),
    )
    expect(state).toBe('23514')
  })

  it('keeps status and decision time in step: no decision without a time, no time without a decision', async () => {
    const fresh = ulid()
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.insert(fleetEstimateApprovals).values({
        id: fresh, orgId: W1, fleetPartnerId: fleetG.partnerOrgId, estimateId: ids.estSent2, totalHalalas: 40_000,
        createdBy: SEED.systemUserId, updatedBy: SEED.systemUserId,
      }),
    )
    const noTime = await sqlState(() =>
      withAuthPlane(harness.handle.db, (tx) => tx.execute(sql`update fleet_estimate_approvals set status = 'approved' where id = ${fresh}`)),
    )
    expect(noTime).toBe('23514')
    const noDecision = await sqlState(() =>
      withAuthPlane(harness.handle.db, (tx) => tx.execute(sql`update fleet_estimate_approvals set decided_at = now() where id = ${fresh}`)),
    )
    expect(noDecision).toBe('23514')
  })

  it('a workshop cannot decide for the fleet', async () => {
    const mine = ulid()
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.insert(fleetEstimateApprovals).values({
        id: mine, orgId: W1, fleetPartnerId: fleetG.partnerOrgId, estimateId: ids.estOther, totalHalalas: 10_000,
        createdBy: SEED.systemUserId, updatedBy: SEED.systemUserId,
      }),
    )
    const state = await sqlState(() =>
      withTenant(harness.handle.db, workshopPrincipal(), (tx) =>
        tx.execute(sql`update fleet_estimate_approvals set status = 'approved', decided_at = now() where id = ${mine}`),
      ),
    )
    expect(state).toBe('23514')
  })
})

/* ====================================================================== */

describe('vehicles and drivers (the fleet’s own registry)', () => {
  const car = { plate: 'RUH 2290', makeModel: 'Camry 2023', year: 2023, odometerKm: 59_600, serviceIntervalKm: 10_000, lastServiceKm: 50_000, costCenter: 'Monthly rental' }
  let carId = ''
  let driverId = ''

  it('adds a driver, then a vehicle held by that driver', async () => {
    const d = await api('POST', '/partner/fleet/drivers', fleetF.owner.token, { name: 'Fahd Al-Otaibi', phone: '+966500000001' })
    expect(d.status).toBe(201)
    driverId = d.body.driver.id
    const v = await api('POST', '/partner/fleet/vehicles', fleetF.owner.token, { ...car, driverId })
    expect(v.status).toBe(201)
    carId = v.body.vehicle.id
    expect(v.body.vehicle).toMatchObject({ plate: 'RUH 2290', driverName: 'Fahd Al-Otaibi', kmToService: 400, serviceDue: true })
  })

  it('derives “at the workshop” from the workshop’s own open job card on the same plate', async () => {
    await api('POST', '/partner/fleet/vehicles', fleetF.owner.token, { plate: 'FLT 2290', makeModel: 'Camry 2023' })
    const list = await api('GET', '/partner/fleet/vehicles', fleetF.owner.token)
    const held = list.body.vehicles.find((v: any) => v.plate === 'FLT 2290')
    expect(held.atWorkshop).toMatchObject({ workshopOrgId: W1, jobStatus: 'in_progress' })
    expect(list.body.vehicles.find((v: any) => v.plate === 'RUH 2290').atWorkshop).toBeNull()
  })

  it('refuses a duplicate plate, a bad chassis number and an odometer that goes backwards', async () => {
    expect((await api('POST', '/partner/fleet/vehicles', fleetF.owner.token, car)).status).toBe(409)
    const vin = await api('POST', '/partner/fleet/vehicles', fleetF.owner.token, { plate: 'NEW 1', makeModel: 'X', vin: '1HGCM82633A004353' })
    expect(vin.status).toBe(422)
    expect(vin.body.error.field).toBe('vin')
    const back = await api('PATCH', `/partner/fleet/vehicles/${carId}`, fleetF.owner.token, { odometerKm: 59_000 })
    expect(back.status).toBe(422)
    expect(back.body.error.field).toBe('odometerKm')
    const ahead = await api('PATCH', `/partner/fleet/vehicles/${carId}`, fleetF.owner.token, { odometerKm: 60_500 })
    expect(ahead.status).toBe(200)
    expect(ahead.body.vehicle.odometerKm).toBe(60_500)
  })

  it('flags documents that are past or inside the window', async () => {
    const soon = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10)
    const res = await api('PATCH', `/partner/fleet/vehicles/${carId}`, fleetF.owner.token, { inspectionExpiresOn: soon })
    expect(res.body.vehicle.expiringDocuments).toEqual([{ kind: 'inspection', expiresOn: soon, daysLeft: 5 }])
  })

  it('keeps one fleet’s registry from another’s: 404, never 403', async () => {
    expect((await api('PATCH', `/partner/fleet/vehicles/${carId}`, fleetG.owner.token, { odometerKm: 70_000 })).status).toBe(404)
    expect((await api('GET', '/partner/fleet/vehicles', fleetG.owner.token)).body.vehicles).toEqual([])
    expect((await api('PATCH', `/partner/fleet/drivers/${driverId}`, fleetG.owner.token, { name: 'x' })).status).toBe(404)
  })

  it('answers the national registry look-up with an explicit 503 in both languages', async () => {
    const res = await api('POST', '/partner/fleet/vehicles/registry-lookup', fleetF.owner.token, { plate: 'RUH 2290' })
    expect(res.status).toBe(503)
    expect(res.body.error.messages.en).toMatch(/not available yet/i)
    expect(res.body.error.messages.ar).toMatch(/غير متاح/)
    expect(JSON.stringify(res.body)).not.toMatch(/registeredOwner|verified/i)
  })

  it('stores settings and uses them for the warning windows', async () => {
    const set = await api('PATCH', '/partner/fleet/settings', fleetF.owner.token, { monthlyBudgetHalalas: 3_000_000, serviceWarningKm: 200 })
    expect(set.status).toBe(200)
    expect(set.body.settings).toMatchObject({ monthlyBudgetHalalas: 3_000_000, serviceWarningKm: 200, documentWarningDays: 30 })
    const list = await api('GET', '/partner/fleet/vehicles', fleetF.owner.token)
    expect(list.body.vehicles.find((v: any) => v.plate === 'RUH 2290').serviceDue).toBe(true)
    expect((await api('GET', '/partner/fleet/settings', fleetG.owner.token)).body.settings.monthlyBudgetHalalas).toBeNull()
    expect((await api('PATCH', '/partner/fleet/settings', fleetF.owner.token, { monthlyBudgetHalalas: 1.5 })).status).toBe(400)
  })

  it('lets a manager change the registry and refuses a requester, by the member’s own role', async () => {
    const requester = await makeMember(fleetF, 'flt_requester')
    const manager = await makeMember(fleetF, 'flt_manager', { approvalLimit: 1_000_000 })
    expect((await api('GET', '/partner/fleet/vehicles', requester.token)).status).toBe(200)
    expect((await api('POST', '/partner/fleet/vehicles', requester.token, { plate: 'REQ 1', makeModel: 'X' })).status).toBe(403)
    expect((await api('POST', '/partner/fleet/vehicles', manager.token, { plate: 'MGR 1', makeModel: 'X' })).status).toBe(201)
  })

  it('confines a driver to the vehicles named on their membership', async () => {
    const list = await api('GET', '/partner/fleet/vehicles', fleetF.owner.token)
    const mine = list.body.vehicles.find((v: any) => v.plate === 'RUH 2290').id
    const driver = await makeMember(fleetF, 'flt_driver', { vehicleIds: [mine] })
    const seen = await api('GET', '/partner/fleet/vehicles', driver.token)
    expect(seen.body.vehicles.map((v: any) => v.plate)).toEqual(['RUH 2290'])
    expect((await api('PATCH', `/partner/fleet/vehicles/${list.body.vehicles.find((v: any) => v.plate === 'FLT 2290').id}`, driver.token, { odometerKm: 1 })).status).toBe(403)
    expect((await api('GET', '/partner/fleet/approvals', driver.token)).status).toBe(403)
    expect((await api('GET', '/partner/fleet/billing', driver.token)).status).toBe(403)
  })

  it('keeps every other kind and every workshop role out of the fleet routes', async () => {
    expect((await api('GET', '/partner/fleet/vehicles', insurer.owner.token)).status).toBe(403)
    expect((await api('GET', '/partner/fleet/vehicles', await harness.token('manager'))).status).toBe(403)
    expect((await api('GET', '/partner/fleet/vehicles')).status).toBe(401)
  })
})

/* ====================================================================== */

describe('service requests', () => {
  let carIds: string[] = []
  let requestId = ''

  beforeAll(async () => {
    const list = await api('GET', '/partner/fleet/vehicles', fleetF.owner.token)
    carIds = list.body.vehicles.map((v: any) => v.id)
  })

  it('lists only the workshops this fleet is actively linked to, and whether each has tied an account', async () => {
    const res = await api('GET', '/partner/fleet/workshops', fleetF.owner.token)
    expect(res.body.workshops).toHaveLength(1)
    expect(res.body.workshops[0]).toMatchObject({ workshopOrgId: W1, contracted: true, contractType: 'maintenance' })
    expect((await api('GET', '/partner/fleet/workshops', fleetG.owner.token)).body.workshops[0]).toMatchObject({ contracted: false })
  })

  it('raises a request to a linked workshop with a snapshot of the vehicles', async () => {
    const res = await api('POST', '/partner/fleet/requests', fleetF.owner.token, {
      workshopOrgId: W1, serviceKind: 'maintenance', logistics: 'driver', vehicleIds: carIds.slice(0, 2), budgetHalalas: 150_000, notes: 'Both due',
    })
    expect(res.status).toBe(201)
    requestId = res.body.request.id
    expect(res.body.request).toMatchObject({ status: 'submitted', budgetHalalas: 150_000, workshopOrgId: W1 })
    expect(res.body.request.vehicles).toHaveLength(2)
    expect(res.body.request.vehicles[0]).toHaveProperty('plate')
  })

  it('answers 404 for a workshop that is not linked or only pending, and for a vehicle that is not ours', async () => {
    const body = { serviceKind: 'repair', logistics: 'tow', vehicleIds: carIds.slice(0, 1) }
    expect((await api('POST', '/partner/fleet/requests', fleetF.owner.token, { ...body, workshopOrgId: W2 })).status).toBe(404)
    expect((await api('POST', '/partner/fleet/requests', fleetF.owner.token, { ...body, workshopOrgId: W3 })).status).toBe(404)
    expect((await api('POST', '/partner/fleet/requests', fleetF.owner.token, { ...body, workshopOrgId: W1, vehicleIds: [ulid()] })).status).toBe(404)
    expect((await api('POST', '/partner/fleet/requests', fleetG.owner.token, { ...body, workshopOrgId: W1 })).status).toBe(404)
  })

  it('holds a budget to the requester’s own request limit', async () => {
    const limited = await makeMember(fleetF, 'flt_requester', { requestLimit: 100_000 })
    const body = { workshopOrgId: W1, serviceKind: 'maintenance', logistics: 'driver', vehicleIds: carIds.slice(0, 1) }
    const over = await api('POST', '/partner/fleet/requests', limited.token, { ...body, budgetHalalas: 100_001 })
    expect(over.status).toBe(422)
    expect(over.body.error.field).toBe('budgetHalalas')
    expect((await api('POST', '/partner/fleet/requests', limited.token, { ...body, budgetHalalas: 100_000 })).status).toBe(201)
    expect((await api('POST', '/partner/fleet/requests', limited.token, body)).status).toBe(201)
    const noLimit = await makeMember(fleetF, 'flt_requester')
    expect((await api('POST', '/partner/fleet/requests', noLimit.token, { ...body, budgetHalalas: 1 })).status).toBe(422)
  })

  it('lets the workshop see and answer it, once', async () => {
    const manager = await harness.token('manager')
    const seen = await api('GET', '/partner-fleet/requests', manager)
    expect(seen.body.requests.some((r: any) => r.id === requestId && r.partnerName.includes('fltf'))).toBe(true)
    expect((await api('POST', `/partner-fleet/requests/${requestId}/respond`, manager, { decision: 'decline' })).status).toBe(400)
    const accepted = await api('POST', `/partner-fleet/requests/${requestId}/respond`, manager, { decision: 'accept' })
    expect(accepted.body).toMatchObject({ status: 'accepted' })
    expect((await api('POST', `/partner-fleet/requests/${requestId}/respond`, manager, { decision: 'accept' })).status).toBe(409)
    const mine = await api('GET', '/partner/fleet/requests', fleetF.owner.token)
    expect(mine.body.requests.find((r: any) => r.id === requestId).status).toBe('accepted')
  })

  it('refuses to withdraw a request the workshop has already answered, and withdraws one it has not', async () => {
    expect((await api('POST', `/partner/fleet/requests/${requestId}/cancel`, fleetF.owner.token)).status).toBe(409)
    const fresh = await api('POST', '/partner/fleet/requests', fleetF.owner.token, {
      workshopOrgId: W1, serviceKind: 'tyres', logistics: 'pickup', vehicleIds: carIds.slice(0, 1),
    })
    expect((await api('POST', `/partner/fleet/requests/${fresh.body.request.id}/cancel`, fleetF.owner.token)).body.status).toBe('cancelled')
    expect((await api('POST', `/partner/fleet/requests/${fresh.body.request.id}/cancel`, fleetG.owner.token)).status).toBe(404)
  })

  it('does not let a workshop role without the link grant answer a request', async () => {
    expect((await api('POST', `/partner-fleet/requests/${requestId}/respond`, await harness.token('technician'), { decision: 'accept' })).status).toBe(403)
  })
})

/* ====================================================================== */

describe('estimate approvals against the member’s own limit', () => {
  let approvalId = ''
  let small = ''

  it('lets the workshop send an estimate only for the tied customer, only once sent to the customer, only to a linked fleet', async () => {
    const manager = await harness.token('manager')
    const other = await api('POST', '/partner-fleet/approvals', manager, { estimateId: ids.estOther, partnerOrgId: fleetF.partnerOrgId })
    expect(other.status).toBe(422)
    expect((await api('POST', '/partner-fleet/approvals', manager, { estimateId: ids.estDraft, partnerOrgId: fleetF.partnerOrgId })).status).toBe(422)
    expect((await api('POST', '/partner-fleet/approvals', manager, { estimateId: ids.estSent, partnerOrgId: fleetG.partnerOrgId })).status).toBe(422)
    const ok = await api('POST', '/partner-fleet/approvals', manager, { estimateId: ids.estSent, partnerOrgId: fleetF.partnerOrgId, note: 'A/C compressor' })
    expect(ok.status).toBe(201)
    expect(ok.body.totalHalalas).toBe(345_000)
    approvalId = ok.body.id
    expect((await api('POST', '/partner-fleet/approvals', manager, { estimateId: ids.estSent, partnerOrgId: fleetF.partnerOrgId })).status).toBe(409)
    const second = await api('POST', '/partner-fleet/approvals', manager, { estimateId: ids.estSmall, partnerOrgId: fleetF.partnerOrgId })
    small = second.body.id
    expect(small).toBeTruthy()
  })

  it('shows the fleet the estimate with its lines and whether its own limit covers it', async () => {
    const manager = await makeMember(fleetF, 'flt_manager', { approvalLimit: 100_000, name: 'Walid' })
    const res = await api('GET', '/partner/fleet/approvals', manager.token)
    const big = res.body.approvals.find((a: any) => a.id === approvalId)
    expect(big).toMatchObject({ totalHalalas: 345_000, status: 'pending', withinYourLimit: false, estimateCode: 'E-FLT-1' })
    expect(big.lines.map((l: any) => l.description)).toEqual(['A/C compressor', 'Labour'])
    expect(res.body.approvals.find((a: any) => a.id === small).withinYourLimit).toBe(true)
  })

  it('refuses an approval above the member’s limit and accepts one inside it', async () => {
    const manager = await makeMember(fleetF, 'flt_manager', { approvalLimit: 100_000, name: 'Walid' })
    const over = await api('POST', `/partner/fleet/approvals/${approvalId}/decision`, manager.token, { decision: 'approve' })
    expect(over.status).toBe(422)
    expect(over.body.error.field).toBe('totalHalalas')
    const ok = await api('POST', `/partner/fleet/approvals/${small}/decision`, manager.token, { decision: 'approve' })
    expect(ok.status).toBe(200)
    expect(ok.body.approval).toMatchObject({ status: 'approved', decidedByName: 'Walid' })
  })

  it('treats a member with no approval limit as approving nothing, and the owner as having no ceiling', async () => {
    const none = await makeMember(fleetF, 'flt_manager')
    expect((await api('POST', `/partner/fleet/approvals/${approvalId}/decision`, none.token, { decision: 'approve' })).status).toBe(422)
    const finance = await makeMember(fleetF, 'flt_finance', { approvalLimit: 10_000 })
    expect((await api('POST', `/partner/fleet/approvals/${approvalId}/decision`, finance.token, { decision: 'approve' })).status).toBe(422)
    const done = await api('POST', `/partner/fleet/approvals/${approvalId}/decision`, fleetF.owner.token, { decision: 'approve' })
    expect(done.status).toBe(200)
    expect(done.body.approval.totalHalalas).toBe(345_000)
  })

  it('does not decide a decided estimate twice, and a decline must say why', async () => {
    expect((await api('POST', `/partner/fleet/approvals/${approvalId}/decision`, fleetF.owner.token, { decision: 'approve' })).status).toBe(409)
    expect((await api('POST', `/partner/fleet/approvals/${approvalId}/decision`, fleetF.owner.token, { decision: 'decline' })).status).toBe(400)
  })

  it('records the decision for the workshop to read, without touching the estimate', async () => {
    const seen = await api('GET', '/partner-fleet/approvals', await harness.token('manager'))
    expect(seen.body.approvals.find((a: any) => a.id === approvalId)).toMatchObject({ status: 'approved', totalHalalas: 345_000 })
    const [row] = await withAuthPlane(harness.handle.db, (tx) => tx.execute(sql`select status from estimates where id = ${ids.estSent}`))
    expect((row as unknown as { status: string }).status).toBe('sent')
  })

  it('answers 404 to a fleet that was not sent the estimate, for both reading and deciding', async () => {
    const theirs = (await api('GET', '/partner/fleet/approvals', fleetG.owner.token)).body.approvals.map((a: any) => a.id)
    expect(theirs).not.toContain(approvalId)
    expect(theirs).not.toContain(small)
    expect((await api('POST', `/partner/fleet/approvals/${approvalId}/decision`, fleetG.owner.token, { decision: 'approve' })).status).toBe(404)
  })

  it('does not let a requester decide', async () => {
    const requester = await makeMember(fleetF, 'flt_requester')
    expect((await api('POST', `/partner/fleet/approvals/${approvalId}/decision`, requester.token, { decision: 'decline', note: 'no' })).status).toBe(403)
  })
})

/* ====================================================================== */

describe('billing', () => {
  it('reads the account’s issued invoices, statements, contract and cost centres, and nothing of anyone else', async () => {
    const res = await api('GET', '/partner/fleet/billing', fleetF.owner.token)
    expect(res.status).toBe(200)
    const codes = res.body.invoices.map((i: any) => i.code).sort()
    expect(codes).toEqual(['INV-FLT-1', 'INV-FLT-4'])
    expect(res.body.invoices.find((i: any) => i.code === 'INV-FLT-4')).toMatchObject({ totalHalalas: 100_000, paidHalalas: 40_000, balanceHalalas: 60_000, plate: 'FLT 2290' })
    expect(res.body.statements).toHaveLength(1)
    expect(res.body.statements[0]).toMatchObject({ invoices: 2, vehicles: 1, totalHalalas: 300_000, paidHalalas: 40_000, balanceHalalas: 260_000 })
    expect(res.body.contracts[0]).toMatchObject({ fleetName: 'Elite Rental Fleet', contractType: 'maintenance', contractValueHalalas: 12_000_000 })
    expect(res.body.costCenters.reduce((n: number, c: any) => n + c.invoicedHalalas, 0)).toBe(300_000)
  })

  it('shows a fleet with no account an empty ledger, not another fleet’s', async () => {
    const res = await api('GET', '/partner/fleet/billing', fleetG.owner.token)
    expect(res.body).toMatchObject({ invoices: [], statements: [], contracts: [] })
  })

  it('needs the approval grant: a requester gets 403', async () => {
    const requester = await makeMember(fleetF, 'flt_requester')
    expect((await api('GET', '/partner/fleet/billing', requester.token)).status).toBe(403)
  })

  it('refuses online payment explicitly, in both languages, and records no payment', async () => {
    const res = await api('POST', `/partner/fleet/billing/invoices/${ids.invIssued}/pay-online`, fleetF.owner.token)
    expect(res.status).toBe(503)
    expect(res.body.error.messages.en).toMatch(/not available yet/i)
    expect(res.body.error.messages.ar).toMatch(/غير متاح/)
    const [row] = await withAuthPlane(harness.handle.db, (tx) => tx.execute(sql`select paid_halalas::int as paid from invoices where id = ${ids.invIssued}`))
    expect((row as unknown as { paid: number }).paid).toBe(0)
  })

  it('answers 404 for an invoice that is not the fleet’s, a draft, or another workshop customer’s', async () => {
    for (const id of [ids.invDraft, ids.invOther]) {
      expect((await api('POST', `/partner/fleet/billing/invoices/${id}/pay-online`, fleetF.owner.token)).status, id).toBe(404)
    }
    expect((await api('POST', `/partner/fleet/billing/invoices/${ids.invIssued}/pay-online`, fleetG.owner.token)).status).toBe(404)
  })
})

describe('the home overview', () => {
  it('counts what needs attention from the fleet’s own data and the workshop’s', async () => {
    const res = await api('GET', '/partner/fleet/overview', fleetF.owner.token)
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ linkedWorkshops: 1, inWorkshop: 1, monthlyBudgetHalalas: 3_000_000, spentThisMonthHalalas: 300_000, pendingApprovals: 0 })
    expect(res.body.serviceDue).toBeGreaterThanOrEqual(1)
    expect(res.body.attention.some((a: any) => a.kind === 'workshop' && a.workshopName)).toBe(true)
  })

  it('withholds the figures a member has no grant to see, rather than showing zero', async () => {
    const requester = await makeMember(fleetF, 'flt_requester')
    const res = await api('GET', '/partner/fleet/overview', requester.token)
    expect(res.body.pendingApprovals).toBeNull()
    expect(res.body.spentThisMonthHalalas).toBeNull()
  })
})

describe('tying a customer account to a fleet (the workshop’s side)', () => {
  it('refuses a customer that is not on that fleet account, an unlinked partner and a non-fleet partner', async () => {
    const manager = await harness.token('manager')
    const base = { fleetId: ids.fleet }
    expect((await api('PUT', '/partner-fleet/accounts', manager, { ...base, partnerOrgId: fleetG.partnerOrgId, customerId: ids.customerOther })).status).toBe(422)
    expect((await api('PUT', '/partner-fleet/accounts', manager, { ...base, partnerOrgId: fleetF.partnerOrgId, customerId: ids.customerOther })).status).toBe(422)
    expect((await api('PUT', '/partner-fleet/accounts', manager, { ...base, partnerOrgId: insurer.partnerOrgId, customerId: ids.customerF })).status).toBe(404)
  })

  it('ties an account for a linked fleet, and lists it', async () => {
    const manager = await harness.token('manager')
    const tied = await api('PUT', '/partner-fleet/accounts', manager, { partnerOrgId: fleetG.partnerOrgId, fleetId: ids.fleet, customerId: ids.customerF })
    expect(tied.status).toBe(200)
    const list = await api('GET', '/partner-fleet/accounts', manager)
    expect(list.body.accounts.map((a: any) => a.partnerOrgId).sort()).toEqual([fleetF.partnerOrgId, fleetG.partnerOrgId].sort())
  })

  it('does not let a technician tie one', async () => {
    expect((await api('PUT', '/partner-fleet/accounts', await harness.token('technician'), { partnerOrgId: fleetF.partnerOrgId, fleetId: ids.fleet, customerId: ids.customerF })).status).toBe(403)
  })
})
