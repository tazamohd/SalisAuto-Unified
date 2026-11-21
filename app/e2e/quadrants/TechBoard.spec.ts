import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { openAt } from '../quadrant-open'
import { expectNoEndpointText, expectNotAvailable } from '../not-available'

/** TechBoard, in all four theme x direction quadrants.
 *
 *  Named for the canvas (`TechBoard{,.Dark,.Mobile,.Mobile.Dark}.dc.html`); the
 *  screen is registered as `Service-Bay-Dashboard` at `/service-bay-dashboard`, tied together by
 *  `REGISTRY_ALIAS`.
 *
 *  The demo build has no API, so this proves the chrome, the title, the
 *  direction and that nothing overflows sideways at desktop, tablet and phone.
 *  No technician, shift or job is invented for the sweep: regions without data
 *  show their honest empty, not-connected or not-available state.
 *
 *  NOTHING IS LOCATED BY A LABEL: every string on screen is translated.
 */

const ROUTE = '/service-bay-dashboard'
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

test.describe('TechBoard — desktop', () => {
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

test.describe('TechBoard — tablet', () => {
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

test.describe('TechBoard — phone', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Technicians & bays'))

      expect(await overflow(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

// ── Board regions and phone chrome (acceptance review) ──
test.describe('TechBoard — board regions', () => {
  test('draws the technicians and the unassigned column, naming what it cannot back', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/service-bay-dashboard')
    try {
      await expectNotAvailable(page, lang, 'On shift, utilisation and billing efficiency')
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Technicians') }).first()).toBeVisible()
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Unassigned') }).first()).toBeVisible()
      await expectNotAvailable(page, lang, 'Suggestions')
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
