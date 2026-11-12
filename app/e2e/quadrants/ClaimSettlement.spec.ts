import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'

/** ClaimSettlement, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`ClaimSettlement{,.Dark,.Mobile,.Mobile.Dark}.dc.html`);
 *  the screen is registered as `Claim-Settlement` at `/claims/settlements`,
 *  tied together by `REGISTRY_ALIAS`.
 *
 *  The demo build has no insurance API, so these run against the screen's
 *  state without one (no claim, no total): they prove the chrome, the breadcrumb, the
 *  title and that nothing overflows sideways in either direction. No claim is
 *  invented for the sweep.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const ROUTE = '/claims/settlements'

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

test.describe('ClaimSettlement — desktop', () => {
  test('renders the breadcrumb, the title and the not-connected panel', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, DESKTOP)
    try {
      const crumbs = page.locator('main nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('section[aria-labelledby="due-by-insurer"]')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      expect(await overflow(page)).toBeLessThanOrEqual(0)
    } finally {
      await context.close()
    }
  })
})

test.describe('ClaimSettlement — phone', () => {
  test('owns its chrome: sub-header with back, a menu opener, one scroller', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      await expect(page.locator('header a[href="/insurance-claims"]')).toBeVisible()
      await expect(page.locator('header button[aria-label]')).toHaveCount(1)
      await expect(page.locator('section[aria-labelledby="due-by-insurer"]')).toBeVisible()
      expect(await overflow(page)).toBeLessThanOrEqual(0)
    } finally {
      await context.close()
    }
  })
})
