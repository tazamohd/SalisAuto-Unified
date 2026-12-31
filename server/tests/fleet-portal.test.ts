/** The fleet manager's portal: who may call it, what it shows, and what a
 *  decision does.
 *
 *  Four claims, each made at the HTTP boundary and, where it is the database's
 *  doing, with a bare `select` under the manager's principal that no route
 *  wrote:
 *    1. isolation — another fleet in the SAME org, and another TENANT, are 404
 *       (never 403) and invisible;
 *    2. authorization — staff, plain customers and drivers are refused;
 *    3. budget — halalas, signed, this month, shop-approved vs fleet-pending;
 *    4. replay safety — repeating a final decision is a no-op, the opposite
 *       one is a 409, and the unique index is what holds it.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { customers, estimateLines, estimates, fleetEstimateDecisions, fleets, jobCards, users } from '../src/db/schema'
import { withTenant, type Principal } from '../src/db/tenant'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance
let admin: DbHandle

const ids = {
  fleetA: ulid(),
  fleetB: ulid(),
  otherOrgFleet: ulid(),
  managerA: ulid(),
  managerAUser: ulid(),
  driverA: ulid(),
  driverAUser: ulid(),
  managerB: ulid(),
  managerBUser: ulid(),
  otherOrgManager: ulid(),
  otherOrgManagerUser: ulid(),
  bigEstimate: ulid(),
  smallEstimate: ulid(),
  draftEstimate: ulid(),
  foreignEstimate: ulid(),
  otherOrgEstimate: ulid(),
  declineEstimate: ulid(),
  jobA: ulid(),
  jobB: ulid(),
}

async function asPlatform<T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> {
  return withAuthPlane(admin.db, fn)
}

async function customer(id: string, name: string, fleetId: string, manager: boolean, orgId: string = SEED.orgId, branchId: string | null = SEED.mainBranchId) {
  await asPlatform((tx) =>
    tx.insert(customers).values({
      id,
      orgId,
      branchId,
      name,
      phone: `+9665${Math.floor(10_000_000 + Math.random() * 89_999_999)}`,
      type: 'fleet',
      fleetId,
      fleetPortalManager: manager,
    }),
  )
}

async function loginFor(id: string, customerId: string, name: string, orgId: string = SEED.orgId, branchId: string = SEED.mainBranchId) {
  await asPlatform((tx) =>
    tx.insert(users).values({ id, orgId, branchId, email: `${id.toLowerCase()}@fleet.test`, name, role: 'customer', customerId }),
  )
}

async function estimate(id: string, customerId: string, name: string, totalHalalas: number, status = 'sent', orgId: string = SEED.orgId) {
  await asPlatform(async (tx) => {
    await tx.insert(estimates).values({
      id,
      orgId,
      branchId: orgId === SEED.orgId ? SEED.mainBranchId : SEED.otherBranchId,
      code: `FP-${id.slice(-8)}`,
      customerId,
      customerName: name,
      vehicleLabel: 'Hyundai Elantra 2022',
      subtotalHalalas: totalHalalas,
      totalHalalas,
      status,
    })
    await tx.insert(estimateLines).values({
      id: ulid(),
      orgId,
      branchId: orgId === SEED.orgId ? SEED.mainBranchId : SEED.otherBranchId,
      estimateId: id,
      description: 'A/C compressor',
      kind: 'part',
      qty: 1,
      unitPriceHalalas: totalHalalas,
      sort: 0,
    })
  })
}

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)

  await asPlatform(async (tx) => {
    await tx.insert(fleets).values([
      { id: ids.fleetA, orgId: SEED.orgId, branchId: null, name: 'Riyadh Logistics', monthlyBudgetHalalas: 3_000_000, autoApprovalLimitHalalas: 150_000 },
      { id: ids.fleetB, orgId: SEED.orgId, branchId: null, name: 'Jeddah Couriers', monthlyBudgetHalalas: 1_000_000, autoApprovalLimitHalalas: 0 },
      { id: ids.otherOrgFleet, orgId: SEED.otherOrgId, branchId: null, name: 'Neighbour Fleet', monthlyBudgetHalalas: 9_000_000, autoApprovalLimitHalalas: 0 },
    ])
  })
  await customer(ids.managerA, 'Waleed (fleet A manager)', ids.fleetA, true)
  await customer(ids.driverA, 'Driver on fleet A', ids.fleetA, false)
  await customer(ids.managerB, 'Fleet B manager', ids.fleetB, true)
  await customer(ids.otherOrgManager, 'Neighbour manager', ids.otherOrgFleet, true, SEED.otherOrgId, SEED.otherBranchId)
  await loginFor(ids.managerAUser, ids.managerA, 'Waleed')
  await loginFor(ids.driverAUser, ids.driverA, 'Driver')
  await loginFor(ids.managerBUser, ids.managerB, 'Fleet B manager')
  await loginFor(ids.otherOrgManagerUser, ids.otherOrgManager, 'Neighbour manager', SEED.otherOrgId, SEED.otherBranchId)

  // Fleet A: one over the limit, one under, one still a draft.
  await estimate(ids.bigEstimate, ids.driverA, 'Driver on fleet A', 396_750)
  await estimate(ids.declineEstimate, ids.managerA, 'Waleed (fleet A manager)', 250_000)
  await estimate(ids.smallEstimate, ids.driverA, 'Driver on fleet A', 100_000)
  await estimate(ids.draftEstimate, ids.driverA, 'Driver on fleet A', 500_000, 'draft')
  // Fleet B and the neighbouring tenant each have one of their own.
  await estimate(ids.foreignEstimate, ids.managerB, 'Fleet B manager', 700_000)
  await estimate(ids.otherOrgEstimate, ids.otherOrgManager, 'Neighbour manager', 800_000, 'sent', SEED.otherOrgId)

  await asPlatform((tx) =>
    tx.insert(jobCards).values([
      { id: ids.jobA, orgId: SEED.orgId, branchId: SEED.mainBranchId, code: 'FP-JA', customerId: ids.driverA, customerName: 'Driver on fleet A', vehicleLabel: 'Patrol', service: 'repair', status: 'in_progress', stage: 'repair' },
      { id: ids.jobB, orgId: SEED.orgId, branchId: SEED.mainBranchId, code: 'FP-JB', customerId: ids.managerB, customerName: 'Fleet B manager', vehicleLabel: 'Hilux', service: 'repair', status: 'in_progress', stage: 'repair' },
    ]),
  )
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

function call(method: 'GET' | 'POST' | 'PUT', url: string, bearer: string, body?: unknown) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const asManagerA = () => harness.token('customer', { customerId: ids.managerA, sub: ids.managerAUser, name: 'Waleed' })
const asDriverA = () => harness.token('customer', { customerId: ids.driverA, sub: ids.driverAUser, name: 'Driver' })
/** The neighbouring tenant's manager. */
const asOtherOrgManager = () =>
  harness.token('customer', { customerId: ids.otherOrgManager, sub: ids.otherOrgManagerUser, orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
/** A token for org A claiming the neighbour's manager id — the strongest cross-tenant attempt. */
const asForgedNeighbour = () => harness.token('customer', { customerId: ids.otherOrgManager, sub: ids.managerAUser })

const principalOfManagerA = (): Principal => ({
  userId: ids.managerAUser, orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'customer', scope: 'self', customerId: ids.managerA,
})

interface Overview {
  fleet: { id: string }
  budget: { monthlyBudgetHalalas: number | null; spentHalalas: number; pendingHalalas: number; committedHalalas: number; remainingHalalas: number | null; overBudget: boolean }
  awaiting: Array<{ estimateId: string; totalHalalas: number; overLimitHalalas: number; lines: unknown[] }>
  inWorkshop: Array<{ jobCardId: string }>
}

describe('who may call the fleet portal', () => {
  it('refuses staff, who hold the module but are not a customer', async () => {
    for (const role of ['owner', 'manager', 'advisor', 'frontdesk'] as const) {
      expect((await call('GET', '/portal/fleet/overview', await harness.token(role))).statusCode, role).toBe(403)
    }
  })

  it('refuses roles with no portal grant', async () => {
    for (const role of ['accountant', 'hr', 'technician', 'supplier', 'qc'] as const) {
      expect((await call('GET', '/portal/fleet/overview', await harness.token(role))).statusCode, role).toBe(403)
    }
  })

  it('refuses a customer who is not a fleet portal manager, even a driver on the fleet', async () => {
    expect((await call('GET', '/portal/fleet/overview', await asDriverA())).statusCode).toBe(403)
    const decision = await call('POST', `/portal/fleet/estimates/${ids.bigEstimate}/decision`, await asDriverA(), { decision: 'approve' })
    expect(decision.statusCode).toBe(403)
  })

  it('refuses the staff settings routes to a portal login', async () => {
    expect((await call('GET', `/fleets/${ids.fleetA}/portal-settings`, await asManagerA())).statusCode).toBe(403)
    expect((await call('PUT', `/fleets/${ids.fleetA}/portal-settings`, await asManagerA(), { monthlyBudgetHalalas: 1, autoApprovalLimitHalalas: 1, managerCustomerIds: [] })).statusCode).toBe(403)
  })
})

describe('isolation', () => {
  it('shows the manager their own fleet only: not fleet B, not the neighbouring tenant', async () => {
    const body = (await call('GET', '/portal/fleet/overview', await asManagerA())).json() as Overview
    expect(body.fleet.id).toBe(ids.fleetA)
    const shown = body.awaiting.map((e) => e.estimateId).sort()
    expect(shown).toEqual([ids.bigEstimate, ids.declineEstimate].sort())
    expect(shown).not.toContain(ids.foreignEstimate)
    expect(shown).not.toContain(ids.otherOrgEstimate)
    expect(body.inWorkshop.map((j) => j.jobCardId)).toEqual([ids.jobA])
  })

  it('answers another fleet’s estimate in the same org with 404, never 403', async () => {
    const response = await call('POST', `/portal/fleet/estimates/${ids.foreignEstimate}/decision`, await asManagerA(), { decision: 'approve' })
    expect(response.statusCode).toBe(404)
  })

  it('answers the neighbouring tenant’s estimate with 404, never 403', async () => {
    const response = await call('POST', `/portal/fleet/estimates/${ids.otherOrgEstimate}/decision`, await asManagerA(), { decision: 'approve' })
    expect(response.statusCode).toBe(404)
  })

  it('gives the neighbouring tenant’s manager their own fleet and none of ours', async () => {
    const body = (await call('GET', '/portal/fleet/overview', await asOtherOrgManager())).json() as Overview
    expect(body.fleet.id).toBe(ids.otherOrgFleet)
    expect(body.awaiting.map((e) => e.estimateId)).toEqual([ids.otherOrgEstimate])
    expect((await call('POST', `/portal/fleet/estimates/${ids.bigEstimate}/decision`, await asOtherOrgManager(), { decision: 'approve' })).statusCode).toBe(404)
  })

  it('fails closed for a token that claims a customer from another organization', async () => {
    expect((await call('GET', '/portal/fleet/overview', await asForgedNeighbour())).statusCode).toBe(403)
  })

  it('narrows by RLS alone: a bare select under the manager sees their fleet and nothing else', async () => {
    const seen = (await withTenant(harness.handle.db, principalOfManagerA(), (tx) =>
      tx.execute(sql`select id from estimates order by id`),
    )) as unknown as Array<{ id: string }>
    const got = seen.map((r) => r.id)
    expect(got).toContain(ids.bigEstimate)
    expect(got).not.toContain(ids.foreignEstimate)
    expect(got).not.toContain(ids.otherOrgEstimate)
    const fleetRows = (await withTenant(harness.handle.db, principalOfManagerA(), (tx) =>
      tx.execute(sql`select id from fleets`),
    )) as unknown as Array<{ id: string }>
    expect(fleetRows.map((r) => r.id)).toEqual([ids.fleetA])
  })

  it('does not let the widened read become a write', async () => {
    /* Refused outright, not silently narrowed to nothing. 0164 widened only
     * the USING half of `r_self` and left WITH CHECK as it was — in its own
     * words, "a self-scoped UPDATE of another customer’s row fails its check".
     * So the manager's UPDATE now *finds* the row through the widened read and
     * is then rejected by the check, where before the widening it matched
     * nothing and returned an empty array. The security property is unchanged
     * and stricter: the write never lands either way, which is what the row
     * assertion below actually proves. */
    await expect(
      withTenant(harness.handle.db, principalOfManagerA(), (tx) =>
        tx.update(estimates).set({ notes: 'tampered' }).where(eq(estimates.id, ids.bigEstimate)).returning({ id: estimates.id }),
      ),
    ).rejects.toThrow()
    const [row] = await asPlatform((tx) => tx.select({ notes: estimates.notes }).from(estimates).where(eq(estimates.id, ids.bigEstimate)))
    expect(row!.notes).not.toBe('tampered')
  })
})

describe('budget arithmetic in halalas', () => {
  it('starts with nothing committed and the whole budget remaining', async () => {
    const { budget } = (await call('GET', '/portal/fleet/overview', await asManagerA())).json() as Overview
    expect(budget).toMatchObject({ monthlyBudgetHalalas: 3_000_000, spentHalalas: 0, pendingHalalas: 0, committedHalalas: 0, remainingHalalas: 3_000_000, overBudget: false })
  })

  it('counts a shop-approved estimate this month as spent, and not a draft or a sent one', async () => {
    await asPlatform((tx) =>
      tx.update(estimates).set({ status: 'approved', approvedAt: sql`now()` }).where(eq(estimates.id, ids.smallEstimate)),
    )
    const { budget } = (await call('GET', '/portal/fleet/overview', await asManagerA())).json() as Overview
    expect(budget.spentHalalas).toBe(100_000)
    expect(budget.remainingHalalas).toBe(2_900_000)
  })

  it('does not count an estimate approved in an earlier month', async () => {
    await asPlatform((tx) =>
      tx.update(estimates).set({ approvedAt: sql`now() - interval '70 days'` }).where(eq(estimates.id, ids.smallEstimate)),
    )
    const { budget } = (await call('GET', '/portal/fleet/overview', await asManagerA())).json() as Overview
    expect(budget.spentHalalas).toBe(0)
  })

  it('goes negative, not clamped, when staff cut the budget below what is committed', async () => {
    await asPlatform((tx) => tx.update(estimates).set({ approvedAt: sql`now()` }).where(eq(estimates.id, ids.smallEstimate)))
    const staff = await harness.token('owner')
    const put = await call('PUT', `/fleets/${ids.fleetA}/portal-settings`, staff, {
      monthlyBudgetHalalas: 60_000,
      autoApprovalLimitHalalas: 150_000,
      managerCustomerIds: [ids.managerA],
    })
    expect(put.statusCode, put.body).toBe(200)
    const { budget } = (await call('GET', '/portal/fleet/overview', await asManagerA())).json() as Overview
    expect(budget.remainingHalalas).toBe(-40_000)
    expect(budget.overBudget).toBe(true)
    await call('PUT', `/fleets/${ids.fleetA}/portal-settings`, staff, { monthlyBudgetHalalas: 3_000_000, autoApprovalLimitHalalas: 150_000, managerCustomerIds: [ids.managerA] })
  })

  it('leaves alone what a change does not send, so two people do not undo each other', async () => {
    const staff = await harness.token('owner')
    const url = `/fleets/${ids.fleetA}/portal-settings`
    const start = (await call('GET', url, staff)).json()
    const [limit, budget, manager] = await Promise.all([
      call('PUT', url, staff, { autoApprovalLimitHalalas: 120_000 }),
      call('PUT', url, staff, { monthlyBudgetHalalas: 2_900_000 }),
      call('PUT', url, staff, { manager: { customerId: ids.managerA, manages: false } }),
    ])
    for (const answer of [limit, budget, manager]) expect(answer.statusCode, answer.body).toBe(200)
    expect((await call('GET', url, staff)).json()).toEqual({
      ...start,
      autoApprovalLimitHalalas: 120_000,
      monthlyBudgetHalalas: 2_900_000,
      managerCustomerIds: start.managerCustomerIds.filter((id: string) => id !== ids.managerA),
    })
    expect((await call('PUT', url, staff, { manager: { customerId: ids.managerB, manages: true } })).statusCode).toBe(422)
    expect((await call('PUT', url, staff, { manager: { customerId: ids.managerA, manages: true }, managerCustomerIds: [] })).statusCode).toBe(400)
    const { fleetId: _fleetId, ...before } = start
    expect((await call('PUT', url, staff, before)).json()).toEqual(start)
  })

  it('refuses a fractional or negative amount in the settings', async () => {
    const staff = await harness.token('owner')
    for (const monthlyBudgetHalalas of [30_000.5, -1]) {
      const response = await call('PUT', `/fleets/${ids.fleetA}/portal-settings`, staff, { monthlyBudgetHalalas, autoApprovalLimitHalalas: null, managerCustomerIds: [] })
      expect(response.statusCode).toBe(400)
    }
  })

  it('refuses a manager who is not a customer of that fleet', async () => {
    const staff = await harness.token('owner')
    const response = await call('PUT', `/fleets/${ids.fleetA}/portal-settings`, staff, { monthlyBudgetHalalas: 1, autoApprovalLimitHalalas: 1, managerCustomerIds: [ids.managerB] })
    expect(response.statusCode).toBe(422)
  })

  it('answers a fleet in another tenant with 404 on the staff routes', async () => {
    const staff = await harness.token('owner')
    expect((await call('GET', `/fleets/${ids.otherOrgFleet}/portal-settings`, staff)).statusCode).toBe(404)
  })
})

describe('deciding an estimate', () => {
  it('refuses an estimate within the auto-approval limit and one that is only a draft', async () => {
    expect((await call('POST', `/portal/fleet/estimates/${ids.smallEstimate}/decision`, await asManagerA(), { decision: 'approve' })).statusCode).toBe(422)
    expect((await call('POST', `/portal/fleet/estimates/${ids.draftEstimate}/decision`, await asManagerA(), { decision: 'approve' })).statusCode).toBe(422)
  })

  it('refuses a question that asks nothing', async () => {
    expect((await call('POST', `/portal/fleet/estimates/${ids.bigEstimate}/decision`, await asManagerA(), { decision: 'ask' })).statusCode).toBe(400)
  })

  it('records a question without ending the decision, and shows it as open', async () => {
    const first = await call('POST', `/portal/fleet/estimates/${ids.bigEstimate}/decision`, await asManagerA(), { decision: 'ask', note: 'Is the compressor OEM?' })
    expect(first.statusCode, first.body).toBe(201)
    await call('POST', `/portal/fleet/estimates/${ids.bigEstimate}/decision`, await asManagerA(), { decision: 'ask', note: 'And the warranty?' })
    const body = (await call('GET', '/portal/fleet/overview', await asManagerA())).json() as { awaiting: Array<{ estimateId: string; openQuestions: number }> }
    expect(body.awaiting.find((e) => e.estimateId === ids.bigEstimate)?.openQuestions).toBe(2)
  })

  it('approves once, counts it as pending against the budget, and never touches the estimate', async () => {
    const response = await call('POST', `/portal/fleet/estimates/${ids.bigEstimate}/decision`, await asManagerA(), { decision: 'approve' })
    expect(response.statusCode, response.body).toBe(201)
    expect(response.json()).toMatchObject({ decision: 'approved', replayed: false })

    const [row] = await asPlatform((tx) => tx.select({ status: estimates.status, approvedBy: estimates.approvedBy }).from(estimates).where(eq(estimates.id, ids.bigEstimate)))
    expect(row).toEqual({ status: 'sent', approvedBy: null })

    const body = (await call('GET', '/portal/fleet/overview', await asManagerA())).json() as Overview
    expect(body.budget.pendingHalalas).toBe(396_750)
    expect(body.awaiting.map((e) => e.estimateId)).not.toContain(ids.bigEstimate)
  })

  it('replays the same approval as a no-op: 200, replayed, no second row', async () => {
    const again = await call('POST', `/portal/fleet/estimates/${ids.bigEstimate}/decision`, await asManagerA(), { decision: 'approve' })
    expect(again.statusCode).toBe(200)
    expect(again.json()).toMatchObject({ decision: 'approved', replayed: true })
    const rows = await asPlatform((tx) =>
      tx.select({ id: fleetEstimateDecisions.id }).from(fleetEstimateDecisions)
        .where(and(eq(fleetEstimateDecisions.estimateId, ids.bigEstimate), eq(fleetEstimateDecisions.decision, 'approved'))),
    )
    expect(rows).toHaveLength(1)
  })

  it('refuses the opposite decision after a final one with 409', async () => {
    const response = await call('POST', `/portal/fleet/estimates/${ids.bigEstimate}/decision`, await asManagerA(), { decision: 'decline' })
    expect(response.statusCode).toBe(409)
  })

  it('declines once and replays safely; the other way is then 409', async () => {
    const bearer = await asManagerA()
    const first = await call('POST', `/portal/fleet/estimates/${ids.declineEstimate}/decision`, bearer, { decision: 'decline', note: 'Too dear' })
    expect(first.statusCode, first.body).toBe(201)
    const replay = await call('POST', `/portal/fleet/estimates/${ids.declineEstimate}/decision`, bearer, { decision: 'decline' })
    expect(replay.statusCode).toBe(200)
    expect(replay.json()).toMatchObject({ decision: 'declined', replayed: true })
    expect((await call('POST', `/portal/fleet/estimates/${ids.declineEstimate}/decision`, bearer, { decision: 'approve' })).statusCode).toBe(409)
  })

  it('holds one final decision per estimate even when two requests race', async () => {
    const racer = ulid()
    await estimate(racer, ids.driverA, 'Driver on fleet A', 300_000)
    const bearer = await asManagerA()
    const [a, b] = await Promise.all([
      call('POST', `/portal/fleet/estimates/${racer}/decision`, bearer, { decision: 'approve' }),
      call('POST', `/portal/fleet/estimates/${racer}/decision`, bearer, { decision: 'decline' }),
    ])
    expect([a.statusCode, b.statusCode].filter((c) => c === 201)).toHaveLength(1)
    const rows = await asPlatform((tx) =>
      tx.select({ decision: fleetEstimateDecisions.decision }).from(fleetEstimateDecisions).where(eq(fleetEstimateDecisions.estimateId, racer)),
    )
    expect(rows).toHaveLength(1)
  })

  it('shows staff what the fleet decided', async () => {
    const staff = await harness.token('owner')
    const { rows } = (await call('GET', `/fleets/${ids.fleetA}/portal-decisions`, staff)).json() as { rows: Array<{ decision: string }> }
    expect(rows.map((r) => r.decision)).toEqual(expect.arrayContaining(['approved', 'declined', 'question']))
  })
})
