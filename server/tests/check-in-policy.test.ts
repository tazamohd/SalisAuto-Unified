/** CC-09 N24: per-garage check-in policy.
 *
 *  The four flags are `workshop.*` keys in `ORG_DECISIONS`. The check-in
 *  `checkin → inspection` transition enforces `checkInRequirePhoto` and
 *  `checkInConditionLog` by requiring the check-in walkaround finding to carry
 *  at least one photo, and `GET /workshop/check-in-policy` serves the effective
 *  booleans to workshop staff. */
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
