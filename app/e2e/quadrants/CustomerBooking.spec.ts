import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectNoEndpointText } from '../not-available'

/** CustomerBooking, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`CustomerBooking{,.Dark}.dc.html`, phone only);
 *  registered as `CustomerPortal.Booking` at `/customer-portal/booking`, tied
 *  together by `REGISTRY_ALIAS`. It renders in the customer portal's shell.
 *
 *  The demo build has no API, so confirming is disabled and says why; the
 *  live path is pinned by `portal-booking-live.test.tsx`. This proves the
 *  pickers, the foot bar and that nothing overflows sideways.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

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
  await gotoReady(page, '/customer-portal/booking')
  return { context, page, lang }
}

const overflow = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

for (const [label, viewport] of [['phone', PHONE], ['desktop', DESKTOP]] as const) {
  test.describe(`CustomerBooking — ${label}`, () => {
    test('vehicle, service, day and slot pickers, and the confirm', async ({ browser }, info) => {
      const { context, page, lang } = await open(browser, info, viewport)
      try {
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        // Vehicle, service, day, slot: four single-choice groups.
        await expect(page.locator('[role="radiogroup"]')).toHaveCount(4)
        await expect(page.locator('[role="radiogroup"]').first().locator('[role="radio"]').first()).toBeVisible()
        await expect(page.locator('textarea')).toBeVisible()
        await expect(page.locator('button[type="submit"]')).toBeVisible()
        expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
        expect(await overflow(page)).toBeLessThanOrEqual(0)
        await expectNoEndpointText(page)
      } finally {
        await context.close()
      }
    })
  })
}
