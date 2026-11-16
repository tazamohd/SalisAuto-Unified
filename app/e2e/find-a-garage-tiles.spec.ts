import { test, expect } from '@playwright/test'
import { seedRole, seedLanguage, gotoReady } from './helpers'

/** Find-a-Garage when the tile host is unreachable (MVP-04).
 *
 *  The map tiles are the page's one piece of external content
 *  (`https://{s}.tile.openstreetmap.org`, the single `img-src` exception in
 *  the CSP). On a network that blocks egress — a sandboxed CI runner, a
 *  tunnel with no internet — every tile request fails and the map would be a
 *  silent grey rectangle. `GarageMap` raises a translated notice on the first
 *  `tileerror` and clears it on the next successful `tileload`, so the
 *  visitor is told what they are looking at while the pins (our own data)
 *  keep working.
 *
 *  The failure is produced by intercepting the tile host rather than by going
 *  offline, so the spec is deterministic in any environment and the exact
 *  failed URL shape is asserted beside it — that is the evidence the smoke
 *  run's external-failure report carries when a real environment blocks the
 *  host. */
test.beforeEach(async ({ context }) => {
  await seedRole(context, 'owner')
})

test('a blocked tile host raises the translated notice and names the URLs that failed', async ({ page }) => {
  const failedUrls: string[] = []
  await page.route(/tile\.openstreetmap\.org/, async (route) => {
    failedUrls.push(route.request().url())
    await route.abort('failed')
  })
  await gotoReady(page, '/find-a-garage')
  await expect(page.getByRole('status')).toContainText('The map could not load its tiles.')
  await expect(page.getByRole('status')).toContainText('without a map background')
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible()
  // The exact resource that failed: the tile host, at map coordinates.
  expect(failedUrls.length).toBeGreaterThan(0)
  expect(failedUrls[0]).toMatch(/^https:\/\/[abc]\.tile\.openstreetmap\.org\/\d+\/\d+\/\d+\.png/)
  // The pins are our own data and keep rendering beside the notice.
  await expect(page.getByRole('region', { name: 'Map of garages' })).toBeVisible()
})

test('the notice is translated when the session is Arabic', async ({ page, context }) => {
  await seedLanguage(context, 'ar')
  await page.route(/tile\.openstreetmap\.org/, (route) => route.abort('failed'))
  await gotoReady(page, '/find-a-garage')
  await expect(page.getByRole('status')).toContainText('تعذّر تحميل مربّعات الخريطة.')
  await expect(page.getByRole('status')).toContainText('بلا خلفية خريطة')
})

test('an unreachable tile host does not stop the directory from listing garages', async ({ page }) => {
  await page.route(/tile\.openstreetmap\.org/, (route) => route.abort('failed'))
  await gotoReady(page, '/find-a-garage')
  await expect(page.getByRole('status')).toBeVisible()
  // The list and the search render from the API, not from the tiles.
  await expect(page.getByRole('button', { name: 'Garages near me' })).toBeVisible()
  await expect(page.getByPlaceholder('Search by garage, branch or city')).toBeVisible()
})
