/** The addressable envelope on the two collections the seed cannot fill.
 *
 *  `drivers` (MM-01) and `gate_passes` (MM-09) are both real tenant tables and
 *  both start empty in every environment, for reasons their FIXTURES entries in
 *  tests/seed-fidelity.test.ts state: a roster is written one driver at a time
 *  through `POST /drivers`, and a pass is minted only by
 *  `POST /job-cards/:id/gate-pass`. The seed writes neither, so the
 *  "carries an addressable id and version on every object row" sweep in
 *  seed-fidelity has no row of either to look at and skips them. This file is
 *  where that property is actually proved: the rows are created through their
 *  own write paths first, then read back through the collection endpoint and
 *  the envelope asserted on what a screen would receive.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { presetOrgDecisions, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
  /* The gate pass here is about its envelope, not payment: the seeded
   * delivery card has no invoice. D-221 is proven in
   * gate-pass-payment.test.ts. */
  await presetOrgDecisions(harness.env, { 'workshop.gatePassRequiresPayment': false })
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

async function call(method: 'GET' | 'POST', url: string, bearer: string, payload?: object) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}` },
    ...(payload ? { payload } : {}),
  })
}

describe('the collections the seed leaves empty still carry an addressable envelope', () => {
  it('a driver created through POST /drivers reads back with _id and _version', async () => {
    const token = await harness.token('owner')

    const created = await call('POST', '/drivers', token, {
      name: 'Khalid Al-Harbi',
      licenceNumber: 'DL-4471920',
      licenceExpiresOn: '2027-03-14',
      status: 'active',
    })
    expect(created.statusCode, created.body).toBe(201)

    const listed = await call('GET', '/drivers?pageSize=1', token)
    expect(listed.statusCode, listed.body).toBe(200)
    const [row] = (listed.json() as { rows: Record<string, unknown>[] }).rows
    expect(typeof row?._id).toBe('string')
    expect(typeof row?._version).toBe('number')
    expect(row?.name).toBe('Khalid Al-Harbi')
  })

  it('a gate pass issued from a job card reads back with _id and _version', async () => {
    const token = await harness.token('owner')

    /* C2A9F4E3 is the seeded card at the `delivery` stage — the first stage
     * from which a vehicle may be released (RELEASABLE_STAGES). */
    const issued = await call('POST', '/job-cards/C2A9F4E3/gate-pass', token)
    expect(issued.statusCode, issued.body).toBe(201)

    const listed = await call('GET', '/gate-passes?pageSize=1', token)
    expect(listed.statusCode, listed.body).toBe(200)
    const [row] = (listed.json() as { rows: Record<string, unknown>[] }).rows
    expect(typeof row?._id).toBe('string')
    expect(typeof row?._version).toBe('number')
    expect(row?.status).toBe('issued')
  })
})
