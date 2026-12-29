/** MM-06 — the fleet contract's extras: pricing tiers, the SLA promise, the
 *  utilisation the records support, and the **immutable** history the three
 *  live in.
 *
 *  The history is the point of this file. A version of a contract is written
 *  once: the database refuses UPDATE, DELETE and TRUNCATE on all four tables
 *  (drizzle/0098), so what was offered, by whom and who approved it is a
 *  record rather than a value someone can rewrite. The refusals are proved
 *  here against the running database, not against a route — a route is only as
 *  strong as the next writer, and the writer here is `sql` straight at the
 *  table.
 *
 *  The other three rules the feature holds to:
 *  - the proposer does not approve their own revision;
 *  - a version is decided once;
 *  - a revision that changes nothing is refused rather than stored.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { addDaysIso } from '@salis/contract'
import { workshopToday } from '@salis/contract/rules'
import {
  auditLog,
  fleetContractVersionTiers,
  fleetContractVersions,
  fleetSlaTargets,
} from '../src/db/schema'
import type { Tx } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

const json = (token: string, body?: unknown) => ({
  headers: {
    authorization: `Bearer ${token}`,
    ...(body === undefined ? {} : { 'content-type': 'application/json' }),
  },
  ...(body === undefined ? {} : { payload: body as object }),
})

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/** A fleet with a contract to revise. Its term is set around today, because the
 *  server refuses work for a fleet whose contract has run out. */
async function createFleet(token: string, name: string): Promise<string> {
  const today = workshopToday()
  const created = await harness.app.inject({
    method: 'POST',
    url: '/api/v1/fleets',
    ...json(token, {
      name,
      contractType: 'standard',
      contractValueHalalas: 5_000_000,
      contractStartDate: addDaysIso(today, -180),
      contractEndDate: addDaysIso(today, 180),
      renewalDate: addDaysIso(today, 150),
      contactName: 'Fleet Ops',
      contactPhone: '+966500000001',
    }),
  })
  expect(created.statusCode, created.body).toBe(201)
  return (created.json() as { _id: string })._id
}

/** The whole shape of a revision: new money, a price list and a promise. */
const REVISION = {
  contractValueHalalas: 7_500_000,
  summary: 'Re-priced for the second half of the year',
  tiers: [
    { code: 'standard', label: 'Standard visit', basis: 'per_visit', unitPriceHalalas: 45_000, fromUnits: 0, toUnits: 10 },
    { code: 'volume', label: 'Volume band', basis: 'per_visit', unitPriceHalalas: 32_000, fromUnits: 10 },
  ],
  slaTargets: [
    { repairClass: 'standard', maxDowntimeHours: 48 },
    { repairClass: 'major', maxDowntimeHours: 72 },
  ],
}

describe('MM-06: a contract revision is proposed, then approved', () => {
  it('records the revision, its tiers and its targets, and leaves the live contract alone', async () => {
    const owner = await harness.token('owner')
    const fleetId = await createFleet(owner, 'Al Jawal Fleet')

    const proposed = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/fleets/${fleetId}/versions`,
      ...json(owner, REVISION),
    })
    expect(proposed.statusCode, proposed.body).toBe(201)
    const version = proposed.json() as {
      _id: string
      versionNo: number
      status: string
      contractValueHalalas: number
      tiers: { code: string; price: string; fromUnits: number | null; toUnits: number | null }[]
      slaTargets: { repairClass: string; maxDowntimeHours: number }[]
    }
    expect(version.versionNo).toBe(1)
    /* A proposal is a draft: it is not in force until an approver says so. */
    expect(version.status).toBe('draft')
    expect(version.contractValueHalalas).toBe(7_500_000)
    expect(version.tiers).toHaveLength(2)
    expect(version.tiers[0]!.code).toBe('standard')
    /* The band is half-open, so the second band starts where the first ends. */
    expect(version.tiers[0]!.toUnits).toBe(10)
    expect(version.tiers[1]!.fromUnits).toBe(10)
    expect(version.tiers[1]!.toUnits).toBeNull()
    expect(version.slaTargets.map((t) => t.repairClass).sort()).toEqual(['major', 'standard'])

    /* The live contract has not moved: the price list is on record, not in
     * force. */
    const live = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/fleets/${fleetId}`,
      headers: { authorization: `Bearer ${owner}` },
    })
    expect(live.statusCode, live.body).toBe(200)
    expect((live.json() as { contractValueHalalas: number }).contractValueHalalas).toBe(5_000_000)
  })

  it('puts the terms in force on approval and marks the version the latest approved', async () => {
    const owner = await harness.token('owner')
    const manager = await harness.token('manager')
    const fleetId = await createFleet(owner, 'Approval Fleet')

    const proposed = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/fleets/${fleetId}/versions`,
      ...json(owner, REVISION),
    })
    expect(proposed.statusCode, proposed.body).toBe(201)
    const versionId = (proposed.json() as { _id: string })._id

    const decided = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/fleets/${fleetId}/versions/${versionId}/decide`,
      ...json(manager, { decision: 'approved' }),
    })
    expect(decided.statusCode, decided.body).toBe(200)
    expect((decided.json() as { status: string }).status).toBe('approved')

    const live = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/fleets/${fleetId}`,
      headers: { authorization: `Bearer ${owner}` },
    })
    expect((live.json() as { contractValueHalalas: number }).contractValueHalalas).toBe(7_500_000)

    const history = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/fleets/${fleetId}/versions`,
      headers: { authorization: `Bearer ${owner}` },
    })
    expect(history.statusCode, history.body).toBe(200)
    const [row] = (history.json() as { status: string; latestApproved: boolean }[])
    expect(row!.status).toBe('approved')
    expect(row!.latestApproved).toBe(true)
  })

  it('refuses to let the proposer approve their own revision', async () => {
    const owner = await harness.token('owner')
    const fleetId = await createFleet(owner, 'Self Approval Fleet')
    const proposed = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/fleets/${fleetId}/versions`,
      ...json(owner, REVISION),
    })
    const versionId = (proposed.json() as { _id: string })._id

    const selfApproved = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/fleets/${fleetId}/versions/${versionId}/decide`,
      ...json(owner, { decision: 'approved' }),
    })
    expect(selfApproved.statusCode).toBe(403)
  })

  it('decides a version once: a second decision is refused', async () => {
    const owner = await harness.token('owner')
    const manager = await harness.token('manager')
    const fleetId = await createFleet(owner, 'Decided Once Fleet')
    const proposed = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/fleets/${fleetId}/versions`,
      ...json(owner, REVISION),
    })
    const versionId = (proposed.json() as { _id: string })._id

    const first = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/fleets/${fleetId}/versions/${versionId}/decide`,
      ...json(manager, { decision: 'rejected', reason: 'The band ends are wrong.' }),
    })
    expect(first.statusCode, first.body).toBe(200)
    expect((first.json() as { status: string }).status).toBe('rejected')

    const second = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/fleets/${fleetId}/versions/${versionId}/decide`,
      ...json(manager, { decision: 'approved' }),
    })
    expect(second.statusCode).toBe(409)
  })

  it('refuses a revision that changes nothing, and a rejection with no reason', async () => {
    const owner = await harness.token('owner')
    const manager = await harness.token('manager')
    const fleetId = await createFleet(owner, 'Empty Revision Fleet')

    const nothing = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/fleets/${fleetId}/versions`,
      ...json(owner, { summary: 'Nothing to see' }),
    })
    expect(nothing.statusCode).toBe(400)

    const proposed = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/fleets/${fleetId}/versions`,
      ...json(owner, REVISION),
    })
    const versionId = (proposed.json() as { _id: string })._id
    const noReason = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/fleets/${fleetId}/versions/${versionId}/decide`,
      ...json(manager, { decision: 'rejected' }),
    })
    expect(noReason.statusCode).toBe(400)
  })

  it('keeps one tenant’s history invisible to another', async () => {
    const owner = await harness.token('owner')
    const fleetId = await createFleet(owner, 'Private History Fleet')
    await harness.app.inject({
      method: 'POST',
      url: `/api/v1/fleets/${fleetId}/versions`,
      ...json(owner, REVISION),
    })

    const neighbour = await harness.token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
    })
    const cross = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/fleets/${fleetId}/versions`,
      headers: { authorization: `Bearer ${neighbour}` },
    })
    /* 404, not 403: the neighbour is not told the fleet exists. */
    expect(cross.statusCode).toBe(404)
  })

  it('writes an audit row for the proposal and for the decision', async () => {
    const owner = await harness.token('owner')
    const manager = await harness.token('manager')
    const fleetId = await createFleet(owner, 'Audited Fleet')
    const proposed = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/fleets/${fleetId}/versions`,
      ...json(owner, REVISION),
    })
    const versionId = (proposed.json() as { _id: string })._id
    await harness.app.inject({
      method: 'POST',
      url: `/api/v1/fleets/${fleetId}/versions/${versionId}/decide`,
      ...json(manager, { decision: 'approved' }),
    })

    const actions = await harness.handle.db.transaction(async (tx) => {
      await tx.execute(
        sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true)`,
      )
      return tx
        .select()
        .from(auditLog)
        .where(and(eq(auditLog.entity, 'fleet_contract_version'), eq(auditLog.entityId, versionId)))
    })
    expect(actions.some((row) => row.action === 'create')).toBe(true)
    expect(actions.some((row) => row.action === 'approve')).toBe(true)
  })
})

describe('MM-06: the version history is immutable', () => {
  /* The refusal arrives wrapped: the driver says "failed query", and the
   * trigger's own sentence — which names the table and the operation — is
   * further down the chain. Reading the whole chain is what proves the refusal
   * came from the append-only trigger and not from something else that
   * happened to fail first. */
  function refusalText(error: unknown): string {
    const parts: string[] = []
    let current: unknown = error
    while (current && typeof current === 'object') {
      const step = current as { message?: unknown; cause?: unknown }
      if (typeof step.message === 'string') parts.push(step.message)
      current = step.cause
    }
    return parts.join(' | ')
  }

  /** Each refusal gets its own transaction: a statement that raises aborts the
   *  transaction it ran in, so one refused statement would poison the next one
   *  and the test would fail for the wrong reason.
   *
   *  The catch is around the *transaction*, not around the statement: the
   *  driver rethrows the server's error when the transaction ends, so a catch
   *  inside the callback would never see it. */
  async function refuse(statement: (tx: Tx) => Promise<unknown>): Promise<string> {
    let thrown: unknown
    try {
      await harness.handle.db.transaction(async (tx) => {
        await tx.execute(
          sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true)`,
        )
        await statement(tx)
      })
    } catch (error) {
      thrown = error
    }
    expect(thrown, 'the statement was expected to be refused').toBeTruthy()
    const text = refusalText(thrown)
    expect(text).toMatch(/append-only/i)
    return text
  }

  it('refuses an edit of a version, a band, a target and a decision', async () => {
    const owner = await harness.token('owner')
    const manager = await harness.token('manager')
    const fleetId = await createFleet(owner, 'Immutable Fleet')
    const proposed = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/fleets/${fleetId}/versions`,
      ...json(owner, REVISION),
    })
    const versionId = (proposed.json() as { _id: string })._id
    await harness.app.inject({
      method: 'POST',
      url: `/api/v1/fleets/${fleetId}/versions/${versionId}/decide`,
      ...json(manager, { decision: 'approved' }),
    })

    /* Straight at the tables, with the tenant context set — no route, no
     * writer, no permission: the refusal is the database's own. */
    const rows = await harness.handle.db.transaction(async (tx) => {
      await tx.execute(
        sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true)`,
      )
      const [version] = await tx
        .select()
        .from(fleetContractVersions)
        .where(eq(fleetContractVersions.id, versionId))
      const [tier] = await tx
        .select()
        .from(fleetContractVersionTiers)
        .where(eq(fleetContractVersionTiers.versionId, versionId))
      const [target] = await tx
        .select()
        .from(fleetSlaTargets)
        .where(eq(fleetSlaTargets.versionId, versionId))
      return { version, tier, target }
    })
    expect(rows.version).toBeTruthy()

    const editVersion = await refuse((tx) =>
      tx.execute(
        sql`update fleet_contract_versions set contract_value_halalas = 1 where id = ${versionId}`,
      ),
    )
    expect(editVersion).toContain('fleet_contract_versions')

    const editTier = await refuse((tx) =>
      tx.execute(
        sql`update fleet_contract_version_tiers set unit_price_halalas = 1 where id = ${rows.tier!.id}`,
      ),
    )
    expect(editTier).toContain('fleet_contract_version_tiers')

    const editTarget = await refuse((tx) =>
      tx.execute(
        sql`update fleet_sla_targets set max_downtime_hours = 1 where id = ${rows.target!.id}`,
      ),
    )
    expect(editTarget).toContain('fleet_sla_targets')

    const deleteDecision = await refuse((tx) =>
      tx.execute(sql`delete from fleet_contract_version_decisions where version_id = ${versionId}`),
    )
    expect(deleteDecision).toContain('fleet_contract_version_decisions')
  })

  it('refuses a deletion of a version, and the row is still there', async () => {
    const owner = await harness.token('owner')
    const fleetId = await createFleet(owner, 'Undeletable Fleet')
    const proposed = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/fleets/${fleetId}/versions`,
      ...json(owner, REVISION),
    })
    const versionId = (proposed.json() as { _id: string })._id

    await refuse((tx) =>
      tx.execute(sql`delete from fleet_contract_versions where id = ${versionId}`),
    )

    const still = await harness.handle.db.transaction(async (tx) => {
      await tx.execute(
        sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true)`,
      )
      return tx.select().from(fleetContractVersions).where(eq(fleetContractVersions.id, versionId))
    })
    expect(still).toHaveLength(1)
  })
})

describe('MM-06: utilisation and the SLA, measured from the records', () => {
  it('counts the fleet’s vehicles and the ones in the workshop', async () => {
    const owner = await harness.token('owner')
    const fleetId = await createFleet(owner, 'Measured Fleet')

    const customer = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/customers',
      ...json(owner, {
        name: 'Measured Fleet Customer',
        phone: '+966500000002',
        type: 'fleet',
        fleetId,
      }),
    })
    expect(customer.statusCode, customer.body).toBe(201)
    const customerId = (customer.json() as { _id: string })._id

    const vehicle = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/vehicles',
      ...json(owner, {
        plate: 'MEAS-1001',
        plateOther: true,
        makeModel: 'Toyota Hilux 2023',
        customerId,
      }),
    })
    expect(vehicle.statusCode, vehicle.body).toBe(201)
    const vehicleId = (vehicle.json() as { _id: string })._id

    const job = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/jobs',
      ...json(owner, {
        customerId,
        customerName: 'Measured Fleet Customer',
        vehicleId,
        vehicleLabel: 'Toyota Hilux 2023',
        service: 'maintenance',
      }),
    })
    expect(job.statusCode, job.body).toBe(201)

    const metrics = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/fleets/${fleetId}/metrics`,
      headers: { authorization: `Bearer ${owner}` },
    })
    expect(metrics.statusCode, metrics.body).toBe(200)
    const row = metrics.json() as {
      totalVehicles: number
      vehiclesInService: number
      utilisationBps: number | null
      configured: boolean
      openJobs: { code: string; hoursOpen: number }[]
      slaTargets: unknown[]
    }
    expect(row.totalVehicles).toBe(1)
    expect(row.vehiclesInService).toBe(1)
    expect(row.utilisationBps).toBe(10_000)
    expect(row.configured).toBe(true)
    expect(row.openJobs).toHaveLength(1)
    expect(row.openJobs[0]!.hoursOpen).toBeGreaterThanOrEqual(0)
    /* No promise is on record yet, so there is nothing to report a verdict on. */
    expect(row.slaTargets).toEqual([])
  })

  it('reports a fleet with no reachable vehicle as unmeasured, not as zero', async () => {
    const owner = await harness.token('owner')
    const fleetId = await createFleet(owner, 'Empty Fleet')
    const metrics = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/fleets/${fleetId}/metrics`,
      headers: { authorization: `Bearer ${owner}` },
    })
    expect(metrics.statusCode, metrics.body).toBe(200)
    const row = metrics.json() as {
      totalVehicles: number
      utilisationBps: number | null
      configured: boolean
    }
    expect(row.totalVehicles).toBe(0)
    /* A rate over no vehicles is not zero — it is nothing to measure. */
    expect(row.utilisationBps).toBeNull()
    expect(row.configured).toBe(false)
  })

  it('reports the promise on the approved version, and whether it is met', async () => {
    const owner = await harness.token('owner')
    const manager = await harness.token('manager')
    const fleetId = await createFleet(owner, 'SLA Fleet')

    const proposed = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/fleets/${fleetId}/versions`,
      ...json(owner, {
        summary: 'Promise',
        slaTargets: [{ repairClass: 'standard', maxDowntimeHours: 48 }],
      }),
    })
    const versionId = (proposed.json() as { _id: string })._id
    const decided = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/fleets/${fleetId}/versions/${versionId}/decide`,
      ...json(manager, { decision: 'approved' }),
    })
    expect(decided.statusCode, decided.body).toBe(200)

    const metrics = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/fleets/${fleetId}/metrics`,
      headers: { authorization: `Bearer ${owner}` },
    })
    const row = metrics.json() as {
      slaTargets: { repairClass: string; maxDowntimeHours: number; breached: boolean }[]
    }
    expect(row.slaTargets).toHaveLength(1)
    expect(row.slaTargets[0]!.maxDowntimeHours).toBe(48)
    /* No job is open, so nothing is late. */
    expect(row.slaTargets[0]!.breached).toBe(false)
  })
})
