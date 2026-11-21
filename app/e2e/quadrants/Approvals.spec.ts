import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { openAt } from '../quadrant-open'
import { expectNoEndpointText, expectNotAvailable } from '../not-available'

/** Approvals, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`Approvals{,.Dark,.Mobile,.Mobile.Dark}.dc.html`); the
 *  screen is registered as `ApprovalInbox` at `/approval-inbox`, tied together
 *  by `REGISTRY_ALIAS`.
 *
 *  The demo build has no approvals API, so the queue is the estimates
 *  collection and no decision is made here: these prove the chrome, the
 *  breadcrumb, the title, the filter rail, the rules card and that nothing
 *  overflows sideways in either direction or on a tablet. No approval is
 *  invented for the sweep and none is approved or rejected.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const ROUTE = '/approval-inbox'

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
  await seedRole(context, 'owner')
  await seedTheme(context, theme)
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, ROUTE)
  return { context, page, lang }
}

const overflow = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('Approvals — desktop', () => {
  test('renders the breadcrumb, the title, the filter rail and the rules card', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, DESKTOP)
    try {
      const crumbs = page.locator('main nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      // The header's one link to another screen is the notification settings.
      await expect(page.locator('main a[href="/notification-settings"]')).toBeVisible()
      await expect(page.locator('main [role="radiogroup"]').first()).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('Approvals — tablet', () => {
  test('does not overflow sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, TABLET)
    try {
      await expect(page.getByRole('heading', { level: 1 }).or(page.locator('header h1')).first()).toBeVisible()
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('Approvals — phone', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, the decision filters, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Approvals'))

      await expect(page.locator('[role="radiogroup"]').first()).toBeVisible()

      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

// ── Board regions and phone chrome (acceptance review) ──
test.describe('Approvals — board regions', () => {
  test('draws the queue and the rules card, whose per-workshop rules are not available', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/approval-inbox')
    try {
      await expect(page.getByRole('region', { name: say(lang, 'Key figures') })).toBeVisible()
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Waiting on you') }).first()).toBeVisible()
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Approval rules') }).first()).toBeVisible()
      await expectNotAvailable(page, lang, 'Rules per workshop', { level: 3 })
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
