/** The shareable vehicle service history (Brief 4), end to end through its
 *  routes.
 *
 *  The public page is reached by anyone holding the link, with no login: the
 *  256-bit token is the credential. This proves a share minted by staff opens
 *  without a session, stops opening once revoked, and that an unknown token
 *  is refused — and that the staff routes still need a session.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, type Harness } from './harness'

let h: Harness

function req(method: 'GET' | 'POST', url: string, bearer: string | null, body?: unknown) {
  return h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

describe('vehicle service history share', () => {
  it('opens through its link without a login, and stops once revoked', async () => {
    const manager = await h.token('manager')
    const vehicle = await req('POST', '/vehicles', manager, { plate: 'VHS 4501', makeModel: 'Toyota Camry 2022' })
    expect(vehicle.statusCode, vehicle.body).toBe(201)
    const vehicleId = (vehicle.json() as { _id: string })._id

    const minted = await req('POST', `/vehicles/${vehicleId}/history-shares`, manager, {
      vehicleId,
      includePrices: false,
      includeGarageIdentity: true,
      expiresInDays: 7,
    })
    expect(minted.statusCode, minted.body).toBe(201)
    const { id: shareId, token } = minted.json() as { id: string; token: string }

    const read = await req('GET', `/public/vehicle-history/${encodeURIComponent(token)}`, null)
    expect(read.statusCode, read.body).toBe(200)

    const revoked = await req('POST', `/vehicles/${vehicleId}/history-shares/${shareId}/revoke`, manager, { reason: 'Sent to the wrong number' })
    expect(revoked.statusCode, revoked.body).toBe(200)

    const after = await req('GET', `/public/vehicle-history/${encodeURIComponent(token)}`, null)
    expect(after.statusCode, after.body).toBe(404)
  })

  it('refuses a token it does not know, and keeps the staff routes behind a session', async () => {
    const unknown = await req('GET', `/public/vehicle-history/${'x'.repeat(43)}`, null)
    expect(unknown.statusCode, unknown.body).toBe(404)

    const staff = await req('GET', `/vehicles/01JVHS0000000000000000000A/history-shares`, null)
    expect(staff.statusCode).toBe(401)
  })
})
