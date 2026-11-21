import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedTheme, seedLanguage } from '../helpers'
import { expectNoEndpointText } from '../not-available'

/** SignIn, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`SignIn{,.Dark,.Mobile,.Mobile.Dark}.dc.html`); the
 *  screen is `Login` at `/login`, tied together by `REGISTRY_ALIAS`. It is
 *  public by design: there is no role to gate before someone has signed in.
 *
 *  The visitor has no session, so none is seeded. The demo build has no API;
 *  nothing is submitted here, so the spec asserts structure and geometry only.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const ROUTE = '/login'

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
  test.describe(`SignIn — ${label}`, () => {
    test('renders the form in the right direction and theme without sideways overflow', async ({ browser }, info) => {
      const { context, page, theme, lang } = await open(browser, info, viewport)
      try {
        await expect(page.locator('form input[type="email"]')).toBeVisible()
        await expect(page.locator('form input[type="password"]')).toBeVisible()
        await expect(page.locator('form button[type="submit"]')).toBeVisible()
        await expect(page.locator('form a[href="/forgot-password"]')).toBeVisible()
        await expect(page.locator('form a[href="/register"]')).toBeVisible()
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
