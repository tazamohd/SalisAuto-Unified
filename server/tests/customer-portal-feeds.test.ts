/** S2-5 — client portal feeds on the `portalcustomer` module.
 *
 *  `clientProfiles`, `clientReminders` and `clientReviewChat` moved off
 *  `customers` onto `portalcustomer` in the same change as
 *  `drizzle/0059_client_portal_self_scope.sql`, which narrows the `r_self`
 *  policy from a blanket denial to `customer_id = app_customer()`. Staff read
 *  through the `v` every operating role holds on `portalcustomer`; the
 *  customer role holds `vx` and reaches their own rows through the self
 *  predicate. This suite pins the module grant: staff are not 403'd, and the
 *  customer role is not 403'd either — the whole point of the remap.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, type Harness } from './harness'

let harness: Harness

const COLLECTIONS = [
  { key: 'clientProfiles', path: '/customer/profiles' },
  { key: 'clientReminders', path: '/customer/reminders' },
  { key: 'clientReviewChat', path: '/customer/reviews' },
] as const

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

function get(url: string, bearer?: string) {
  return harness.app.inject({
    method: 'GET',
    url: `/api/v1${url}`,
    headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
  })
}

describe('portalcustomer collections — S2-5 module grant', () => {
  for (const c of COLLECTIONS) {
    it(`${c.key}: staff roles get 200, not 403`, async () => {
      for (const role of ['owner', 'manager', 'advisor', 'frontdesk', 'callcenter'] as const) {
        const token = await harness.token(role)
        const res = await get(c.path, token)
        expect(res.statusCode, `${c.key} as ${role}: ${res.body}`).toBe(200)
        const body = res.json() as { rows: unknown[] }
        expect(Array.isArray(body.rows)).toBe(true)
      }
    })

    it(`${c.key}: customer role gets 200 (vx on portalcustomer)`, async () => {
      const token = await harness.token('customer')
      const res = await get(c.path, token)
      expect(res.statusCode, `${c.key} as customer: ${res.body}`).toBe(200)
      const body = res.json() as { rows: unknown[] }
      expect(Array.isArray(body.rows)).toBe(true)
    })

    it(`${c.key}: unauthenticated gets 401`, async () => {
      const res = await get(c.path)
      expect(res.statusCode).toBe(401)
    })
  }
})
