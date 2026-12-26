import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectNoEndpointText } from '../not-available'

/** CustomerPay, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`CustomerPay{,.Dark}.dc.html`, phone only). Ported
 *  onto `CustomerApp.Orders` at `/customer-app/orders` — the Invoices tab —
 *  whose work cards carry the invoice and payment block (PLAN.md class C,
 *  decided at port time; tied together by `REGISTRY_ALIAS`).
 *
 *  The invoice / payment-method block reads `GET /customer-app/work`, which
 *  the demo build does not have, so it is absent here; the pay button, its
 *  unavailable state and the counter note are pinned by
 *  `customer-work-cards.test.tsx`. This proves the title row, the Invoices tab
 *  being the current one, and the layout in all four quadrants.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const ROUTE = '/customer-app/orders'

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

test.describe('CustomerPay — phone', () => {
  test('title row with back, and Invoices is the current tab', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      await expect(page.locator('main a[href="/customer-app/home"]')).toBeVisible()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      // The board's four tabs: Home, Bookings, Invoices, Account.
      const tabs = page.locator('[data-shell="customer-app"] nav[data-hide-on-keyboard] a')
      await expect(tabs).toHaveCount(4)
      await expect(page.locator('nav[data-hide-on-keyboard] a[href="/customer-app/orders"]')).toHaveAttribute('aria-current', 'page')
      expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('CustomerPay — wide viewport', () => {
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
