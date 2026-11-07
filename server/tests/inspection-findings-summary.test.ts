/** `GET /inspection-findings/summary` — the distinct number of vehicles with a
 *  live finding, for the Vehicle Inspections tile. A row count cannot say it:
 *  two findings on one vehicle are one vehicle. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { createDb, type DbHandle } from '../src/db/client'
import { withAuthPlane } from '../src/auth/context'
import { principalId, SEED, startHarness, type Harness } from './harness'

let h: Harness
let admin: DbHandle

async function summary(role: 'owner' | 'customer', orgId?: string) {
  const bearer = await h.token(role, orgId ? { orgId, branchId: null } : {})
  return h.app.inject({
    method: 'GET',
    url: '/api/v1/inspection-findings/summary',
    headers: { authorization: `Bearer ${bearer}` },
  })
}

async function insertVehicle(orgId: string, branchId: string, plate: string): Promise<string> {
  const id = ulid()
  await withAuthPlane(admin.db, (tx) =>
    tx.execute(sql`
      insert into vehicles (id, org_id, branch_id, plate, make_model)
      values (${id}, ${orgId}, ${branchId}, ${plate}, 'Toyota Camry')
    `),
  )
  return id
}

async function insertJob(orgId: string, branchId: string, vehicleId: string | null, label: string): Promise<string> {
  const id = ulid()
  await withAuthPlane(admin.db, (tx) =>
    tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_id, vehicle_label, service, status, stage)
      values (${id}, ${orgId}, ${branchId}, ${id.slice(-8)}, 'Summary Fixture', ${vehicleId}, ${label}, 'general', 'in_progress', 'inspection')
    `),
  )
  return id
}

async function insertFinding(
  orgId: string,
  branchId: string,
  jobCardId: string,
  item: string,
  severity = 'attention',
  reviewStatus = 'recorded',
): Promise<void> {
  await withAuthPlane(admin.db, (tx) =>
    tx.execute(sql`
      insert into inspection_findings (
        id, org_id, branch_id, job_card_id, category, item, severity, review_status,
        check_requested_by, check_requested_at
      )
      values (
        ${ulid()}, ${orgId}, ${branchId}, ${jobCardId}, 'Brakes', ${item}, ${severity}, ${reviewStatus},
        ${reviewStatus === 'check_requested' ? principalId('advisor') : null},
        ${reviewStatus === 'check_requested' ? new Date().toISOString() : null}
      )
    `),
  )
}

beforeAll(async () => {
  h = await startHarness()
  admin = createDb(h.env.DATABASE_ADMIN_URL ?? h.env.DATABASE_URL, 2)
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await h?.close()
})

describe('GET /inspection-findings/summary', () => {
  it('counts a vehicle once however many findings it has, and never counts another tenant', async () => {
    const before = await summary('owner')
    expect(before.statusCode).toBe(200)
    const base = (before.json() as { vehicles: number }).vehicles

    const vehicleId = await insertVehicle(SEED.orgId, SEED.mainBranchId, 'SUM 1001')
    const jobA = await insertJob(SEED.orgId, SEED.mainBranchId, vehicleId, 'Summary Car A')
    const jobB = await insertJob(SEED.orgId, SEED.mainBranchId, vehicleId, 'Summary Car A')
    await insertFinding(SEED.orgId, SEED.mainBranchId, jobA, 'Pads')
    await insertFinding(SEED.orgId, SEED.mainBranchId, jobA, 'Discs')
    await insertFinding(SEED.orgId, SEED.mainBranchId, jobB, 'Fluid')

    const foreignJob = await insertJob(SEED.otherOrgId, SEED.otherBranchId, await insertVehicle(SEED.otherOrgId, SEED.otherBranchId, 'SUM 2002'), 'Foreign Car')
    await insertFinding(SEED.otherOrgId, SEED.otherBranchId, foreignJob, 'Pads')

    const after = await summary('owner')
    expect(after.statusCode).toBe(200)
    expect((after.json() as { vehicles: number }).vehicles).toBe(base + 1)

    const foreign = await summary('owner', SEED.otherOrgId)
    expect(foreign.statusCode).toBe(200)
    expect((foreign.json() as { vehicles: number }).vehicles).toBe(1)
  })

  it('counts by severity and review state as exact aggregates, not a subtraction', async () => {
    /* The tiles used to read `total − ok` from two paged envelopes, each
     * capped at COUNT_CEILING: past the cap that says "0 failed" on a log
     * full of them. These are aggregates, so they stay exact. */
    const before = await summary('owner')
    const base = before.json() as { total: number; failed: number; unsafe: number; awaitingReview: number }

    const vehicleId = await insertVehicle(SEED.orgId, SEED.mainBranchId, 'SUM 1003')
    const job = await insertJob(SEED.orgId, SEED.mainBranchId, vehicleId, 'Severity Car')
    await insertFinding(SEED.orgId, SEED.mainBranchId, job, 'Ok item', 'ok')
    await insertFinding(SEED.orgId, SEED.mainBranchId, job, 'Worn pads', 'attention')
    await insertFinding(SEED.orgId, SEED.mainBranchId, job, 'Cracked disc', 'unsafe', 'check_requested')

    const after = (await summary('owner')).json() as {
      total: number
      failed: number
      unsafe: number
      awaitingReview: number
    }
    expect(after.total).toBe(base.total + 3)
    // Everything but `ok` counts as failed; `ok` never does.
    expect(after.failed).toBe(base.failed + 2)
    expect(after.unsafe).toBe(base.unsafe + 1)
    expect(after.awaitingReview).toBe(base.awaitingReview + 1)
  })

  it('fails closed for a customer token that claims no customer record', async () => {
    const res = await summary('customer')
    expect(res.statusCode).toBe(200)
    expect((res.json() as { vehicles: number }).vehicles).toBe(0)
  })
})
