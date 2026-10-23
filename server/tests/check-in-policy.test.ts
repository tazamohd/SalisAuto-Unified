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
 *  to the receiver. `checkInLateArrivalApproval` measures the booked time in
 *  the organization's own time zone and is not exercised here: it would need a
 *  booking fixture whose outcome depends on the clock at run time. */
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
    payload: { to: 'inspection', reason: 'check-in complete' },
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
    const after = await transition(jobId, owner)
    expect(after.statusCode, after.body).toBe(200)
    expect(after.json().stage).toBe('inspection')
  })
})
