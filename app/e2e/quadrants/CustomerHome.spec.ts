import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectNoEndpointText } from '../not-available'

/** CustomerHome, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`CustomerHome{,.Dark}.dc.html`, phone only — the
 *  customer app *is* the phone); registered as `CustomerApp.Home` at
 *  `/customer-app/home`, tied together by `REGISTRY_ALIAS`.
 *
 *  The demo build has no API, so the approval card (live-only, from
 *  `GET /customer-app/work`) is absent here; `customer-app-workshop-flow.test.tsx`
 *  pins it. This proves the greeting, the stage rail, the shortcuts, the tab
 *  bar and that nothing overflows sideways in either direction.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const ROUTE = '/customer-app/home'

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

test.describe('CustomerHome — phone', () => {
  test('greeting, stage rail, three shortcuts and the four-tab bar', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('section[aria-labelledby="home-active"] ol > li')).toHaveCount(5)
      await expect(page.locator('section[aria-labelledby="home-active"] [aria-current="step"]')).toHaveCount(1)
      await expect(page.locator('main a[href="/customer-portal/booking"]')).toBeVisible()
      await expect(page.locator('main a[href="/customer-app/orders"]')).toBeVisible()
      await expect(page.locator('main a[href="/customer-app/garage"]')).toBeVisible()
      await expect(page.locator('main a[href="/portal-communications"]')).toBeVisible()
      await expect(page.locator('section[aria-labelledby="home-vehicles"] li').first()).toBeVisible()
      // The board's four tabs: Home, Bookings, Invoices, Account.
      const tabs = page.locator('[data-shell="customer-app"] nav[data-hide-on-keyboard] a')
      await expect(tabs).toHaveCount(4)
      await expect(tabs.first()).toHaveAttribute('aria-current', 'page')
      expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('CustomerHome — wide viewport', () => {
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
