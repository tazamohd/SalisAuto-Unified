/** The shareable vehicle service history (Brief 4), end to end through its
 *  routes.
 *
 *  The public page is reached by anyone holding the link, with no login: the
 *  256-bit token is the credential. This proves a share minted by staff opens
 *  without a session, stops opening once revoked, and that an unknown token
 *  is refused — and that the staff routes still need a session.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { loadEnv } from '../src/env'
import { startHarness, type Harness } from './harness'

let h: Harness
let customerId: string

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
  const customer = await req('POST', '/customers', await h.token('manager'), { name: 'History Owner', phone: '+966 50 450 1000' })
  expect(customer.statusCode, customer.body).toBe(201)
  customerId = (customer.json() as { _id: string })._id
}, 120_000)

afterAll(async () => {
  await h?.close()
})

describe('vehicle service history share', () => {
  it('opens through its link without a login, and stops once revoked', async () => {
    const manager = await h.token('manager')
    const vehicle = await req('POST', '/vehicles', manager, { plate: 'VHS 4501', makeModel: 'Toyota Camry 2022', customerId })
    expect(vehicle.statusCode, vehicle.body).toBe(201)
    const vehicleId = (vehicle.json() as { _id: string })._id

    const minted = await req('POST', `/vehicles/${vehicleId}/history-shares`, manager, {
      vehicleId,
      includePrices: false,
      includeGarageIdentity: true,
      expiresInDays: 7,
    })
    expect(minted.statusCode, minted.body).toBe(201)
    const { id: shareId, token, url } = minted.json() as { id: string; token: string; url: string }
    /* The link is the configured base plus `?token=` — the query-string form
     * the app's public page at /shared-vehicle-history reads. */
    expect(url).toBe(`${h.env.VEHICLE_HISTORY_URL_BASE}?token=${encodeURIComponent(token)}`)

    const read = await req('GET', `/public/vehicle-history/${encodeURIComponent(token)}`, null)
    expect(read.statusCode, read.body).toBe(200)

    const revoked = await req('POST', `/vehicles/${vehicleId}/history-shares/${shareId}/revoke`, manager, { reason: 'Sent to the wrong number' })
    expect(revoked.statusCode, revoked.body).toBe(200)

    const after = await req('GET', `/public/vehicle-history/${encodeURIComponent(token)}`, null)
    expect(after.statusCode, after.body).toBe(404)
  })

  it('points links at the public page by default, not the staff timeline behind sign-in', () => {
    /* `/vehicle-history` is the staff screen; a buyer sent there only ever
     * sees the login page. The default must be the ungated public route. */
    const base = loadEnv({ DATABASE_URL: 'postgresql://example.invalid/salis' }).VEHICLE_HISTORY_URL_BASE
    expect(base).toBe('http://localhost:5173/shared-vehicle-history')
  })

  it('shows only invoices the garage issued, never a draft', async () => {
    /* The page goes to whoever holds the link — often a buyer. A draft is a
     * working figure and a cancelled one is not owed, so either would be a
     * price the garage never charged. */
    const manager = await h.token('manager')
    const accountant = await h.token('accountant')
    const vehicle = await req('POST', '/vehicles', manager, { plate: 'VHS 4502', makeModel: 'Nissan Patrol 2021', customerId })
    expect(vehicle.statusCode, vehicle.body).toBe(201)
    const vehicleId = (vehicle.json() as { _id: string })._id

    const line = (price: number) => [{ description: 'Service', kind: 'labour', qty: 1, unitPriceHalalas: price }]
    const draft = await req('POST', '/invoices', accountant, {
      customerName: 'History Buyer',
      vehicleId,
      dueDate: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
      lines: line(11_100),
    })
    expect(draft.statusCode, draft.body).toBe(201)

    const issued = await req('POST', '/invoices', accountant, {
      customerName: 'History Buyer',
      vehicleId,
      dueDate: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
      lines: line(22_200),
    })
    expect(issued.statusCode, issued.body).toBe(201)
    const issuedId = (issued.json() as { _id: string })._id
    const published = await req('POST', `/invoices/${issuedId}/issue`, accountant, {})
    expect(published.statusCode, published.body).toBe(200)

    const minted = await req('POST', `/vehicles/${vehicleId}/history-shares`, manager, {
      vehicleId,
      includePrices: true,
      includeGarageIdentity: false,
      expiresInDays: 7,
    })
    expect(minted.statusCode, minted.body).toBe(201)
    const token = (minted.json() as { token: string }).token

    const page = await req('GET', `/public/vehicle-history/${encodeURIComponent(token)}`, null)
    expect(page.statusCode, page.body).toBe(200)
    const { prices } = page.json() as { prices: { totalHalalas: number }[] }
    const totals = prices.map((entry) => entry.totalHalalas)
    expect(totals).toContain((published.json() as { totalHalalas: number }).totalHalalas)
    expect(totals).not.toContain((draft.json() as { totalHalalas: number }).totalHalalas)
  })

  it('refuses a token it does not know, and keeps the staff routes behind a session', async () => {
    const unknown = await req('GET', `/public/vehicle-history/${'x'.repeat(43)}`, null)
    expect(unknown.statusCode, unknown.body).toBe(404)

    const staff = await req('GET', `/vehicles/01JVHS0000000000000000000A/history-shares`, null)
    expect(staff.statusCode).toBe(401)
  })
})
