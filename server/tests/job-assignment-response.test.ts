/** MVP-10 — the assignment offer's answer, end to end.
 *
 *  `POST /jobs/:id/assign` had a suite (`jobs-assign.test.ts`) but the two
 *  routes the MVP journey names for the technician's half of it did not:
 *  `GET /jobs/:id/assignment` and `POST /jobs/:id/assignment/respond` were
 *  registered and never exercised by any test, and neither was
 *  `POST /jobs/:id/assignment/answer`. A route no suite has ever called is a
 *  route whose guards are asserted only by reading them.
 *
 *  This file holds the line on four things the route's header claims, each at
 *  the boundary that would fail silently if it were wrong:
 *
 *  - **Assigning is an offer, and the board still reads the card.** The offer
 *    is the live row; `job_cards.assigned_tech_id` is what the board, the
 *    `assigned` data scope and the technician's job list read. A rejection is
 *    the one answer that clears it, in the same transaction (CYC-08).
 *  - **Only the technician the job was offered to may answer it.** The
 *    `jobcards:e` permission says the caller may change job cards, not that
 *    they are this job's technician: a manager who is also a technician is
 *    refused 403, and a manager with no technician record is refused 422.
 *  - **The lifecycle is the declared table, not whatever the caller sends.** A
 *    second answer on a terminal offer is 422, and an answer with no open
 *    change request is 409; both leave the row as it was.
 *  - **Tenant and branch scope hold.** A neighbour organization and a manager
 *    of another branch both get 404 on a job they cannot see — never 403,
 *    which would confirm it exists.
 *
 *  Fixtures are raw SQL under an org-scoped context, like `jobs-assign.test.ts`
 *  and `workshop-qc.test.ts`, so the route under test is the only code path
 *  that moves `job_assignment_offers`.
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

function call(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const getOffer = (jobId: string, bearer: string) => call('GET', `/jobs/${jobId}/assignment`, bearer)
const respond = (jobId: string, bearer: string, body: unknown) =>
  call('POST', `/jobs/${jobId}/assignment/respond`, bearer, body)
const answerChange = (jobId: string, bearer: string, body: unknown) =>
  call('POST', `/jobs/${jobId}/assignment/answer`, bearer, body)
const assign = (jobId: string, bearer: string, techId: string) =>
  call('POST', `/jobs/${jobId}/assign`, bearer, { techId })

interface Actor {
  userId: string
  technicianId: string
  name: string
}

/** A second technician with a login, so their token resolves to their own
 *  `technicians` row through `technicians.user_id` — the link `respond`
 *  requires and `requireOwnTechnician` reports the absence of. */
async function insertTechWithLogin(name: string, role: RoleId = 'technician'): Promise<Actor> {
  const userId = ulid()
  const technicianId = ulid()
  await asOrg(SEED.orgId, async (tx) => {
    await tx.execute(sql`
      insert into users (id, org_id, branch_id, email, name, role)
      values (${userId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`${technicianId}@assignment.test`}, ${name}, ${role})
    `)
    await tx.execute(sql`
      insert into technicians (id, org_id, branch_id, name, user_id)
      values (${technicianId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${name}, ${userId})
    `)
  })
  return { userId, technicianId, name }
}

/** The seeded demo technician already has a login and a technician row. */
async function seededTechnician(): Promise<Actor> {
  const rows = (await asOrg(SEED.orgId, (tx) =>
    tx.execute(
      sql`select id, name from technicians where org_id = ${SEED.orgId} and user_id = ${SEED.techUserId} and deleted_at is null limit 1`,
    ),
  )) as unknown as Array<{ id: string; name: string }>
  const row = rows[0]
  if (!row) throw new Error('the seed links no technician record to the demo technician')
  return { userId: SEED.techUserId, technicianId: row.id, name: row.name }
}

/** A fresh card per case, so one test's terminal offer never explains another's. */
async function newJob(code: string): Promise<string> {
  const id = ulid()
  await asOrg(SEED.orgId, async (tx) => {
    await tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${code}, 'Assignment Fixture', 'Toyota Camry', 'general', 'pending', 'checkin')
    `)
  })
  return id
}

/** The stored assignee, read around the API so a refused request cannot
 *  report its own success. */
async function assignedTech(jobId: string): Promise<string | null> {
  const rows = (await asOrg(SEED.orgId, (tx) =>
    tx.execute(sql`select assigned_tech_id from job_cards where id = ${jobId}`),
  )) as unknown as Array<{ assigned_tech_id: string | null }>
  return rows[0]?.assigned_tech_id ?? null
}

/** A transaction under one technician's own scope — the context `withTenant`
 *  builds for a `technician` principal, reproduced here for the one property of
 *  `drizzle/0146` that no route can express, because every write path in the
 *  server sets `updated_by`. */
async function asOwnScope<T>(userId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(sql`
      select set_config('app.org_id', ${SEED.orgId}, true),
             set_config('app.branch_id', ${SEED.mainBranchId}, true),
             set_config('app.scope', 'own', true),
             set_config('app.user_id', ${userId}, true)
    `)
    return fn(tx)
  })
}

/** The SQLSTATE a raw statement fails with under one technician's own scope, or
 *  null if it succeeded. Drizzle wraps the driver error, so the code is reached
 *  through the `cause` chain rather than the message — the same shape
 *  `admin-remainder.test.ts` uses. */
async function rejectionOf(userId: string, statement: ReturnType<typeof sql>): Promise<string | null> {
  try {
    await asOwnScope(userId, async (tx) => {
      await tx.execute(statement)
    })
    return null
  } catch (error) {
    let current: unknown = error
    for (let depth = 0; current && depth < 5; depth += 1) {
      const candidate = current as { code?: string; cause?: unknown }
      if (typeof candidate.code === 'string') return candidate.code
      current = candidate.cause
    }
    return 'unknown'
  }
}

async function offerRows(jobId: string) {
  return (await asOrg(SEED.orgId, (tx) =>
    tx.execute(sql`
      select id, status, reason, answer, technician_id, offered_by, superseded_at
      from job_assignment_offers where job_card_id = ${jobId} order by created_at, id
    `),
  )) as unknown as Array<{
    id: string
    status: string
    reason: string | null
    answer: string | null
    technician_id: string
    offered_by: string
    superseded_at: Date | null
  }>
}

/** The transition audit rows of one offer: `assign` writes an `assign` row on
 *  the same entity, and this file is about the answer. */
async function auditsForOffer(offerId: string) {
  return asOrg(SEED.orgId, (tx) =>
    tx
      .select()
      .from(auditLog)
      .where(
        and(
          eq(auditLog.entity, 'job_assignment_offer'),
          eq(auditLog.entityId, offerId),
          eq(auditLog.action, 'transition'),
        ),
      )
      .orderBy(auditLog.ts, auditLog.id),
  )
}

let techA: Actor
let techB: Actor
let managerTech: Actor

const asTechA = () => harness.token('technician', { sub: techA.userId, name: 'Assignment Tech A' })
const asTechB = () => harness.token('technician', { sub: techB.userId, name: 'Assignment Tech B' })
const asManagerTech = () => harness.token('manager', { sub: managerTech.userId, name: 'Manager Who Is A Technician' })
const asManager = () => harness.token('manager')
const asAdvisor = () => harness.token('advisor')
const asNeighbourOwner = () =>
  harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, sub: '01JUSERNEIGHBOUROWNER0002' })
const asSecondBranchManager = () =>
  harness.token('manager', { branchId: SEED.secondBranchId, sub: '01JUSERSECONDBRANCHMGR02' })

beforeAll(async () => {
  harness = await startHarness()
  techA = await seededTechnician()
  techB = await insertTechWithLogin('Assignment Tech B')
  managerTech = await insertTechWithLogin('Manager Who Is A Technician', 'manager')
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('GET /jobs/:id/assignment · the live offer, or null', () => {
  it('answers null before any offer — an answer, not an error', async () => {
    const job = await newJob('ASG-GET-0')
    const response = await getOffer(job, await asManager())
    expect(response.statusCode, response.body).toBe(200)
    expect(response.json()).toEqual({ offer: null })
  })

  it('returns the offer the assignment filed, without presenting who holds which login', async () => {
    const job = await newJob('ASG-GET-1')
    const assigned = await assign(job, await asManager(), techA.technicianId)
    expect(assigned.statusCode, assigned.body).toBe(200)

    const response = await getOffer(job, await asManager())
    expect(response.statusCode, response.body).toBe(200)
    const offer = response.json().offer as Record<string, unknown>
    expect(offer.status).toBe('offered')
    expect(offer.technicianId).toBe(techA.technicianId)
    expect(offer.technicianName).toBe(techA.name)
    expect(offer.jobCardId).toBe(job)
    expect(offer.respondedAt).toBeNull()
    expect(offer.answer).toBeNull()
    expect(offer).not.toHaveProperty('userId')
    expect(offer).not.toHaveProperty('offeredBy')
    expect(offer).not.toHaveProperty('supersededAt')
  })
})

describe('POST /jobs/:id/assignment/respond · accept', () => {
  it('moves offered → accepted, audits both sides, and leaves the technician on the job', async () => {
    const job = await newJob('ASG-ACC-1')
    expect((await assign(job, await asManager(), techA.technicianId)).statusCode).toBe(200)
    const offerId = (await offerRows(job))[0]!.id

    const response = await respond(job, await asTechA(), { action: 'accept' })
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json()
    expect(body.status).toBe('accepted')
    expect(body.respondedAt).not.toBeNull()
    expect(body.reason).toBeNull()

    expect(await assignedTech(job)).toBe(techA.technicianId)
    const audits = await auditsForOffer(offerId)
    expect(audits).toHaveLength(1)
    expect(audits[0]!.actorRole).toBe('technician')
    expect((audits[0]!.before as { status: string }).status).toBe('offered')
    expect((audits[0]!.after as { status: string }).status).toBe('accepted')
  })

  it('refuses a second answer on a terminal offer with 422 and changes nothing', async () => {
    const job = await newJob('ASG-ACC-2')
    expect((await assign(job, await asManager(), techA.technicianId)).statusCode).toBe(200)
    expect((await respond(job, await asTechA(), { action: 'accept' })).statusCode).toBe(200)

    const response = await respond(job, await asTechA(), { action: 'reject', reason: 'Changed my mind' })
    expect(response.statusCode, response.body).toBe(422)
    expect(response.json().error.code).toBe('rule_violated')
    expect((await offerRows(job))[0]!.status).toBe('accepted')
    expect(await assignedTech(job)).toBe(techA.technicianId)
  })
})

describe('POST /jobs/:id/assignment/respond · reject', () => {
  it('refuses a rejection with no reason, in the business sentence', async () => {
    const job = await newJob('ASG-REJ-1')
    expect((await assign(job, await asManager(), techA.technicianId)).statusCode).toBe(200)

    const response = await respond(job, await asTechA(), { action: 'reject' })
    expect(response.statusCode, response.body).toBe(422)
    expect(response.json().error.code).toBe('rule_violated')
    expect(response.json().error.message).toMatch(/Say why you cannot take this job/)
    expect((await offerRows(job))[0]!.status).toBe('offered')
    expect(await assignedTech(job)).toBe(techA.technicianId)
  })

  it('returns the job to the unassigned pool in the same transaction', async () => {
    /* The regression for MVP-10 §5.1, fixed by `drizzle/0146`. `0116` widened
     * the WITH CHECK leg of `job_cards.r_own` so a technician may clear
     * `assigned_tech_id`, but PostgreSQL applies a `FOR ALL` policy's USING leg
     * to the new row of an UPDATE too, and that leg still required the row to
     * name them — so this write was refused 42501 and the route answered 403.
     * `0146` states the same rule in both halves and admits a released card to
     * the technician who released it. This case carried `it.fails` until then. */
    const job = await newJob('ASG-REJ-2')
    expect((await assign(job, await asManager(), techA.technicianId)).statusCode).toBe(200)
    const offerId = (await offerRows(job))[0]!.id

    const response = await respond(job, await asTechA(), { action: 'reject', reason: 'No brake press in my bay' })
    expect(response.statusCode, response.body).toBe(200)
    expect(response.json().status).toBe('rejected')
    expect(response.json().reason).toBe('No brake press in my bay')

    expect(await assignedTech(job)).toBeNull()
    const audits = await auditsForOffer(offerId)
    expect(audits).toHaveLength(1)
    expect(audits[0]!.reason).toBe('No brake press in my bay')
    expect((audits[0]!.after as { status: string }).status).toBe('rejected')
  })
})

describe('POST /jobs/:id/assignment/respond · request a change, then answer it', () => {
  it('refuses a change request with no reason, in the business sentence', async () => {
    const job = await newJob('ASG-CHG-1')
    expect((await assign(job, await asManager(), techA.technicianId)).statusCode).toBe(200)

    const response = await respond(job, await asTechA(), { action: 'request_change' })
    expect(response.statusCode, response.body).toBe(422)
    expect(response.json().error.message).toMatch(/Say what needs to change/)
    expect((await offerRows(job))[0]!.status).toBe('offered')
  })

  it('keeps the technician assigned, records the answer, re-offers, and allows the accept', async () => {
    const job = await newJob('ASG-CHG-2')
    const advisor = await asAdvisor()
    expect((await assign(job, advisor, techA.technicianId)).statusCode).toBe(200)

    const asked = await respond(job, await asTechA(), {
      action: 'request_change',
      reason: 'The customer brought the wrong key',
    })
    expect(asked.statusCode, asked.body).toBe(200)
    expect(asked.json().status).toBe('change_requested')
    /* Somebody owes an answer, not a reassignment. */
    expect(await assignedTech(job)).toBe(techA.technicianId)

    const answered = await answerChange(job, advisor, { answer: 'A second key is in the glovebox' })
    expect(answered.statusCode, answered.body).toBe(200)
    expect(answered.json().status).toBe('offered')
    expect(answered.json().answer).toBe('A second key is in the glovebox')
    expect(answered.json().answeredAt).not.toBeNull()

    const accepted = await respond(job, await asTechA(), { action: 'accept' })
    expect(accepted.statusCode, accepted.body).toBe(200)
    expect(accepted.json().status).toBe('accepted')
    expect(await assignedTech(job)).toBe(techA.technicianId)
  })

  it('refuses to answer when no change request is open, with 409', async () => {
    const job = await newJob('ASG-CHG-3')
    expect((await assign(job, await asManager(), techA.technicianId)).statusCode).toBe(200)
    expect((await respond(job, await asTechA(), { action: 'accept' })).statusCode).toBe(200)

    const response = await answerChange(job, await asManager(), { answer: 'Nothing to answer' })
    expect(response.statusCode, response.body).toBe(409)
    expect(response.json().error.code).toBe('conflict')
  })
})

describe('respond · only the technician the job was offered to', () => {
  it('refuses a manager who is also a technician, 403, because the permission is not the identity', async () => {
    const job = await newJob('ASG-ID-1')
    expect((await assign(job, await asManager(), techA.technicianId)).statusCode).toBe(200)

    const response = await respond(job, await asManagerTech(), { action: 'accept' })
    expect(response.statusCode, response.body).toBe(403)
    expect(response.json().error.code).toBe('forbidden')
    expect(response.json().error.message).toMatch(/offered to another technician/)
    expect((await offerRows(job))[0]!.status).toBe('offered')
  })

  it('refuses a caller with jobcards:e who has no technician record, 422', async () => {
    const job = await newJob('ASG-ID-2')
    expect((await assign(job, await asManager(), techA.technicianId)).statusCode).toBe(200)

    const response = await respond(job, await asManager(), { action: 'accept' })
    expect(response.statusCode, response.body).toBe(422)
    expect(response.json().error.code).toBe('rule_violated')
    expect(response.json().error.message).toMatch(/not linked to a technician record/)
    expect((await offerRows(job))[0]!.status).toBe('offered')
  })
})

describe('respond · RBAC and scope', () => {
  /* jobcards: qc 'va', accountant 'vx', hr '' — none holds e. frontdesk left
   * this list when the role-handoff audit (23 Nov 2026) granted it `e` to
   * complete check-in. */
  it.each(['qc', 'accountant', 'hr'] as RoleId[])(
    'refuses %s with 403 and leaves the offer untouched',
    async (role) => {
      const job = await newJob(`ASG-RBAC-${role}`)
      expect((await assign(job, await asManager(), techA.technicianId)).statusCode).toBe(200)

      const response = await respond(job, await harness.token(role), { action: 'accept' })
      expect(response.statusCode, response.body).toBe(403)
      expect(response.json().error.code).toBe('forbidden')
      expect((await offerRows(job))[0]!.status).toBe('offered')
    },
  )

  it('refuses the read to a role without jobcards:v (hr), 403', async () => {
    const job = await newJob('ASG-RBAC-HR-GET')
    const response = await getOffer(job, await harness.token('hr'))
    expect(response.statusCode, response.body).toBe(403)
  })

  it("a neighbour organization gets 404 on the read and the answer — never 403", async () => {
    const job = await newJob('ASG-TEN-1')
    expect((await assign(job, await asManager(), techA.technicianId)).statusCode).toBe(200)

    const read = await getOffer(job, await asNeighbourOwner())
    expect(read.statusCode, read.body).toBe(404)
    const write = await respond(job, await asNeighbourOwner(), { action: 'accept' })
    expect(write.statusCode, write.body).toBe(404)
    expect((await offerRows(job))[0]!.status).toBe('offered')
  })

  it("a manager of another branch gets 404 on the read — branch scope narrows it", async () => {
    const job = await newJob('ASG-BR-1')
    expect((await assign(job, await asManager(), techA.technicianId)).statusCode).toBe(200)

    const response = await getOffer(job, await asSecondBranchManager())
    expect(response.statusCode, response.body).toBe(404)
    expect(response.json().error.code).toBe('not_found')
  })
})

describe('assignment · history survives a reassignment', () => {
  it('supersedes the old offer rather than deleting it, and exposes only the live one', async () => {
    const job = await newJob('ASG-HIS-1')
    expect((await assign(job, await asManager(), techA.technicianId)).statusCode).toBe(200)

    expect((await assign(job, await asManager(), techB.technicianId)).statusCode).toBe(200)
    const live = await getOffer(job, await asManager())
    expect(live.json().offer.technicianId).toBe(techB.technicianId)
    expect(live.json().offer.status).toBe('offered')

    const rows = await offerRows(job)
    expect(rows).toHaveLength(2)
    expect(rows[0]!.status).toBe('offered')
    expect(rows[0]!.superseded_at).not.toBeNull()
    expect(rows[1]!.status).toBe('offered')
    expect(rows[1]!.superseded_at).toBeNull()
    expect(await assignedTech(job)).toBe(techB.technicianId)

    const accepted = await respond(job, await asTechB(), { action: 'accept' })
    expect(accepted.statusCode, accepted.body).toBe(200)
    expect(accepted.json().status).toBe('accepted')
  })
})

/** The safety case for `drizzle/0146`. The migration admits a released job card
 *  to the technician who released it — `assigned_tech_id IS NULL AND
 *  updated_by = app_user()` — and the reason that is not a widening of the
 *  unassigned pool is asserted here rather than argued in the migration's
 *  comment. That file's own header explains why: `0116` carried a correct-
 *  sounding argument for the wrong half of the policy for thirty migrations,
 *  because nothing executed it. */
describe('POST /jobs/:id/assignment/respond · reject · what the release clause does not open', () => {
  /** Assigns the card to A, has A decline it, and returns the released card. */
  async function releasedByTechA(code: string): Promise<string> {
    const job = await newJob(code)
    expect((await assign(job, await asManager(), techA.technicianId)).statusCode).toBe(200)
    const declined = await respond(job, await asTechA(), {
      action: 'reject',
      reason: 'No brake press in my bay',
    })
    expect(declined.statusCode, declined.body).toBe(200)
    expect(await assignedTech(job)).toBeNull()
    return job
  }

  it('leaves the released card reachable by the technician who released it', async () => {
    const job = await releasedByTechA('ASG-REL-1')
    /* Not an assertion about what the offer says — only that the row is still
     * visible, which is the clause doing its work. `loadJob` is what answers
     * 404 when RLS hides it. */
    const response = await getOffer(job, await asTechA())
    expect(response.statusCode, response.body).toBe(200)
  })

  it('keeps the released card invisible to another technician — 404, never 403', async () => {
    const job = await releasedByTechA('ASG-REL-2')

    const read = await getOffer(job, await asTechB())
    expect(read.statusCode, read.body).toBe(404)
    expect(read.json().error.code).toBe('not_found')
  })

  it('does not let another technician take a released card', async () => {
    const job = await releasedByTechA('ASG-REL-3')

    const grab = await assign(job, await asTechB(), techB.technicianId)
    expect(grab.statusCode, grab.body).toBe(404)
    expect(await assignedTech(job)).toBeNull()
  })

  it('does not let a technician take a card from the pool they never held', async () => {
    const job = await newJob('ASG-REL-4')

    const read = await getOffer(job, await asTechA())
    expect(read.statusCode, read.body).toBe(404)
    const grab = await assign(job, await asTechA(), techA.technicianId)
    expect(grab.statusCode, grab.body).toBe(404)
    expect(await assignedTech(job)).toBeNull()
  })

  it('refuses a release that does not claim authorship, at the database', async () => {
    const job = await newJob('ASG-REL-5')
    expect((await assign(job, await asManager(), techA.technicianId)).statusCode).toBe(200)

    /* The clause admits the new row only when the caller owns it. Clearing the
     * assignee without stamping `updated_by` produces a row the policy hides,
     * and PostgreSQL refuses it with 42501 rather than writing a card nobody
     * narrow can see. No route can send this statement — `/assignment/respond`
     * sets `updatedBy` in the same UPDATE — so it is written directly. */
    expect(
      await rejectionOf(techA.userId, sql`update job_cards set assigned_tech_id = null where id = ${job}`),
    ).toBe('42501')

    expect(await assignedTech(job)).toBe(techA.technicianId)
  })
})
