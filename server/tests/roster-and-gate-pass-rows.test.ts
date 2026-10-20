/** `_id` and `_version` on the two collections that had neither coverage nor a
 *  reason to be skipped.
 *
 *  `tests/seed-fidelity.test.ts` asserts that every collection serves rows
 *  carrying an addressable id and a version. A collection that starts
 *  genuinely empty cannot answer that from the seed, so the suite skips it and
 *  names the test that exercises it against a real row instead. `drivers`
 *  (MM-01) and `gatePasses` (0101) were both added without either half: they
 *  are empty at seed, so the assertion read `undefined`, and no test anywhere
 *  created one.
 *
 *  This is that missing half. Each row is created through the write path
 *  production uses — the generic `POST /drivers` and the bespoke
 *  `POST /job-cards/:id/gate-pass` — and then read back off the collection, so
 *  what is checked is what a screen would receive. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

function get(url: string, bearer: string) {
  return harness.app.inject({ method: 'GET', url, headers: { authorization: `Bearer ${bearer}` } })
}

/** Both fields, on a row the API just served. */
function expectAddressable(row: Record<string, unknown>, where: string): void {
  expect(typeof row._id, `${where}: _id`).toBe('string')
  expect(typeof row._version, `${where}: _version`).toBe('number')
}

describe('drivers', () => {
  it('serves an addressable id and version on a driver the roster wrote', async () => {
    const owner = await harness.token('owner')
    const created = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/drivers',
      headers: { authorization: `Bearer ${owner}`, 'content-type': 'application/json' },
      payload: {
        name: 'Saeed Al-Harbi',
        licenceNumber: `LIC-${ulid().slice(-8)}`,
        licenceExpiresOn: '2028-04-30',
      },
    })
    expect(created.statusCode, created.body).toBe(201)
    expectAddressable(created.json() as Record<string, unknown>, 'POST /drivers')

    const listed = await get('/api/v1/drivers?pageSize=200', owner)
    expect(listed.statusCode, listed.body).toBe(200)
    const rows = (listed.json() as { rows: Record<string, unknown>[] }).rows
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) expectAddressable(row, 'GET /drivers')
  })
})

describe('gate passes', () => {
  it('serves an addressable id and version on a pass the counter issued', async () => {
    const owner = await harness.token('owner')
    /* A pass is issuable once the vehicle is ready for collection, so the job
     * card is put at `delivery` directly — getting there through the stage
     * machine is tests/transitions.test.ts' job, not this file's. */
    const jobId = ulid()
    await harness.handle.db.transaction(async (tx) => {
      await tx.execute(
        sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
      )
      await tx.execute(sql`
        insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage)
        values (${jobId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`GP-${jobId.slice(-6)}`}, 'Gate Pass Fixture',
                'Toyota Camry', 'general', 'completed', 'delivery')
      `)
    })

    const issued = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/job-cards/${jobId}/gate-pass`,
      headers: { authorization: `Bearer ${owner}`, 'content-type': 'application/json' },
      payload: {},
    })
    expect(issued.statusCode, issued.body).toBe(201)

    const listed = await get('/api/v1/gate-passes?pageSize=200', owner)
    expect(listed.statusCode, listed.body).toBe(200)
    const rows = (listed.json() as { rows: Record<string, unknown>[] }).rows
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) expectAddressable(row, 'GET /gate-passes')
  })
})
