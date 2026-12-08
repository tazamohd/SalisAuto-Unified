/** The job card names the technician working on it — for every role that may
 *  read the card.
 *
 *  A job card carries `assigned_tech_id`, and the technician's name lived only
 *  in the technician roster, which is a module of its own. A role that may
 *  read a job card does not necessarily hold that module: the accountant may
 *  read the card and bill it, and holds no roster grant at all. Such a role
 *  was therefore shown a card with a technician plainly on it — the card said
 *  so in its own ids — under the words "no technician assigned yet".
 *
 *  That is a false statement about the workshop's own work, and it is what
 *  this file is about: the card says who is on it, and the card travels to
 *  every role that may read it.
 *
 *  What is proved:
 *
 *  - The card carries the technician's name, on the detail read and on the
 *    list, for a role that holds no roster grant.
 *  - The roster is still refused to that role — the name on the card is not a
 *    way around the roster's own permission.
 *  - A card with nobody on it says so, rather than naming the last technician.
 *  - A card whose technician has been removed does not keep a stale name.
 *  - Another organization's card is not reachable, and its technician's name
 *    does not leak into this one's.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { DbHandle } from '../src/db/client'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

type Tx = Parameters<Parameters<DbHandle['db']['transaction']>[0]>[0]

/** Fixture rows, written as an organization. RLS still applies — this is a
 *  tenant context, not the platform plane. */
async function asOrg<T>(orgId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return fn(tx)
  })
}

async function insertTech(orgId: string, branchId: string, name: string): Promise<string> {
  const id = ulid()
  await asOrg(orgId, async (tx) => {
    await tx.execute(sql`
      insert into technicians (id, org_id, branch_id, name)
      values (${id}, ${orgId}, ${branchId}, ${name})
    `)
  })
  return id
}

async function insertJob(
  orgId: string,
  branchId: string,
  code: string,
  assignedTechId: string | null,
): Promise<string> {
  const id = ulid()
  await asOrg(orgId, async (tx) => {
    await tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage, assigned_tech_id)
      values (${id}, ${orgId}, ${branchId}, ${code}, 'Assigned Fixture', 'Toyota Camry', 'general', 'in_progress', 'repair', ${assignedTechId})
    `)
  })
  return id
}

async function removeTech(orgId: string, techId: string): Promise<void> {
  await asOrg(orgId, async (tx) => {
    await tx.execute(sql`delete from technicians where id = ${techId}`)
  })
}

interface JobRow {
  id: string
  _id: string
  assignedTechId: string | null
  assignedTechName: string | null
}

async function readJob(role: Parameters<Harness['token']>[0], ref: string): Promise<JobRow> {
  const token = await harness.token(role)
  const response = await harness.app.inject({
    method: 'GET',
    url: `/api/v1/jobs/${ref}`,
    headers: { authorization: `Bearer ${token}` },
  })
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as JobRow
}

const TECH_NAME = 'Roster Only Tech'
let techId: string
let jobId: string
let jobCode: string
let emptyJobId: string
let neighbourJobId: string
let neighbourTechId: string

beforeAll(async () => {
  harness = await startHarness()
  techId = await insertTech(SEED.orgId, SEED.mainBranchId, TECH_NAME)
  jobCode = 'TEC-1'
  jobId = await insertJob(SEED.orgId, SEED.mainBranchId, jobCode, techId)
  emptyJobId = await insertJob(SEED.orgId, SEED.mainBranchId, 'TEC-2', null)
  neighbourTechId = await insertTech(SEED.otherOrgId, SEED.otherBranchId, 'Neighbour Tech')
  neighbourJobId = await insertJob(SEED.otherOrgId, SEED.otherBranchId, 'TEC-N', neighbourTechId)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('a job card names the technician working on it', () => {
  it('carries the technician name to a role that holds no roster grant', async () => {
    /* The accountant may read job cards and bills them, and holds no
     * `technicians` grant at all. */
    const row = await readJob('accountant', jobCode)
    expect(row.assignedTechId).toBe(techId)
    expect(row.assignedTechName).toBe(TECH_NAME)
  })

  it('still refuses that role the technician roster', async () => {
    const token = await harness.token('accountant')
    const response = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/technicians',
      headers: { authorization: `Bearer ${token}` },
    })
    expect(response.statusCode, response.body).toBe(403)
  })

  it('names the technician on the list as well as the detail', async () => {
    const token = await harness.token('accountant')
    const response = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/jobs?filter%5BassignedTechId%5D=' + encodeURIComponent(techId),
      headers: { authorization: `Bearer ${token}` },
    })
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as { rows: JobRow[] }
    const row = body.rows.find((r) => r._id === jobId)
    expect(row, 'the assigned card is in the list').toBeTruthy()
    expect(row!.assignedTechName).toBe(TECH_NAME)
  })

  it('says nothing on a card with nobody on it', async () => {
    const row = await readJob('accountant', 'TEC-2')
    expect(row.assignedTechId).toBeNull()
    expect(row.assignedTechName).toBeNull()
  })

  it('drops the name when the technician is removed', async () => {
    const goneTechId = await insertTech(SEED.orgId, SEED.mainBranchId, 'Removed Tech')
    const goneJobId = await insertJob(SEED.orgId, SEED.mainBranchId, 'TEC-3', goneTechId)
    const before = await readJob('accountant', 'TEC-3')
    expect(before.assignedTechName).toBe('Removed Tech')

    await removeTech(SEED.orgId, goneTechId)

    const after = await readJob('accountant', 'TEC-3')
    expect(after.assignedTechId).toBe(goneTechId)
    expect(after.assignedTechName).toBeNull()
    expect(goneJobId).toBeTruthy()
  })

  it("does not carry another organization's technician name", async () => {
    const row = await readJob('accountant', jobCode)
    expect(row.assignedTechName).not.toBe('Neighbour Tech')

    const token = await harness.token('accountant')
    const response = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/jobs/${neighbourJobId}`,
      headers: { authorization: `Bearer ${token}` },
    })
    expect(response.statusCode, response.body).toBe(404)
  })
})
