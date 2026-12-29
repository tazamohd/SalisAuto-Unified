/** CC-09 N24: per-garage check-in policy, against a real database.
 *
 *  The four flags are `workshop.*` keys in `ORG_DECISIONS`, and
 *  `GET /workshop/check-in-policy` serves the effective booleans to workshop
 *  staff. The decision the `checkin → inspection` transition applies is the
 *  contract's pure `checkCheckInPolicy`, whose four flags are pinned case by
 *  case in `check-in-policy-rules.test.ts`; what this file proves is the half
 *  that needs PostgreSQL — the flags being read, the walkaround record and its
 *  media being counted, and the transition refusing with a 422.
 *
 *  `checkInConditionLog` and `checkInRequirePhoto` are separate switches: the
 *  condition log is the `Walkaround` finding, the mandatory photo is a media
 *  row inside it, so a garage may require the record and leave the photograph
 *  to the receiver.
 *
 *  `checkInLateArrivalApproval` is exercised here too, which it could not be
 *  while the booked time was recomputed from the appointment's local date on
 *  every read. It is `job_cards.booked_start_at` now (0120) — an instant, in
 *  the organization's zone, stamped when the card was opened — so a fixture
 *  states how late the arrival was and the outcome does not depend on the clock
 *  at run time. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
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

function transition(jobId: string, bearer: string) {
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1/jobs/${jobId}/transition`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: {
      to: 'inspection',
      reason: 'check-in complete',
      intake: { odometerKm: 54_000, fuelLevel: 'half', reportedIssues: 'Brakes squeal' },
    },
  })
}

/** A job card opened from a booking that started `minutesAgo` minutes ago.
 *
 *  `booked_start_at` is set directly, which is what the column is for: the
 *  instant is stamped once when the card is opened, so a test can state the
 *  lateness instead of arranging a clock. `assignToSeedTech` additionally makes
 *  the card visible to the seeded technician — `job_cards`' `r_own` policy
 *  admits a row to an `assigned`-scope principal only as its assigned
 *  technician or its creator, so without it a technician 404s before any policy
 *  runs. */
async function insertJobBookedMinutesAgo(
  minutesAgo: number,
  options: { assignToSeedTech?: boolean } = {},
): Promise<string> {
  const id = ulid()
  await asOrg(SEED.orgId, async (tx) => {
    let assignedTechId: string | null = null
    if (options.assignToSeedTech === true) {
      const found = await tx.execute(
        sql`select id from technicians where org_id = ${SEED.orgId} and user_id = ${SEED.techUserId} limit 1`,
      )
      const row = (found as unknown as { id: string }[])[0]
      if (!row) throw new Error('the seed has no technician row for SEED.techUserId')
      assignedTechId = row.id
    }
    const apptId = ulid()
    await tx.execute(sql`
      insert into appointments (id, org_id, branch_id, scheduled_date, time_label, start_minute,
                               duration_mins, customer_name, vehicle_label, plate, service_label, bay)
      values (${apptId}, ${SEED.orgId}, ${SEED.mainBranchId}, current_date, '10:00 AM', 600, 60,
              'Policy Fixture', 'Toyota Camry', ${`LATE-${id.slice(-5)}`}, 'General', 'Bay 1')
    `)
    await tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status,
                             stage, appointment_id, booked_start_at, assigned_tech_id)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`CC09L-${id.slice(-6)}`}, 'Policy Fixture',
              'Toyota Camry', 'general', 'pending', 'checkin', ${apptId},
              now() - make_interval(mins => ${minutesAgo}), ${assignedTechId})
    `)
  })
  return id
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

/** The exterior-condition walkaround, with no capture in it yet — the state a
 *  receiver is in after writing down what they saw and before photographing
 *  it. Returns the finding id so a photo can be hung off it. */
async function insertWalkaroundFinding(jobId: string): Promise<string> {
  const findingId = ulid()
  await asOrg(SEED.orgId, async (tx) => {
    await tx.execute(sql`
      insert into inspection_findings (id, org_id, branch_id, job_card_id, category, item, severity)
      values (${findingId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${jobId}, 'Walkaround', 'Exterior condition at check-in', 'ok')
    `)
  })
  return findingId
}

async function insertWalkaroundPhoto(jobId: string): Promise<void> {
  const findingId = await insertWalkaroundFinding(jobId)
  const mediaId = ulid()
  await asOrg(SEED.orgId, async (tx) => {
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

describe('the condition log is a separate switch from the photo', () => {
  /* The flag a garage turns on when it wants the car's state written down and
   * trusts the receiver to decide whether to photograph it. `requirePhoto` is
   * put back to false first: these decisions are per organization and the
   * case above left it on. */
  it('blocks until the walkaround is recorded, then accepts it unphotographed', async () => {
    const owner = await harness.token('owner')
    const photoOff = await putDecision('workshop.checkInRequirePhoto', false, owner)
    expect(photoOff.statusCode, photoOff.body).toBe(200)
    const conditionOn = await putDecision('workshop.checkInConditionLog', true, owner)
    expect(conditionOn.statusCode, conditionOn.body).toBe(200)

    const jobId = await insertJob()
    const before = await transition(jobId, owner)
    expect(before.statusCode, before.body).toBe(422)
    expect(before.json().error.code).toBe('rule_violated')

    await insertWalkaroundFinding(jobId)
    /* Marked not applicable, it logged no condition. */
    const mark = (severity: string) =>
      asOrg(SEED.orgId, (tx) => tx.execute(sql`update inspection_findings set severity = ${severity} where job_card_id = ${jobId}`))
    await mark('na')
    expect((await transition(jobId, owner)).statusCode).toBe(422)

    await mark('ok')
    const after = await transition(jobId, owner)
    expect(after.statusCode, after.body).toBe(200)
    expect(after.json().stage).toBe('inspection')
  })
})


/** The late-arrival gate, and the row scope that used to switch it off.
 *
 *  `minutesPastBookedArrival` read `appointments` through the caller's own
 *  transaction, and that table carries `r_own`. A technician — who holds
 *  `jobcards:e` and not `jobcards:a`, and so is exactly the principal the rule
 *  is about — could not see the booking, the lookup answered null,
 *  `checkCheckInPolicy` read null as "nothing to be late for", and the
 *  transition went through unapproved while the screen still showed the rule.
 *  The instant lives on the card now (0120), so every reader of the card sees
 *  it. */
describe('checkin → inspection late-arrival approval', () => {
  /** The photo and condition switches are off so the only gate under test is
   *  the late-arrival one; the blocks above leave them on. */
  async function arm(): Promise<string> {
    const owner = await harness.token('owner')
    for (const [key, value] of [
      ['workshop.checkInRequirePhoto', false],
      ['workshop.checkInConditionLog', false],
      ['workshop.checkInLateArrivalApproval', true],
    ] as const) {
      const set = await putDecision(key, value, owner)
      expect(set.statusCode, set.body).toBe(200)
    }
    return owner
  }

  it('refuses a technician who may not approve, whatever their row scope can see', async () => {
    await arm()
    const jobId = await insertJobBookedMinutesAgo(90, { assignToSeedTech: true })
    const tech = await harness.token('technician', { sub: SEED.techUserId })

    const refused = await transition(jobId, tech)
    expect(refused.statusCode, refused.body).toBe(422)
    expect(refused.json().error.field).toBe('lateArrivalApproval')
    expect(refused.json().error.message).toMatch(/late arrival/i)
  })

  it('lets a principal who may approve job cards complete the same check-in', async () => {
    const owner = await arm()
    const jobId = await insertJobBookedMinutesAgo(90)

    const allowed = await transition(jobId, owner)
    expect(allowed.statusCode, allowed.body).toBe(200)
    expect(allowed.json().stage).toBe('inspection')
  })

  it('leaves a walk-in alone — no booking is no booked time to be late for', async () => {
    const owner = await arm()
    const jobId = await insertJob()

    const res = await transition(jobId, owner)
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json().stage).toBe('inspection')
  })

  it('stamps the booked instant when a card is opened from a booking', async () => {
    const owner = await harness.token('owner')
    const apptId = ulid()
    await asOrg(SEED.orgId, async (tx) => {
      await tx.execute(sql`
        insert into appointments (id, org_id, branch_id, scheduled_date, time_label, start_minute,
                                 duration_mins, customer_name, vehicle_label, plate, service_label, bay)
        values (${apptId}, ${SEED.orgId}, ${SEED.mainBranchId}, date '2026-01-05', '10:00 AM', 600, 60,
                'Policy Fixture', 'Toyota Camry', ${`STMP-${apptId.slice(-5)}`}, 'General', 'Bay 2')
      `)
    })

    const opened = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/appointments/${apptId}/job-card`,
      headers: { authorization: `Bearer ${owner}`, 'content-type': 'application/json' },
      payload: { service: 'maintenance' },
    })
    expect(opened.statusCode, opened.body).toBe(201)

    /* 10:00 on 2026-01-05 in the seeded organization's zone (Asia/Riyadh, the
     * fallback when none is configured) is 07:00Z. */
    const [row] = await asOrg(SEED.orgId, async (tx) => {
      const found = await tx.execute(
        sql`select booked_start_at from job_cards where id = ${opened.json()._id as string}`,
      )
      return found as unknown as { booked_start_at: Date | string }[]
    })
    expect(new Date(row!.booked_start_at).toISOString()).toBe('2026-01-05T07:00:00.000Z')
  })
})
