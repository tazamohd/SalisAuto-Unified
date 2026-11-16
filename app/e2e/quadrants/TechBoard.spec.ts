import { test, expect, type Browser, type Page } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'

/** TechBoard, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`TechBoard{,.Dark,.Mobile,.Mobile.Dark}.dc.html`);
 *  the screen is `Service-Bay-Dashboard` at `/service-bay-dashboard`, paired
 *  by the gate's `REGISTRY_ALIAS` (PLAN.md §2, class A).
 *
 *  The demo build has no API, so the bay board cannot derive occupancy — the
 *  assertion that matters is that neither the technicians nor the unassigned
 *  queue claim a technician is free or a queue is empty. That arithmetic is
 *  pinned in `tests/component/techboard-panels.test.tsx`.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }

async function open(browser: Browser, info: Parameters<typeof quadrant>[0], viewport: { width: number; height: number }) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport, colorScheme: theme })
  await seedRole(context, 'owner')
  await seedTheme(context, theme)
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, '/service-bay-dashboard')
  return { context, page, lang }
}

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('TechBoard — desktop', () => {
  test('renders the breadcrumb, the bays, the technicians and the queue', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, DESKTOP)
    try {
      const crumbs = page.locator('main nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.getByRole('link')).toHaveCount(1)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('section[aria-labelledby="techboard-technicians"]')).toBeVisible()
      await expect(page.locator('section[aria-labelledby="techboard-unassigned"]')).toBeVisible()
      // Rota and the technician's own view, the board's two header links.
      await expect(page.locator('main a[href="/staff-scheduling"]')).toBeVisible()
      await expect(page.locator('main a[href="/technician-portal"]')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      expect(await overflow(page)).toBeLessThanOrEqual(0)
    } finally {
      await context.close()
    }
  })
})

test.describe('TechBoard — phone', () => {
  test('stacks the three panels in one scroller', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      await expect(page.locator('section[aria-labelledby="techboard-technicians"]')).toBeVisible()
      await expect(page.locator('section[aria-labelledby="techboard-unassigned"]')).toBeVisible()
      expect(await overflow(page)).toBeLessThanOrEqual(0)
    } finally {
      await context.close()
    }
  })
})
