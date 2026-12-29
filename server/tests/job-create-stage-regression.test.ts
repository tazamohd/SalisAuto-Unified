/** Regression: a job card could be *created* past the stage machine.
 *
 *  `api.test.ts` already proves the generic PATCH cannot set `stage` or
 *  `status`, because "if it can set `stage` at all, every gate the transition
 *  route enforces is optional". The generic POST was the same door left open:
 *  `jobCardCreate` accepts `stage` and `status`, and the jobs writer passed them
 *  through. A front-desk user — who holds `jobcards:c` but neither edit nor
 *  approve — could create a job directly at `delivery` (past inspection,
 *  estimate, repair and the QC approval gate) or at `closed`.
 *
 *  A job card is now born at `checkin` / `pending`; a body asking for any other
 *  stage or status is refused with 422 `rule_violated`, so the caller learns rather than
 *  having the field quietly dropped.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, type Harness } from './harness'
import { recordBefore } from './stage-records'
import { client, expectStatus } from './route-client'
import { testPlate } from './plates'

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const BODY = { customerName: 'Stage Regression', vehiclePlate: testPlate(), vehicleLabel: 'Hyundai Tucson 2023', service: 'repair' }

describe('POST /jobs and the stage machine', () => {
  it('refuses a job created past checkin, for any role', async () => {
    for (const role of ['frontdesk', 'owner'] as const) {
      for (const stage of ['delivery', 'closed', 'qc']) {
        const created = await api(role).post('/api/v1/jobs', undefined, { ...BODY, stage })
        expect(created.status, `${role} ${stage}: ${created.text}`).toBe(422)
      }
      const completed = await api(role).post('/api/v1/jobs', undefined, { ...BODY, status: 'delivered' })
      expect(completed.status, `${role}: ${completed.text}`).toBe(422)
    }
    const list = expectStatus(await api('owner').get('/api/v1/jobs', undefined, { query: { q: 'Stage Regression' } }), 200)
    expect(list.rows).toHaveLength(0)
  })

  it('creates at checkin / pending, stated or not, and moves on only by transition', async () => {
    const plain = expectStatus(await api('frontdesk').post('/api/v1/jobs', undefined, BODY), 201)
    expect(plain).toMatchObject({ stage: 'checkin', st: 'pending' })
    const explicit = expectStatus(
      await api('frontdesk').post('/api/v1/jobs', undefined, { ...BODY, stage: 'checkin', status: 'pending' }),
      201,
    )
    expect(explicit).toMatchObject({ stage: 'checkin', st: 'pending' })

    const moved = await api('manager').post('/api/v1/jobs/:id/transition', { id: plain._id }, {
      to: 'inspection',
      ...(await recordBefore(harness.app, await harness.token('manager'), String(plain._id), 'inspection')),
    })
    expect(expectStatus(moved, 200).stage).toBe('inspection')
  })
})
