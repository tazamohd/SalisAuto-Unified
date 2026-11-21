import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedTheme, seedLanguage } from '../helpers'
import { expectNoEndpointText } from '../not-available'

/** WorkshopSetup, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`WorkshopSetup{,.Dark,.Mobile,.Mobile.Dark}.dc.html`);
 *  the screen is `Onboarding` at `/onboarding`, tied together by
 *  `REGISTRY_ALIAS`. Public by design, like the rest of the first-run flow.
 *  With no session nothing is read or written: the wizard opens on the first
 *  of its four steps, with no organization data prefilled.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const ROUTE = '/onboarding'

const PHONE = { width: 390, height: 844 }
const TABLET = { width: 768, height: 1024 }
const DESKTOP = { width: 1280, height: 720 }

async function open(
  browser: Browser,
  info: Parameters<typeof quadrant>[0],
  viewport: { width: number; height: number },
) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport, colorScheme: theme })
  await seedTheme(context, theme)
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, ROUTE)
  return { context, page, theme, lang }
}

const overflow = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

for (const [label, viewport] of [
  ['desktop', DESKTOP],
  ['tablet', TABLET],
  ['phone', PHONE],
] as const) {
  test.describe(`WorkshopSetup — ${label}`, () => {
    test('opens on step one of four in the right direction and theme without sideways overflow', async ({ browser }, info) => {
      const { context, page, theme, lang } = await open(browser, info, viewport)
      try {
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
        await expect(page.locator('ol li')).toHaveCount(4)
        await expect(page.locator('ol li[aria-current="step"]')).toHaveCount(1)
        await expect(page.locator('main input').first()).toBeVisible()
        expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
        expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(theme === 'dark')
        expect(await overflow(page)).toBeLessThanOrEqual(0)
        await expectNoEndpointText(page)
      } finally {
        await context.close()
      }
    })
  })
}
