import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectNoEndpointText } from '../not-available'

/** CustomerJob, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`CustomerJob{,.Dark}.dc.html`, phone only);
 *  registered as `CustomerApp.ServiceTracking` at
 *  `/customer-app/service-tracking`, tied together by `REGISTRY_ALIAS`.
 *
 *  SCOPE. The demo build has no API, so it holds no record of the job beyond
 *  its stage: the stage times, released photos, advisor and pinned "review the
 *  added item" action are the live server's and absent here. They are pinned
 *  by `customer-app-service-tracking.test.tsx` and, against a real server, by
 *  `e2e/live/customer-tracks-job.spec.ts`. This proves the frame, the
 *  timeline's look in both themes, and that the demo invents none of them.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const ROUTE = '/customer-app/service-tracking'

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }

async function open(
  browser: Browser,
  info: Parameters<typeof quadrant>[0],
  viewport: { width: number; height: number },
) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport, colorScheme: theme })
  await seedRole(context, 'customer')
  await seedTheme(context, theme)
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, ROUTE)
  return { context, page, lang }
}

const overflow = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('CustomerJob — phone', () => {
  test('title row with back, the car, the stage timeline', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      await expect(page.locator('main a[href="/customer-app/home"]')).toBeVisible()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('section[aria-labelledby="tracking-car"]')).toBeVisible()
      await expect(page.locator('section[aria-labelledby="tracking-progress"]')).toBeVisible()
      // The board's four tabs: Home, Bookings, Invoices, Account.
      const tabs = page.locator('[data-shell="customer-app"] nav[data-hide-on-keyboard] a')
      await expect(tabs).toHaveCount(4)
      expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('one step is under way, drawn as a blue ring, and no time or person is made up', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      const steps = page.locator('section[aria-labelledby="tracking-progress"] li')
      await expect(steps).toHaveCount(6)
      const current = page.locator('section[aria-labelledby="tracking-progress"] li[aria-current="step"]')
      await expect(current).toHaveCount(1)
      const [ring, fill, card] = await Promise.all([
        current.locator('[aria-hidden="true"] > span').first().evaluate((el) => getComputedStyle(el).borderTopColor),
        current.locator('[aria-hidden="true"] > span').first().evaluate((el) => getComputedStyle(el).backgroundColor),
        page.locator('section[aria-labelledby="tracking-progress"]').evaluate((el) => getComputedStyle(el).backgroundColor),
      ])
      expect(ring).toBe('rgb(10, 94, 215)')
      expect(fill).toBe(card)

      await expect(steps.filter({ hasText: /\d{1,2}:\d{2}/ })).toHaveCount(0)
      await expect(page.locator('main a[href^="tel:"]')).toHaveCount(0)
      await expect(page.locator('main a[href^="/portal-communications"]')).toHaveCount(0)
      await expect(page.locator('main img')).toHaveCount(0)
    } finally {
      await context.close()
    }
  })
})

test.describe('CustomerJob — wide viewport', () => {
  test('the phone frame centres rather than stretching', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, DESKTOP)
    try {
      const frame = await page.locator('[data-shell-frame]').boundingBox()
      expect(frame).not.toBeNull()
      expect(frame!.width).toBeLessThanOrEqual(431)
      expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
