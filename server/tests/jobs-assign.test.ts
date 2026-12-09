/** `POST /jobs/:id/assign` — putting a technician on a job card.
 *
 *  Until this file nothing exercised the route, and it is one of the few
 *  writes that joins two tenant-scoped tables by a client-supplied id: the job
 *  from the path, the technician from the body. Each group proves one thing:
 *
 *  - Happy path: the assignment persists, is readable back, is addressable by
 *    job code as well as id, and leaves an audit row whose before/after name
 *    the technician on each side of the change.
 *  - RBAC refusal: every role without `jobcards: e` is refused with 403 and
 *    the row is untouched. The permission check runs before the body is
 *    parsed, so an outsider sending garbage learns nothing about the schema —
 *    they get the same 403 as with a well-formed body.
 *  - Cross-tenant isolation: the house rule from `isolation.test.ts` — a
 *    record in another organization is 404, never 403, because a 403 confirms
 *    it exists. That holds for the job (path) and, separately, for the
 *    technician (body): the route comment claims a job cannot be assigned to
 *    another organization's technician by id, and this is the test of it.
 *
 *  Fixtures are raw SQL under an org-scoped context, the way
 *  `workshop-qc.test.ts` seeds job cards, so the route under test is the only
 *  code path that writes `assigned_tech_id`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import type { DbHandle } from '../src/db/client'
import { auditLog } from '../src/db/schema'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

type Tx = Parameters<Parameters<DbHandle['db']['transaction']>[0]>[0]

/** Reads and writes fixture rows as a given organization, org-wide. RLS still
 *  applies — this is a tenant context, not the platform plane — which is why
 *  the neighbour's rows are seeded through their own org id. */
async function asOrg<T>(orgId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return fn(tx)
  })
}

function assign(jobRef: string, bearer: string, body: unknown) {
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1/jobs/${jobRef}/assign`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: JSON.stringify(body),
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

async function insertJob(orgId: string, branchId: string, code: string): Promise<string> {
  const id = ulid()
  await asOrg(orgId, async (tx) => {
    await tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage)
      values (${id}, ${orgId}, ${branchId}, ${code}, 'Assign Fixture', 'Toyota Camry', 'general', 'pending', 'checkin')
    `)
  })
  return id
}

/** The stored assignee, read around the API so a refused request cannot
 *  report its own success. */
async function assignedTech(orgId: string, jobId: string): Promise<string | null> {
  const rows = await asOrg(orgId, (tx) =>
    tx.execute(sql`select assigned_tech_id from job_cards where id = ${jobId}`),
  )
  const row = (rows as unknown as Array<{ assigned_tech_id: string | null }>)[0]
  if (!row) throw new Error(`fixture job ${jobId} not visible to ${orgId}`)
  return row.assigned_tech_id
}

async function assignAudits(jobId: string) {
  return asOrg(SEED.orgId, (tx) =>
    tx
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.entity, 'job_card'), eq(auditLog.entityId, jobId), eq(auditLog.action, 'assign')))
      .orderBy(auditLog.ts, auditLog.id),
  )
}

const neighbourOwner = () =>
  harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, sub: '01JUSERNEIGHBOUROWNER0001' })

let T1: string
let T2: string
let TN: string
let J1: string
let J2: string
let JN: string
const J1_CODE = 'ASG-1'

beforeAll(async () => {
  harness = await startHarness()
  T1 = await insertTech(SEED.orgId, SEED.mainBranchId, 'Assign Tech One')
  T2 = await insertTech(SEED.orgId, SEED.mainBranchId, 'Assign Tech Two')
  TN = await insertTech(SEED.otherOrgId, SEED.otherBranchId, 'Neighbour Tech')
  J1 = await insertJob(SEED.orgId, SEED.mainBranchId, J1_CODE)
  J2 = await insertJob(SEED.orgId, SEED.secondBranchId, 'ASG-2')
  JN = await insertJob(SEED.otherOrgId, SEED.otherBranchId, 'ASG-N')
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('POST /jobs/:id/assign · happy path', () => {
  it('assigns a technician, persists it, and audits the change', async () => {
    const manager = await harness.token('manager')
    const response = await assign(J1, manager, { techId: T1 })
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as { _id: string; id: string; assignedTechId: string }
    expect(body._id).toBe(J1)
    expect(body.id).toBe(J1_CODE)
    expect(body.assignedTechId).toBe(T1)

    const readBack = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/jobs/${J1}`,
      headers: { authorization: `Bearer ${manager}` },
    })
    expect(readBack.statusCode, readBack.body).toBe(200)
    expect(readBack.json().assignedTechId).toBe(T1)
    expect(await assignedTech(SEED.orgId, J1)).toBe(T1)

    const audits = await assignAudits(J1)
    expect(audits).toHaveLength(1)
    expect(audits[0]!.actorRole).toBe('manager')
    expect((audits[0]!.after as { assignedTechId: string }).assignedTechId).toBe(T1)
  })

  it('lets an advisor reassign by job code, and the audit records who it was before', async () => {
    const advisor = await harness.token('advisor')
    const response = await assign(J1_CODE, advisor, { techId: T2 })
    expect(response.statusCode, response.body).toBe(200)
    expect(response.json().assignedTechId).toBe(T2)
    expect(await assignedTech(SEED.orgId, J1)).toBe(T2)

    const audits = await assignAudits(J1)
    expect(audits).toHaveLength(2)
    const latest = audits[1]!
    expect(latest.actorRole).toBe('advisor')
    expect((latest.before as { assignedTechId: string }).assignedTechId).toBe(T1)
    expect((latest.after as { assignedTechId: string }).assignedTechId).toBe(T2)
  })

  it('refuses a malformed body with 400, and an unknown technician or job with 404', async () => {
    const manager = await harness.token('manager')

    const empty = await assign(J1, manager, {})
    expect(empty.statusCode, empty.body).toBe(400)

    const unknownTech = await assign(J1, manager, { techId: ulid() })
    expect(unknownTech.statusCode, unknownTech.body).toBe(404)
    expect(unknownTech.json().error.code).toBe('not_found')
    expect(unknownTech.json().error.message).toMatch(/Technician/)

    const unknownJob = await assign(ulid(), manager, { techId: T1 })
    expect(unknownJob.statusCode, unknownJob.body).toBe(404)
    expect(unknownJob.json().error.code).toBe('not_found')

    expect(await assignedTech(SEED.orgId, J1)).toBe(T2)
  })
})

describe('POST /jobs/:id/assign · RBAC refusal', () => {
  /* jobcards: qc 'va', accountant 'vx', hr '' — none holds e. frontdesk left
   * this list when the role-handoff audit (23 Nov 2026) granted it `e` to
   * complete check-in. */
  it.each(['qc', 'accountant', 'hr'] as RoleId[])('refuses %s with 403 and leaves the job as it was', async (role) => {
    const before = await assignedTech(SEED.orgId, J1)
    const response = await assign(J1, await harness.token(role), { techId: T1 })
    expect(response.statusCode, response.body).toBe(403)
    expect(response.json().error.code).toBe('forbidden')
    expect(await assignedTech(SEED.orgId, J1)).toBe(before)
  })

  it('answers 403 before looking at the body, so a refused caller learns nothing about the schema', async () => {
    const response = await assign(J1, await harness.token('qc'), {})
    expect(response.statusCode, response.body).toBe(403)
    expect(response.json().error.code).toBe('forbidden')
  })
})

describe('POST /jobs/:id/assign · cross-tenant isolation (404, never 403)', () => {
  it("does not let a neighbour's owner assign a job in this organization", async () => {
    const before = await assignedTech(SEED.orgId, J1)
    const response = await assign(J1, await neighbourOwner(), { techId: TN })
    expect(response.statusCode, response.body).toBe(404)
    expect(response.json().error.code).toBe('not_found')
    expect(await assignedTech(SEED.orgId, J1)).toBe(before)
  })

  it("does not let this organization assign its job to the neighbour's technician by id", async () => {
    const before = await assignedTech(SEED.orgId, J1)
    const response = await assign(J1, await harness.token('manager'), { techId: TN })
    expect(response.statusCode, response.body).toBe(404)
    expect(response.json().error.code).toBe('not_found')
    expect(response.json().error.message).toMatch(/Technician/)
    expect(await assignedTech(SEED.orgId, J1)).toBe(before)
  })

  it("does not let the neighbour assign its own job to this organization's technician", async () => {
    const response = await assign(JN, await neighbourOwner(), { techId: T1 })
    expect(response.statusCode, response.body).toBe(404)
    expect(response.json().error.code).toBe('not_found')
    expect(await assignedTech(SEED.otherOrgId, JN)).toBeNull()
  })

  it("keeps a branch-scoped manager out of another branch's job", async () => {
    const response = await assign(J2, await harness.token('manager'), { techId: T1 })
    expect(response.statusCode, response.body).toBe(404)
    expect(response.json().error.code).toBe('not_found')
    expect(await assignedTech(SEED.orgId, J2)).toBeNull()
  })
})
