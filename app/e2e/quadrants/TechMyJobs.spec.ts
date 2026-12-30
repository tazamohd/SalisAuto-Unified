import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { openAt, sideways } from '../quadrant-open'
import { expectNoEndpointText } from '../not-available'
import { say } from '../shell-app-bar'

/** TechMyJobs, in all four theme x direction quadrants.
 *
 *  Named for the canvas (`TechMyJobs{,.Dark,.Mobile,.Mobile.Dark}.dc.html`); the
 *  screen is registered as `Technician-Portal-My-Jobs` at `/technician-portal-my-jobs`, tied together by
 *  `REGISTRY_ALIAS`.
 *
 *  The demo build has no API, so this proves the chrome, the title, the
 *  direction and that nothing overflows sideways at desktop, tablet and phone.
 *  No technician, shift or job is invented for the sweep: regions without data
 *  show their honest empty, not-connected or not-available state.
 *
 *  NOTHING IS LOCATED BY A LABEL: every string on screen is translated.
 */

const ROUTE = '/technician-portal-my-jobs'
const DESKTOP = { width: 1280, height: 720 }
const TABLET = { width: 768, height: 1024 }
const PHONE = { width: 390, height: 844 }

async function open(
  browser: Browser,
  info: Parameters<typeof quadrant>[0],
  viewport: { width: number; height: number },
) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport, colorScheme: theme })
  await seedRole(context, 'owner')
  await seedTheme(context, theme)
  // After seedRole, which pins English.
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, ROUTE)
  return { context, page, lang }
}

const overflow = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('TechMyJobs — desktop', () => {
  test('renders the breadcrumb and the title, in the right direction', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, DESKTOP)
    try {
      const crumbs = page.locator('main nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      expect(await overflow(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('TechMyJobs — tablet', () => {
  test('fits the tablet, with nothing spilling sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, TABLET)
    try {
      expect(await overflow(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('TechMyJobs — phone', () => {
  test('shows the title inside the portal shell, no sideways overflow', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(await overflow(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

// ── Board regions and phone chrome (acceptance review) ──
test.describe('TechMyJobs — board regions', () => {
  test('lists the technician’s jobs under «Up next», each row opening its job, and no empty «Waiting»', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/technician-portal-my-jobs', 'technician')
    try {
      const upNext = page.getByRole('region', { name: say(lang, 'Up next') })
      await expect(upNext.getByRole('heading', { level: 2, name: say(lang, 'Up next') })).toBeVisible()
      const card = upNext.getByRole('link').first()
      await expect(card).toHaveAttribute('href', /^\/technician-portal\/job-detail\?id=/)
      /* No demo job waits on somebody else, and the group is drawn only when one does. */
      await expect(page.getByRole('region', { name: say(lang, 'Waiting') })).toHaveCount(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
  test('on a phone, sits under the portal’s own single header (outside AppShell), with one h1', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 390, height: 844 }, '/technician-portal-my-jobs', 'technician')
    try {
      // The technician portal is a PortalShell surface, not an AppShell
      // screen: there is no navy shell app bar to title. Its own sticky
      // header is the only header above the page, and the page has one h1.
      await expect(page.locator('header.bg-salis-navy')).toHaveCount(0)
      const portalHeaders = await page.evaluate(() =>
        Array.from(document.querySelectorAll('header')).filter((h) => {
          const r = h.getBoundingClientRect()
          return r.width > 0 && r.height > 0 && r.top <= 1 && getComputedStyle(h).position === 'sticky'
        }).length,
      )
      expect(portalHeaders).toBe(1)
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(say(lang, 'My jobs'))
      expect(await sideways(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
