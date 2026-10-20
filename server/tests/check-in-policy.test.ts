/** CC-09 N24: per-garage check-in policy.
 *
 *  The four flags are `workshop.*` keys in `ORG_DECISIONS`. The check-in
 *  `checkin → inspection` transition enforces `checkInRequirePhoto` and
 *  `checkInConditionLog` by requiring the check-in walkaround finding to carry
 *  at least one photo, enforces `checkInLateArrivalApproval` by requiring a
 *  deliberate approval from someone who may approve job cards when the vehicle
 *  came in after its booked slot, and `GET /workshop/check-in-policy` serves
 *  the effective booleans to workshop staff. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { appointmentStartsAt } from '@salis/contract'
import type { DbHandle } from '../src/db/client'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

type Tx = Parameters<Parameters<DbHandle['db']['transaction']>[0]>[0]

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

function getPolicy(bearer: string) {
  return harness.app.inject({
    method: 'GET',
    url: '/api/v1/workshop/check-in-policy',
    headers: { authorization: `Bearer ${bearer}` },
  })
}

function transition(jobId: string, bearer: string, extra: Record<string, unknown> = {}) {
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1/jobs/${jobId}/transition`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: { to: 'inspection', reason: 'check-in complete', ...extra },
  })
}

async function insertJob(): Promise<string> {
  const id = ulid()
  await asOrg(SEED.orgId, async (tx) => {
    await tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`CC09-${id.slice(-6)}`}, 'Policy Fixture', 'Toyota Camry', 'general', 'pending', 'checkin')
    `)
  })
  return id
}

async function insertWalkaroundPhoto(jobId: string): Promise<void> {
  const findingId = ulid()
  const mediaId = ulid()
  await asOrg(SEED.orgId, async (tx) => {
    await tx.execute(sql`
      insert into inspection_findings (id, org_id, branch_id, job_card_id, category, item, severity)
      values (${findingId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${jobId}, 'Walkaround', 'Exterior condition at check-in', 'ok')
    `)
    await tx.execute(sql`
      insert into inspection_media (id, org_id, branch_id, finding_id, job_card_id, kind, storage_key, mime_type, size_bytes)
      values (${mediaId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${findingId}, ${jobId}, 'photo', 'test/key', 'image/jpeg', 1)
    `)
  })
}

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('GET /workshop/check-in-policy', () => {
  it('serves the effective policy with every flag false when unset', async () => {
    const res = await getPolicy(await harness.token('frontdesk'))
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toEqual({
      requirePhoto: false,
      conditionLog: false,
      addOnSuggestions: false,
      lateArrivalApproval: false,
    })
  })

  it('refuses a customer', async () => {
    const res = await getPolicy(await harness.token('customer'))
    expect(res.statusCode).toBe(403)
  })
})

describe('checkin → inspection policy gate', () => {
  it('blocks the transition when the garage requires a photo and none is recorded', async () => {
    const owner = await harness.token('owner')
    const set = await putDecision('workshop.checkInRequirePhoto', true, owner)
    expect(set.statusCode, set.body).toBe(200)

    const jobId = await insertJob()
    const before = await transition(jobId, owner)
    expect(before.statusCode, before.body).toBe(422)
    expect(before.json().error.code).toBe('rule_violated')

    await insertWalkaroundPhoto(jobId)
    const after = await transition(jobId, owner)
    expect(after.statusCode, after.body).toBe(200)
    expect(after.json().stage).toBe('inspection')
  })
})

/** A booked slot well in the past, so what counts as late never depends on
 *  when the suite runs. */
const BOOKED_DATE = '2026-01-05'
const BOOKED_START_MINUTE = 600

/** A job card opened `minutesAfterSlot` minutes after its booking started —
 *  the shape the late-arrival rule reads: an appointment behind the card, and a
 *  `created_at` that is when the vehicle actually turned up. The booked instant
 *  comes from the contract helper the route itself uses, so the fixture cannot
 *  drift from the rule. */
async function insertJobFromBooking(
  minutesAfterSlot: number,
  options: { assignToSeedTech?: boolean } = {},
): Promise<string> {
  const apptId = ulid()
  const jobId = ulid()
  const arrivedAt = new Date(
    appointmentStartsAt(BOOKED_DATE, BOOKED_START_MINUTE).getTime() + minutesAfterSlot * 60_000,
  )
  await asOrg(SEED.orgId, async (tx) => {
    /* A technician sees only the job cards assigned to them (the `r_own` row
     * policy), so the one case that needs a technician's eyes has to be
     * assigned to the seeded technician row before it exists for them at all. */
    let assignedTechId: string | null = null
    if (options.assignToSeedTech === true) {
      const found = await tx.execute(
        sql`select id from technicians where org_id = ${SEED.orgId} and user_id = ${SEED.techUserId} limit 1`,
      )
      const row = (found as unknown as { id: string }[])[0]
      if (!row) throw new Error('the seed has no technician row for SEED.techUserId')
      assignedTechId = row.id
    }
    await tx.execute(sql`
      insert into appointments (id, org_id, branch_id, scheduled_date, time_label, start_minute,
                               duration_mins, customer_name, vehicle_label, plate, service_label, bay)
      values (${apptId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${BOOKED_DATE}, '10:00 AM',
              ${BOOKED_START_MINUTE}, 60, 'Policy Fixture', 'Toyota Camry', 'ABC-1234', 'General', 'Bay 1')
    `)
    await tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status,
                             stage, appointment_id, booked_start_at, assigned_tech_id, created_at)
      values (${jobId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`CC09L-${jobId.slice(-6)}`}, 'Policy Fixture',
              'Toyota Camry', 'general', 'pending', 'checkin', ${apptId},
              ${appointmentStartsAt(BOOKED_DATE, BOOKED_START_MINUTE).toISOString()}, ${assignedTechId},
              ${arrivedAt.toISOString()})
    `)
  })
  return jobId
}

describe('checkin \u2192 inspection late-arrival approval', () => {
  /** The photo rule is switched off here so the only gate under test is the
   *  late-arrival one — the previous block left it on. */
  async function arm(graceMinutes: number): Promise<string> {
    const owner = await harness.token('owner')
    for (const [key, value] of [
      ['workshop.checkInRequirePhoto', false],
      ['workshop.checkInConditionLog', false],
      ['workshop.checkInLateArrivalApproval', true],
      ['workshop.checkInLateArrivalGraceMinutes', graceMinutes],
    ] as const) {
      const set = await putDecision(key, value, owner)
      expect(set.statusCode, set.body).toBe(200)
    }
    return owner
  }

  it('refuses a late arrival that carries no approval, and lets the approved one through', async () => {
    const owner = await arm(15)
    const jobId = await insertJobFromBooking(45)

    const refused = await transition(jobId, owner)
    expect(refused.statusCode, refused.body).toBe(403)
    expect(refused.json().error.code).toBe('approval_required')
    expect(refused.json().error.message).toContain('45 minutes')

    const approved = await transition(jobId, owner, { lateArrivalApproved: true })
    expect(approved.statusCode, approved.body).toBe(200)
    expect(approved.json().stage).toBe('inspection')
  })

  it('lets an arrival inside the grace through with no approval', async () => {
    const owner = await arm(30)
    const jobId = await insertJobFromBooking(10)

    const res = await transition(jobId, owner)
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json().stage).toBe('inspection')
  })

  it('refuses a technician who may edit job cards but not approve them', async () => {
    await arm(15)
    const jobId = await insertJobFromBooking(45, { assignToSeedTech: true })

    const tech = await harness.token('technician', { sub: SEED.techUserId })
    const res = await transition(jobId, tech, { lateArrivalApproved: true })
    expect(res.statusCode, res.body).toBe(403)
    expect(res.json().error.code).toBe('forbidden')
  })

  it('carries the booked instant from the real appointment → job-card route', async () => {
    const owner = await arm(15)
    /* The hand-built fixtures above set `booked_start_at` themselves. This one
     * goes through the route that opens a card from a booking, so the copy the
     * rule depends on is pinned to the path that actually writes it. */
    const apptId = ulid()
    await asOrg(SEED.orgId, async (tx) => {
      await tx.execute(sql`
        insert into appointments (id, org_id, branch_id, scheduled_date, time_label, start_minute,
                                 duration_mins, customer_name, vehicle_label, plate, service_label, bay)
        values (${apptId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${BOOKED_DATE}, '10:00 AM',
                ${BOOKED_START_MINUTE}, 60, 'Policy Fixture', 'Toyota Camry', 'XYZ-9876', 'General', 'Bay 2')
      `)
    })

    const opened = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/appointments/${apptId}/job-card`,
      headers: { authorization: `Bearer ${owner}`, 'content-type': 'application/json' },
      payload: { service: 'maintenance' },
    })
    expect(opened.statusCode, opened.body).toBe(201)
    const jobId = opened.json()._id as string

    const [row] = await asOrg(SEED.orgId, async (tx) => {
      const found = await tx.execute(
        sql`select booked_start_at from job_cards where id = ${jobId}`,
      )
      return found as unknown as { booked_start_at: Date | string }[]
    })
    expect(new Date(row!.booked_start_at).toISOString()).toBe(
      appointmentStartsAt(BOOKED_DATE, BOOKED_START_MINUTE).toISOString(),
    )

    /* The booking was hours ago and the card was opened just now, so this is a
     * late arrival on the only path that creates one in production. */
    const refused = await transition(jobId, owner)
    expect(refused.statusCode, refused.body).toBe(403)
    expect(refused.json().error.code).toBe('approval_required')
  })

  it('does not re-ask on the estimate → inspection back-step', async () => {
    const owner = await arm(15)
    const jobId = await insertJobFromBooking(45)

    /* Through the gate once, with the approval the rule wants. */
    const first = await transition(jobId, owner, { lateArrivalApproved: true })
    expect(first.statusCode, first.body).toBe(200)

    const toEstimate = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/jobs/${jobId}/transition`,
      headers: { authorization: `Bearer ${owner}`, 'content-type': 'application/json' },
      payload: { to: 'estimate' },
    })
    expect(toEstimate.statusCode, toEstimate.body).toBe(200)

    /* Back to inspection. The car arrived hours ago and is already in the
     * shop, so nothing is owed a second time. */
    const back = await transition(jobId, owner)
    expect(back.statusCode, back.body).toBe(200)
    expect(back.json().stage).toBe('inspection')
  })

  it('leaves a walk-in alone — no booking is no booked time to be late for', async () => {
    const owner = await arm(0)
    const jobId = await insertJob()

    const res = await transition(jobId, owner)
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json().stage).toBe('inspection')
  })
})
