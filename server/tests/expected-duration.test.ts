/** CC-02: expected duration on assignment, the suggestion, and the comeback
 *  link (checklist W3).
 *
 *  What this proves, and what it deliberately leaves to the pure tests:
 *
 *   - the **role gate** (D-094) refuses an assignment from a role the garage
 *     left off its list, and allows one from a role on it — the brief's "role
 *     setting enforced on assign";
 *   - the duration is **recorded with its source and setter**, and a
 *     reassignment does not silently rewrite one that is already there;
 *   - the **standard job time** comes off the canned job that declares itself
 *     the standard for the service, and a second canned job cannot claim the
 *     same service;
 *   - the **suggestion** appears only after three completed jobs of the service
 *     have a net time, and auto-fill writes it when the garage asked for that;
 *   - the **comeback link** refuses a self-link and a job in another tenant,
 *     and a cross-tenant target reads as 404 rather than 403.
 *
 *  The arithmetic — the median, and all six KPI formulas — is not tested here.
 *  It is pure and has no database in it, so it is tested with fixed numbers in
 *  `app/tests/technician-kpis.test.ts`, which runs without PostgreSQL. A
 *  formula test that needs a database proves the plumbing, not the formula.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { DbHandle } from '../src/db/client'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

type Tx = Parameters<Parameters<DbHandle['db']['transaction']>[0]>[0]

/** The service these fixtures use. `body_paint` is chosen because the seeded
 *  job cards do not use it and the seed inserts no `job_time_entries` at all,
 *  so the suggestion's sample count is exactly what this file inserts. If a
 *  later seed adds body-paint timers, the sample-count assertion below fails
 *  loudly — which is the right failure, not a silently weakened one. */
const SERVICE = 'body_paint'

async function asOrg<T>(orgId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return fn(tx)
  })
}

function putDecision(key: string, value: unknown, bearer: string) {
  return harness.app.inject({
    method: 'PUT',
    url: `/api/v1/org-decisions/${key}`,
    headers: { authorization: `Bearer ${bearer}` },
    payload: { value } as object,
  })
}

function assign(jobId: string, bearer: string, body: object) {
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1/jobs/${jobId}/assign`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: body,
  })
}

function advice(jobId: string, bearer: string) {
  return harness.app.inject({
    method: 'GET',
    url: `/api/v1/jobs/${jobId}/expected-duration`,
    headers: { authorization: `Bearer ${bearer}` },
  })
}

function comeback(jobId: string, bearer: string, redoesJobCardId: string | null) {
  return harness.app.inject({
    method: 'PUT',
    url: `/api/v1/jobs/${jobId}/comeback`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: { redoesJobCardId },
  })
}

async function insertJob(options: { status?: string; orgId?: string; branchId?: string | null } = {}) {
  const id = ulid()
  const orgId = options.orgId ?? SEED.orgId
  const branchId = options.branchId === undefined ? SEED.mainBranchId : options.branchId
  await asOrg(orgId, async (tx) => {
    await tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage)
      values (${id}, ${orgId}, ${branchId}, ${`CC02-${id.slice(-6)}`}, 'Duration Fixture', 'Toyota Camry',
              ${SERVICE}, ${options.status ?? 'pending'}, 'checkin')
    `)
  })
  return id
}

/** A completed job of `SERVICE` whose timer recorded `netMinutes`. Two rows:
 *  the job card and one stopped `job_time_entries` row, which is where CC-01
 *  writes the net time the suggestion is a median of. */
async function insertCompletedJobWithNet(netMinutes: number): Promise<string> {
  const jobId = await insertJob({ status: 'completed' })
  const entryId = ulid()
  const technicianId = await anyTechnicianId()
  await asOrg(SEED.orgId, async (tx) => {
    await tx.execute(sql`
      insert into job_time_entries
        (id, org_id, branch_id, technician_id, technician_name, user_id, job_card_id, job_code,
         started_at, ended_at, status, paused_minutes, net_minutes)
      values (${entryId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${technicianId}, 'Duration Fixture',
              ${SEED.techUserId}, ${jobId}, ${`CC02-${jobId.slice(-6)}`},
              now() - interval '3 hours', now() - interval '1 hour', 'stopped', 0, ${netMinutes})
    `)
  })
  return jobId
}

async function readJob(jobId: string) {
  return asOrg(SEED.orgId, async (tx) => {
    const rows = (await tx.execute(sql`
      select expected_minutes, expected_source, expected_set_by, expected_set_at, assigned_tech_id, redoes_job_card_id
      from job_cards where id = ${jobId}
    `)) as unknown as {
      expected_minutes: number | null
      expected_source: string | null
      expected_set_by: string | null
      expected_set_at: Date | null
      assigned_tech_id: string | null
      redoes_job_card_id: string | null
    }[]
    return rows[0]!
  })
}

async function anyTechnicianId(): Promise<string> {
  return asOrg(SEED.orgId, async (tx) => {
    const rows = (await tx.execute(
      sql`select id from technicians where deleted_at is null order by id limit 1`,
    )) as unknown as { id: string }[]
    return rows[0]!.id
  })
}

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('POST /jobs/:id/assign — the expected duration', () => {
  it('records the duration, its source and who set it', async () => {
    const owner = await harness.token('owner')
    const jobId = await insertJob()
    const res = await assign(jobId, owner, {
      techId: await anyTechnicianId(),
      expected: { minutes: 90, source: 'manual' },
    })
    expect(res.statusCode, res.body).toBe(200)

    const row = await readJob(jobId)
    expect(row.expected_minutes).toBe(90)
    expect(row.expected_source).toBe('manual')
    expect(row.expected_set_by).not.toBeNull()
    expect(row.expected_set_at).not.toBeNull()
  })

  it('leaves the duration unset when none is sent and the garage has not asked for auto-fill', async () => {
    const owner = await harness.token('owner')
    const jobId = await insertJob()
    const res = await assign(jobId, owner, { techId: await anyTechnicianId() })
    expect(res.statusCode, res.body).toBe(200)

    const row = await readJob(jobId)
    /* Null, not a guess: the efficiency KPI is then withheld for this job
     * rather than computed against a number nobody stated. */
    expect(row.expected_minutes).toBeNull()
    expect(row.expected_source).toBeNull()
  })

  it('refuses minutes without a source', async () => {
    const owner = await harness.token('owner')
    const jobId = await insertJob()
    const res = await assign(jobId, owner, {
      techId: await anyTechnicianId(),
      expected: { minutes: 90 },
    })
    expect(res.statusCode, res.body).toBe(400)
  })

  it('refuses a duration of zero — "not stated" is the absence of one, not zero', async () => {
    const owner = await harness.token('owner')
    const jobId = await insertJob()
    const res = await assign(jobId, owner, {
      techId: await anyTechnicianId(),
      expected: { minutes: 0, source: 'manual' },
    })
    expect(res.statusCode, res.body).toBe(400)
  })

  it('does not rewrite a duration already on the card when the job is reassigned', async () => {
    const owner = await harness.token('owner')
    const techId = await anyTechnicianId()
    const jobId = await insertJob()
    await assign(jobId, owner, { techId, expected: { minutes: 120, source: 'manual' } })

    const again = await assign(jobId, owner, { techId })
    expect(again.statusCode, again.body).toBe(200)
    const row = await readJob(jobId)
    /* An expectation set before the work started is the one the work should be
     * measured against; a reassignment is not a re-estimate. */
    expect(row.expected_minutes).toBe(120)
    expect(row.expected_source).toBe('manual')
  })
})

describe('the per-garage role setting (D-094)', () => {
  it('refuses a role the garage left off the list, and allows one on it', async () => {
    const owner = await harness.token('owner')
    const set = await putDecision('workshop.expectedDurationRoles', ['manager'], owner)
    expect(set.statusCode, set.body).toBe(200)

    const techId = await anyTechnicianId()
    const jobId = await insertJob()

    /* An advisor holds `jobcards:e` in the matrix, so this 403 is the garage's
     * own role list refusing the assignment and not the permission check. */
    const advisor = await assign(jobId, await harness.token('advisor'), { techId })
    expect(advisor.statusCode, advisor.body).toBe(403)

    const manager = await assign(jobId, await harness.token('manager'), { techId })
    expect(manager.statusCode, manager.body).toBe(200)

    /* The owner is not exempt: a list that silently excused the one role most
     * likely to be audited would be decorative. */
    const ownerAssign = await assign(await insertJob(), owner, { techId })
    expect(ownerAssign.statusCode, ownerAssign.body).toBe(403)

    const reopened = await putDecision(
      'workshop.expectedDurationRoles',
      ['owner', 'manager', 'advisor', 'technician'],
      owner,
    )
    expect(reopened.statusCode, reopened.body).toBe(200)
  })
})

describe('GET /jobs/:id/expected-duration', () => {
  it('offers the canned job’s standard time, and says no suggestion exists yet', async () => {
    const owner = await harness.token('owner')
    const cannedId = ulid()
    await asOrg(SEED.orgId, async (tx) => {
      await tx.execute(sql`
        insert into canned_jobs (id, org_id, branch_id, name, active, price_halalas, line_count, service, standard_minutes)
        values (${cannedId}, ${SEED.orgId}, null, 'Body & Paint — standard', true, 0, 0, ${SERVICE}, 240)
      `)
    })

    const res = await advice(await insertJob(), owner)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json()
    expect(body.service).toBe(SERVICE)
    expect(body.standardMinutes).toBe(240)
    expect(body.minSamples).toBe(3)
    expect(body.suggestedMinutes).toBeNull()
    expect(body.sampleCount).toBe(0)
    expect(body.prefill).toBe(240)
    expect(body.prefillSource).toBe('standard')
    expect(body.mayAssign).toBe(true)
  })

  it('refuses a second canned job claiming the standard time for the same service', async () => {
    /* Inserted in SQL rather than through `POST /canned-jobs`, because the
     * subject here is the partial unique index — the rule that makes the
     * prefill resolve one number — and not the route that happens to write
     * through it. The route's own validation is covered by canned-jobs.test.ts. */
    const second = ulid()
    await expect(
      asOrg(SEED.orgId, async (tx) => {
        await tx.execute(sql`
          insert into canned_jobs (id, org_id, branch_id, name, active, price_halalas, line_count, service, standard_minutes)
          values (${second}, ${SEED.orgId}, null, 'Body & Paint — rival', true, 0, 0, ${SERVICE}, 300)
        `)
      }),
    ).rejects.toThrow()
  })

  it('suggests the median net time once three completed jobs of the service have one', async () => {
    const owner = await harness.token('owner')
    const jobId = await insertJob()

    await insertCompletedJobWithNet(200)
    await insertCompletedJobWithNet(260)
    const twoSamples = (await advice(jobId, owner)).json()
    expect(twoSamples.sampleCount).toBe(2)
    /* Two jobs are not history: nothing is offered, rather than a weaker
     * number dressed up as one. */
    expect(twoSamples.suggestedMinutes).toBeNull()

    await insertCompletedJobWithNet(230)
    const threeSamples = (await advice(jobId, owner)).json()
    expect(threeSamples.sampleCount).toBe(3)
    expect(threeSamples.suggestedMinutes).toBe(230)
    /* Auto-fill is off, so the canned job's standard time is still what the
     * screen prefills — the suggestion is reported beside it, not instead. */
    expect(threeSamples.prefillSource).toBe('standard')
  })

  it('auto-fills the suggestion on assignment once the garage switches it on', async () => {
    const owner = await harness.token('owner')
    const set = await putDecision('workshop.expectedDurationAutoFill', true, owner)
    expect(set.statusCode, set.body).toBe(200)

    const jobId = await insertJob()
    const res = await assign(jobId, owner, { techId: await anyTechnicianId() })
    expect(res.statusCode, res.body).toBe(200)

    const row = await readJob(jobId)
    expect(row.expected_minutes).toBe(230)
    expect(row.expected_source).toBe('suggested')
  })
})

describe('PUT /jobs/:id/comeback', () => {
  it('links a job to the job it redoes, and unlinks it again', async () => {
    const owner = await harness.token('owner')
    const original = await insertJob({ status: 'completed' })
    const repeat = await insertJob()

    const linked = await comeback(repeat, owner, original)
    expect(linked.statusCode, linked.body).toBe(200)
    expect((await readJob(repeat)).redoes_job_card_id).toBe(original)

    const unlinked = await comeback(repeat, owner, null)
    expect(unlinked.statusCode, unlinked.body).toBe(200)
    expect((await readJob(repeat)).redoes_job_card_id).toBeNull()
  })

  it('refuses a job card as its own comeback', async () => {
    const owner = await harness.token('owner')
    const jobId = await insertJob()
    const res = await comeback(jobId, owner, jobId)
    expect(res.statusCode, res.body).toBe(422)
    expect(res.json().error.code).toBe('rule_violated')
  })

  it('reports a job card in another tenant as absent — 404, never 403', async () => {
    const owner = await harness.token('owner')
    const foreign = await insertJob({ orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const res = await comeback(await insertJob(), owner, foreign)
    /* A 403 would confirm the record exists, which is the fact isolation
     * protects. The row is invisible under this tenant's RLS, so it is absent. */
    expect(res.statusCode, res.body).toBe(404)
  })
})
