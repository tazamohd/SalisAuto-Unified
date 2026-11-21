import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBarForRecord } from '../shell-app-bar'
import { expectNoEndpointText, expectNotAvailable } from '../not-available'

/** ClaimDetail, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`ClaimDetail{,.Dark,.Mobile,.Mobile.Dark}.dc.html`)
 *  and registered under the same name at `/claims/detail?id=`.
 *
 *  The demo build has no insurance API, so these run against the screen's
 *  state without one (no claim, no total): they prove the chrome, the breadcrumb, the
 *  title and that nothing overflows sideways in either direction. No claim is
 *  invented for the sweep.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const ROUTE = '/claims/detail'

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }

async function open(
  browser: Browser,
  info: Parameters<typeof quadrant>[0],
  viewport: { width: number; height: number },
) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport, colorScheme: theme })
  await seedRole(context, 'owner')
  await seedTheme(context, theme)
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, ROUTE)
  return { context, page, lang }
}

const overflow = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('ClaimDetail — desktop', () => {
  test('renders the breadcrumb, the title and the not-connected panel', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, DESKTOP)
    try {
      const crumbs = page.locator('main nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('main nav a[href="/insurance-claims"]')).toBeVisible()
      // The claim region keeps its heading and says plainly it is not available.
      await expectNotAvailable(page, lang, 'Claim')
      await expectNoEndpointText(page)
      expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('ClaimDetail — phone', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled with the record the page's
      // `h1` names, and its menu opener; no navy header of the screen's own.
      await expectShellAppBarForRecord(page)
      await expectNotAvailable(page, lang, 'Claim')
      await expectNoEndpointText(page)

      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
