import { expect, test } from '@playwright/test'
import { apiGet, apiToken, signInLive } from './helpers'

/** Proves the harness itself: the build talks to the live API, the demo
 *  password works through the real login form, and a bearer read returns
 *  seeded rows. Every other live spec rests on these three facts. */
test('the live build signs in through the API and reads seeded data', async ({ page }) => {
  await signInLive(page, 'owner@salisauto.sa')
  const token = await apiToken(page, 'owner@salisauto.sa')
  const customers = await apiGet<{ rows: unknown[] }>(page, token, '/customers')
  expect(customers.rows.length).toBeGreaterThan(0)
})
