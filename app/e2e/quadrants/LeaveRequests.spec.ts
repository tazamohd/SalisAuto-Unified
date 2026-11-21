import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText, expectNotAvailable } from '../not-available'

/** LeaveRequests, in all four theme × direction quadrants.
 *
 *  One of these per ported screen; `check-design-coverage.mjs` counts a screen
 *  as swept when this file exists. Named for the canvas
 *  (`LeaveRequests{,.Mobile}.dc.html`); the screen is registered as
 *  `Leave-Requests` at `/leave-requests`, tied together by `REGISTRY_ALIAS`.
 *
 *  WHAT THIS CAN AND CANNOT PROVE. The e2e build is the demo build, which has
 *  no API, and the HR fixtures are empty on purpose — a leave request names an
 *  employee and there are no fixture employees to name. So the request rows
 *  and the approve / reject controls are not rendered here, and are not
 *  asserted here. What this measures is the chrome the board draws around them:
 *  the breadcrumb, the title, the section, the honest "not available" state,
 *  and the phone frame under the shell's app bar. The row rendering is
 *  covered by `tests/hr-leave-requests.test.tsx`, which supplies rows.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }

async function open(
  browser: Browser,
  info: Parameters<typeof quadrant>[0],
  viewport: { width: number; height: number } = DESKTOP,
) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport, colorScheme: theme })
  await seedRole(context, 'owner')
  await seedTheme(context, theme)
  // After seedRole, which pins English.
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, '/leave-requests')
  return { context, page, theme, lang }
}

test.describe('LeaveRequests — desktop', () => {
  test('renders the board’s breadcrumb, title and request section', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // Two crumbs: the staff directory link, then the page itself — found by
      // `aria-current` on a span, because the sidebar's active link carries
      // `aria-current="page"` too.
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)

      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByRole('heading', { level: 2 })).toHaveCount(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('says plainly that the list is not available, rather than drawing rows', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info)
    try {
      // The board's region keeps its heading and becomes a `NotAvailable`
      // panel in the reader's words; no request row exists to be found, and no
      // endpoint or collection name is printed to the user.
      await expect(page.locator('main ul > li')).toHaveCount(0)
      await expectNotAvailable(page, lang, 'Requests', { level: 3 })
      await expect(page.locator('main span[translate="no"]')).toHaveCount(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('fits the desktop, with nothing spilling sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('LeaveRequests — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Leave Requests'))

      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(sideways).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('fits the phone, with nothing spilling sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('mirrors and themes itself from the seeded session', async ({ browser }, info) => {
    const { context, page, theme, lang } = await open(browser, info, PHONE)
    try {
      await expect
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(theme === 'dark')
      await expect
        .poll(() => page.evaluate(() => document.documentElement.dir))
        .toBe(lang === 'ar' ? 'rtl' : 'ltr')
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
