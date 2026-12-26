import AxeBuilder from '@axe-core/playwright'
import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectNoEndpointText } from '../not-available'
import { expectTabsClearOfActionBar } from '../portal-action-bar'

/** CustomerBooking, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`CustomerBooking{,.Dark}.dc.html`, phone only);
 *  registered as `CustomerPortal.Booking` at `/customer-portal/booking`, tied
 *  together by `REGISTRY_ALIAS`. It renders in the customer portal's shell.
 *
 *  The demo build has no API, so confirming is disabled and says why; the
 *  live path is pinned by `live/customer-booking.spec.ts`. This proves the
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
        // Vehicle, day and slot take one choice; services take several.
        const groups = page.locator('main [role="radiogroup"]')
        await expect(groups).toHaveCount(3)
        await groups.first().locator('[role="radio"]').first().click()
        const services = page.locator('main [role="group"] [role="checkbox"]')
        await services.nth(0).click()
        await services.nth(1).click()
        await expect(page.locator('main [role="checkbox"][aria-checked="true"]')).toHaveCount(2)
        const slot = groups.last().locator('[role="radio"][aria-disabled="false"]').first()
        /* A second service makes the visit longer, and the times are read again:
         * one picked before that answer may be let go of. */
        await expect(async () => {
          await slot.click()
          await expect(slot).toHaveAttribute('aria-checked', 'true', { timeout: 500 })
        }).toPass()
        const small = await page
          .locator('main [role="radio"], main [role="checkbox"]')
          .evaluateAll((els) => els.filter((el) => el.getBoundingClientRect().height < 44 || el.getBoundingClientRect().width < 44).length)
        expect(small).toBe(0)
        const spilling = await groups
          .nth(1)
          .locator('[role="radio"] > span')
          .evaluateAll((els) => els.filter((el) => el.getBoundingClientRect().width > el.parentElement!.clientWidth).length)
        expect(spilling, 'a day whose date is wider than its chip').toBe(0)
        await expect(page.locator('textarea')).toBeVisible()
        await expect(page.locator('button[type="submit"]')).toBeVisible()
        expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
        expect(await overflow(page)).toBeLessThanOrEqual(0)
        if (label === 'phone') await expectTabsClearOfActionBar(page)
        await expectNoEndpointText(page)
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
        expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
        await page.screenshot({ path: info.outputPath(`${label}.png`), fullPage: true })
        await page.screenshot({ path: info.outputPath(`${label}-end.png`) })
      } finally {
        await context.close()
      }
    })
  })
}
