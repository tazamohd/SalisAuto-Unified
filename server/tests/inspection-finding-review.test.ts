/** GL-06 — the findings review flow: photo finding to customer decision.
 *
 *  A technician attaches a photo to a finding and asks for a check; a
 *  supervisor decides whether the customer should hear about it; the service
 *  advisor rewrites the wording, sets the price and puts it on an estimate
 *  line; the customer answers through the estimate's own approval paths, and
 *  a decline lands in `declined_jobs`.
 *
 *  Against a real PostgreSQL, because two of the three fences are database
 *  objects: the CHECKs that refuse an unstamped stage, and the RLS predicate
 *  that keeps every unreleased finding (and its photos) away from a customer.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { memoryTransport, type MemoryTransport } from '../src/auth/otp'
import { customers, declinedJobs, estimateLines, estimates, inspectionFindings } from '../src/db/schema'
import { systemPrincipal, withTenant, type Tx } from '../src/db/tenant'
import { insertUser, SEED, startHarness, type Harness } from './harness'

let harness: Harness
let transport: MemoryTransport
let customer: { id: string; name: string; phone: string }

const TECH = '01JGL06REVIEWTECHN0000001'
const ADVISOR = '01JGL06REVIEWADVSR0000001'
const SUPERVISOR = '01JGL06REVIEWSUPRV0000001'
const CUSTOMER_USER = '01JGL06REVIEWCUSTM0000001'

const PHOTO = Buffer.from('gl06-photo-evidence-bytes')
const BOUNDARY = '----gl06ReviewBoundary'

function inSeedOrg<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withTenant(harness.handle.db, systemPrincipal(SEED.orgId, 'test'), fn)
}

beforeAll(async () => {
  transport = memoryTransport()
  harness = await startHarness({ otpTransport: transport })
  /* EST-0230's customer: the seeded customer with a phone on file, which the
   * public approval link needs to send its code to. */
  const row = await inSeedOrg(async (tx) => {
    const [found] = await tx
      .select({ id: customers.id, name: customers.name, phone: customers.phone })
      .from(estimates)
      .innerJoin(customers, eq(customers.id, estimates.customerId))
      .where(eq(estimates.code, 'EST-0230'))
      .limit(1)
    return found
  })
  if (!row?.phone) throw new Error('seeded EST-0230 names no customer with a phone')
  customer = { id: row.id, name: row.name, phone: row.phone }
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const tech = () => harness.token('technician', { sub: TECH })
const advisor = () => harness.token('advisor', { sub: ADVISOR })
const supervisor = () => harness.token('manager', { sub: SUPERVISOR })
const customerToken = () => harness.token('customer', { sub: CUSTOMER_USER, customerId: customer.id })

async function call(method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

async function uploadPhoto(findingId: string, bearer: string) {
  const pre = `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="finding.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`
  const res = await harness.app.inject({
    method: 'POST',
    url: `/api/v1/inspection-findings/${findingId}/media`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
    payload: Buffer.concat([Buffer.from(pre), PHOTO, Buffer.from(`\r\n--${BOUNDARY}--\r\n`)]),
  })
  expect(res.statusCode, res.body).toBe(201)
  return (res.json() as { _id: string })._id
}

/** A job card for the test customer, assigned to the test technician. */
async function freshJob(code: string): Promise<string> {
  const techRowId = ulid()
  const jobId = ulid()
  await inSeedOrg(async (tx) => {
      /* `technicians_user_fk` (0142) is composite and tenant-scoped, so the
       * principal this technician is has to exist as a row first. */
    await insertUser(tx, { id: TECH, name: 'GL-06 Technician' })
    await tx.execute(sql`
      insert into technicians (id, org_id, branch_id, name, user_id)
      values (${techRowId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'GL-06 Technician', ${TECH})
    `)
    await tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_id, customer_name, vehicle_label, service, status, stage, assigned_tech_id)
      values (${jobId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${code}, ${customer.id}, ${customer.name}, 'Toyota Camry', 'general', 'in_progress', 'inspection', ${techRowId})
    `)
  })
  return jobId
}

async function freshEstimate(jobId: string): Promise<string> {
  const res = await call('POST', '/estimates', await advisor(), {
    jobCardId: jobId,
    customerId: customer.id,
    customerName: customer.name,
    vehicleLabel: 'Toyota Camry',
    lines: [{ description: 'Oil service', kind: 'labour', qty: 1, unitPriceHalalas: 20_000 }],
  })
  expect(res.statusCode, res.body).toBe(201)
  return (res.json() as { _id: string })._id
}

async function record(jobId: string, item = 'Front brake pads'): Promise<string> {
  const res = await call('POST', `/job-cards/${jobId}/inspection-findings`, await tech(), {
    category: 'Brakes & Suspension',
    item,
    severity: 'attention',
    internalNote: 'SHOP-ONLY: pads at 3mm.',
    customerNote: 'Technician draft wording.',
  })
  expect(res.statusCode, res.body).toBe(201)
  return (res.json() as { _id: string })._id
}

async function requestCheck(findingId: string) {
  await uploadPhoto(findingId, await tech())
  const res = await call('POST', `/inspection-findings/${findingId}/request-check`, await tech(), {
    note: 'Worth replacing this visit?',
  })
  expect(res.statusCode, res.body).toBe(200)
  return res
}

async function supervise(findingId: string, decision: 'approve' | 'decline' = 'approve') {
  const res = await call('POST', `/inspection-findings/${findingId}/supervisor-decision`, await supervisor(), {
    decision,
    note: decision === 'decline' ? 'Within tolerance; not worth raising.' : 'Customer should hear this.',
  })
  expect(res.statusCode, res.body).toBe(200)
  return res
}

async function release(findingId: string, estimateId: string, priceHalalas = 45_000) {
  const res = await call('POST', `/inspection-findings/${findingId}/advisor-release`, await advisor(), {
    estimateId,
    customerNote: 'Your front brake pads are worn and should be replaced for safety.',
    lineDescription: 'Replace front brake pads',
    lineDescriptionAr: 'استبدال فحمات الفرامل الأمامية',
    priceHalalas,
  })
  expect(res.statusCode, res.body).toBe(200)
  return res
}

async function findingRow(id: string) {
  const [row] = await inSeedOrg((tx) => tx.select().from(inspectionFindings).where(eq(inspectionFindings.id, id)))
  if (!row) throw new Error(`finding ${id} not found`)
  return row
}

describe('the full flow', () => {
  it('walks technician → supervisor → advisor, stamping each stage, and prices the finding onto the estimate', async () => {
    const jobId = await freshJob('GL06-FLOW-1')
    const estimateId = await freshEstimate(jobId)
    const findingId = await record(jobId)

    const checked = (await requestCheck(findingId)).json() as Record<string, unknown>
    expect(checked.reviewStatus).toBe('check_requested')
    expect(checked.checkRequestedBy).toBe(TECH)
    expect(checked.checkRequestedAt).toEqual(expect.any(String))

    const decided = (await supervise(findingId)).json() as Record<string, unknown>
    expect(decided.reviewStatus).toBe('supervisor_approved')
    expect(decided.supervisorDecidedBy).toBe(SUPERVISOR)
    expect(decided.supervisorDecidedAt).toEqual(expect.any(String))

    const released = (await release(findingId, estimateId, 45_000)).json() as Record<string, unknown>
    expect(released.reviewStatus).toBe('advisor_released')
    expect(released.advisorReleasedBy).toBe(ADVISOR)
    expect(released.advisorReleasedAt).toEqual(expect.any(String))
    expect(released.customerPriceHalalas).toBe(45_000)
    expect(released.customerNote).toMatch(/replaced for safety/)
    expect(released.estimateLineId).toEqual(expect.any(String))

    /* The estimate now carries the advisor's line, at the advisor's price,
     * and its totals were recomputed from both lines. */
    const [line] = await inSeedOrg((tx) =>
      tx.select().from(estimateLines).where(eq(estimateLines.id, String(released.estimateLineId))),
    )
    expect(line?.estimateId).toBe(estimateId)
    expect(line?.unitPriceHalalas).toBe(45_000)
    expect(line?.description).toBe('Replace front brake pads')
    const [estimate] = await inSeedOrg((tx) => tx.select().from(estimates).where(eq(estimates.id, estimateId)))
    expect(estimate?.subtotalHalalas).toBe(65_000)
  })
})

describe('no gate can be skipped', () => {
  it('refuses a check request with no photo attached', async () => {
    const jobId = await freshJob('GL06-SKIP-1')
    const findingId = await record(jobId)
    const res = await call('POST', `/inspection-findings/${findingId}/request-check`, await tech(), {})
    expect(res.statusCode, res.body).toBe(422)
    expect((await findingRow(findingId)).reviewStatus).toBe('recorded')
  })

  it('refuses a supervisor decision before a check was requested', async () => {
    const jobId = await freshJob('GL06-SKIP-2')
    const findingId = await record(jobId)
    const res = await call('POST', `/inspection-findings/${findingId}/supervisor-decision`, await supervisor(), {
      decision: 'approve',
    })
    expect(res.statusCode, res.body).toBe(422)
    expect((await findingRow(findingId)).reviewStatus).toBe('recorded')
  })

  it('refuses an advisor release straight from recorded, and from an undecided check', async () => {
    const jobId = await freshJob('GL06-SKIP-3')
    const estimateId = await freshEstimate(jobId)
    const findingId = await record(jobId)
    const body = {
      estimateId,
      customerNote: 'Skipped the supervisor.',
      lineDescription: 'Should never be added',
      priceHalalas: 1_000,
    }

    const fromRecorded = await call('POST', `/inspection-findings/${findingId}/advisor-release`, await advisor(), body)
    expect(fromRecorded.statusCode, fromRecorded.body).toBe(422)

    await requestCheck(findingId)
    const fromCheck = await call('POST', `/inspection-findings/${findingId}/advisor-release`, await advisor(), body)
    expect(fromCheck.statusCode, fromCheck.body).toBe(422)

    /* Neither refusal left a line on the estimate. */
    const lines = await inSeedOrg((tx) =>
      tx.select().from(estimateLines).where(and(eq(estimateLines.estimateId, estimateId), isNull(estimateLines.deletedAt))),
    )
    expect(lines.map((l) => l.description)).not.toContain('Should never be added')
  })

  it('treats "not worth telling" as final, and requires the note that says why', async () => {
    const jobId = await freshJob('GL06-SKIP-4')
    const estimateId = await freshEstimate(jobId)
    const findingId = await record(jobId)
    await requestCheck(findingId)

    const noNote = await call('POST', `/inspection-findings/${findingId}/supervisor-decision`, await supervisor(), {
      decision: 'decline',
    })
    expect(noNote.statusCode, noNote.body).toBe(400)

    const declined = (await supervise(findingId, 'decline')).json() as Record<string, unknown>
    expect(declined.reviewStatus).toBe('supervisor_declined')
    expect(declined.supervisorNote).toMatch(/tolerance/)

    const releaseAnyway = await call('POST', `/inspection-findings/${findingId}/advisor-release`, await advisor(), {
      estimateId,
      customerNote: 'Overriding the supervisor.',
      lineDescription: 'Override',
      priceHalalas: 1_000,
    })
    expect(releaseAnyway.statusCode, releaseAnyway.body).toBe(422)
  })

  it('does not let the person who asked for the check answer it', async () => {
    const jobId = await freshJob('GL06-SKIP-5')
    const findingId = await record(jobId)
    await uploadPhoto(findingId, await advisor())
    const asked = await call('POST', `/inspection-findings/${findingId}/request-check`, await advisor(), {})
    expect(asked.statusCode, asked.body).toBe(200)
    const selfDecided = await call('POST', `/inspection-findings/${findingId}/supervisor-decision`, await advisor(), {
      decision: 'approve',
    })
    expect(selfDecided.statusCode, selfDecided.body).toBe(403)
    expect((await findingRow(findingId)).reviewStatus).toBe('check_requested')
  })

  it('refuses a technician the supervisor decision', async () => {
    const jobId = await freshJob('GL06-SKIP-6')
    const findingId = await record(jobId)
    await requestCheck(findingId)
    const res = await call('POST', `/inspection-findings/${findingId}/supervisor-decision`, await tech(), {
      decision: 'approve',
    })
    expect(res.statusCode).toBe(403)
  })

  it('cannot move the review status through the generic PATCH', async () => {
    const jobId = await freshJob('GL06-SKIP-7')
    const findingId = await record(jobId)
    const res = await call('PATCH', `/inspection-findings/${findingId}`, await advisor(), {
      reviewStatus: 'advisor_released',
      severity: 'urgent',
    })
    /* Whatever the generic route does with the unknown key, the stage stays. */
    expect([200, 400, 422]).toContain(res.statusCode)
    expect((await findingRow(findingId)).reviewStatus).toBe('recorded')
  })

  it('freezes the customer wording once the advisor has released it', async () => {
    const jobId = await freshJob('GL06-SKIP-8')
    const estimateId = await freshEstimate(jobId)
    const findingId = await record(jobId)
    await requestCheck(findingId)
    await supervise(findingId)
    await release(findingId, estimateId)

    const rewrite = await call('PATCH', `/inspection-findings/${findingId}`, await tech(), {
      customerNote: 'Unreviewed technician wording.',
    })
    expect(rewrite.statusCode, rewrite.body).toBe(409)
    expect((await findingRow(findingId)).customerNote).toMatch(/replaced for safety/)
  })

  it('refuses, in the database itself, a released state with no supervisor or advisor stamps', async () => {
    const jobId = await freshJob('GL06-SKIP-9')
    const findingId = await record(jobId)
    const failure = await inSeedOrg((tx) =>
      tx.execute(sql`update inspection_findings set review_status = 'advisor_released' where id = ${findingId}`),
    ).then(
      () => null,
      (error: unknown) => error as { code?: string; cause?: { code?: string; constraint_name?: string } },
    )
    /* drizzle wraps the driver error; the PostgreSQL fields are on `cause`. */
    const pg = failure?.cause ?? failure
    expect(pg?.code, 'expected a check_violation').toBe('23514')
    /* Three of the stamp CHECKs fail at once here; PostgreSQL names whichever
     * it evaluates first, so the assertion is on the family, not one name. */
    expect((pg as { constraint_name?: string } | null)?.constraint_name).toMatch(/^inspection_findings_\w+_stamped$/)
    expect((await findingRow(findingId)).reviewStatus).toBe('recorded')
  })
})

describe('the customer sees only advisor-released findings', () => {
  it('hides every earlier stage — rows and photos — from the report and the generic list', async () => {
    const jobId = await freshJob('GL06-VIS-1')
    const estimateId = await freshEstimate(jobId)

    const recorded = await record(jobId, 'Recorded only')
    const asked = await record(jobId, 'Check requested')
    await requestCheck(asked)
    const approved = await record(jobId, 'Supervisor approved')
    await requestCheck(approved)
    await supervise(approved)
    const notTold = await record(jobId, 'Supervisor declined')
    await requestCheck(notTold)
    await supervise(notTold, 'decline')
    const released = await record(jobId, 'Advisor released')
    await requestCheck(released)
    await supervise(released)
    await release(released, estimateId)

    const bearer = await customerToken()
    const report = await call('GET', `/jobs/${jobId}/health-check-report`, bearer)
    expect(report.statusCode, report.body).toBe(200)
    const body = report.json() as { findings: { id: string; media: { id: string }[] }[] }
    expect(body.findings.map((f) => f.id)).toEqual([released])
    expect(body.findings[0]?.media).toHaveLength(1)
    expect(report.body).not.toMatch(/SHOP-ONLY|Worth replacing|Customer should hear/)

    const list = await call('GET', `/inspection-findings?filter[jobCardId]=${jobId}`, bearer)
    expect(list.statusCode, list.body).toBe(200)
    const rows = (list.json() as { rows: { _id: string; checkRequestNote: unknown; supervisorNote: unknown }[] }).rows
    expect(rows.map((r) => r._id)).toEqual([released])
    expect(rows[0]?.checkRequestNote).toBeNull()
    expect(rows[0]?.supervisorNote).toBeNull()

    for (const hidden of [recorded, asked, approved, notTold]) {
      const direct = await call('GET', `/inspection-findings/${hidden}`, bearer)
      expect(direct.statusCode, hidden).toBe(404)
    }

    /* A photo of an unreleased finding is unreachable too. */
    const media = await inSeedOrg((tx) =>
      tx.execute(sql`select id from inspection_media where finding_id = ${approved} limit 1`),
    )
    const mediaId = String((media as unknown as { id: string }[])[0]?.id)
    const photo = await call('GET', `/inspection-media/${mediaId}/file`, bearer)
    expect(photo.statusCode).toBe(404)
  })

  it('lets staff see every stage, so the queues work', async () => {
    const jobId = await freshJob('GL06-VIS-2')
    const findingId = await record(jobId)
    await requestCheck(findingId)
    const queue = await call('GET', `/inspection-findings?filter[reviewStatus]=check_requested`, await supervisor())
    expect(queue.statusCode, queue.body).toBe(200)
    const ids = (queue.json() as { rows: { _id: string }[] }).rows.map((r) => r._id)
    expect(ids).toContain(findingId)
  })
})

describe("the customer's answer", () => {
  async function releasedOnFreshEstimate(code: string) {
    const jobId = await freshJob(code)
    const estimateId = await freshEstimate(jobId)
    const findingId = await record(jobId)
    await requestCheck(findingId)
    await supervise(findingId)
    const released = (await release(findingId, estimateId)).json() as { estimateLineId: string }
    return { jobId, estimateId, findingId, lineId: released.estimateLineId }
  }

  it('a staff-recorded line decline declines the finding and feeds declined jobs', async () => {
    const { estimateId, findingId, lineId } = await releasedOnFreshEstimate('GL06-ANS-1')
    /* Recording a line decline is gated on `estimates:a` (manager, owner),
     * which advisor does not hold — `declined-jobs.test.ts` pins that refusal.
     * So the staff decline is recorded by the manager persona. */
    const res = await call('POST', `/estimates/${estimateId}/lines/${lineId}/decline`, await supervisor(), {
      reasonCategory: 'cost',
      safetySeverity: 'attention',
    })
    expect(res.statusCode, res.body).toBe(201)

    const row = await findingRow(findingId)
    expect(row.reviewStatus).toBe('customer_declined')
    expect(row.customerDecisionSource).toBe('staff')
    expect(row.customerDecidedBy).toBe(SUPERVISOR)
    expect(row.customerDecidedAt).toBeInstanceOf(Date)

    const tracked = await inSeedOrg((tx) =>
      tx.select().from(declinedJobs).where(eq(declinedJobs.estimateLineId, lineId)),
    )
    expect(tracked).toHaveLength(1)
    expect(tracked[0]?.valueHalalas).toBe(45_000)
  })

  it('the public link: the accepted finding is approved, the deselected one declined into declined jobs', async () => {
    const jobId = await freshJob('GL06-ANS-2')
    const estimateId = await freshEstimate(jobId)
    const keep = await record(jobId, 'Keep this')
    const drop = await record(jobId, 'Drop this')
    for (const id of [keep, drop]) {
      await requestCheck(id)
      await supervise(id)
    }
    const keepLine = ((await release(keep, estimateId, 30_000)).json() as { estimateLineId: string }).estimateLineId
    const dropLine = ((await release(drop, estimateId, 12_000)).json() as { estimateLineId: string }).estimateLineId

    const issue = await call('POST', `/estimates/${estimateId}/issue-approval-link`, await advisor())
    expect(issue.statusCode, issue.body).toBe(201)
    const { token } = issue.json() as { token: string }

    transport.clear()
    const otp = await harness.app.inject({ method: 'POST', url: `/api/v1/public/estimates/${encodeURIComponent(token)}/request-otp` })
    expect(otp.statusCode, otp.body).toBe(202)
    const { challengeId } = otp.json() as { challengeId: string }
    const code = transport.codeFor(customer.phone)
    const verify = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/public/estimates/${encodeURIComponent(token)}/verify-otp`,
      payload: { challengeId, code },
    })
    expect(verify.statusCode, verify.body).toBe(200)

    const lines = await inSeedOrg((tx) =>
      tx.select({ id: estimateLines.id }).from(estimateLines).where(and(eq(estimateLines.estimateId, estimateId), isNull(estimateLines.deletedAt))),
    )
    const sign = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/public/estimates/${encodeURIComponent(token)}/sign`,
      payload: {
        action: 'approve',
        signatureShape: 'typed',
        fullName: customer.name,
        consent: true,
        challengeId,
        acceptedLineIds: lines.map((l) => l.id).filter((id) => id !== dropLine),
      },
    })
    expect(sign.statusCode, sign.body).toBe(200)

    const kept = await findingRow(keep)
    expect(kept.reviewStatus).toBe('customer_approved')
    expect(kept.customerDecisionSource).toBe('approval_link')
    expect(kept.customerDecidedBy).toBeNull()
    expect(kept.customerDecidedAt).toBeInstanceOf(Date)
    expect(kept.estimateLineId).toBe(keepLine)

    const dropped = await findingRow(drop)
    expect(dropped.reviewStatus).toBe('customer_declined')
    expect(dropped.customerDecisionSource).toBe('approval_link')
    const tracked = await inSeedOrg((tx) =>
      tx.select().from(declinedJobs).where(eq(declinedJobs.estimateLineId, dropLine)),
    )
    expect(tracked).toHaveLength(1)
    expect(tracked[0]?.valueHalalas).toBe(12_000)
  })

  it('never settles a finding the advisor has not released', async () => {
    const jobId = await freshJob('GL06-ANS-3')
    const estimateId = await freshEstimate(jobId)
    /* SAL-11: a decision may only be made on a quote that was put forward, so
     * the estimate is sent before the supervisor declines it. */
    const sent = await call('PATCH', `/estimates/${estimateId}`, await advisor(), { status: 'sent' })
    expect(sent.statusCode, sent.body).toBe(200)
    const unreleased = await record(jobId, 'Still with the supervisor')
    await requestCheck(unreleased)
    const res = await call('POST', `/estimates/${estimateId}/reject`, await supervisor(), { reason: 'Customer said no on the phone.' })
    expect(res.statusCode, res.body).toBe(200)
    expect((await findingRow(unreleased)).reviewStatus).toBe('check_requested')
  })
})
