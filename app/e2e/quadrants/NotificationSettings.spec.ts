import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { openAt } from '../quadrant-open'
import { expectNoEndpointText, expectNotAvailable } from '../not-available'

/** NotificationSettings, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`NotificationSettings{,.Dark,.Mobile,.Mobile.Dark}.dc.html`);
 *  the screen is registered as `Notification-Settings` at `/notification-settings`,
 *  tied together by `REGISTRY_ALIAS`.
 *
 *  The demo build has no API, so the screen shows its not-connected notice:
 *  the sweep proves the chrome and the geometry, and saves no preference.
 *  Nothing is located by a label — every string on screen is translated — and
 *  nothing is invented for the sweep. Desktop, tablet and phone are all
 *  checked for sideways overflow.
 */

const ROUTE = '/notification-settings'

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

test.describe('NotificationSettings — desktop', () => {
  test('renders the breadcrumb and the title', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, DESKTOP)
    try {
      const crumbs = page.locator('main nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('NotificationSettings — tablet', () => {
  test('does not overflow sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, TABLET)
    try {
      await expect(page.locator('main h1, header h1').first()).toBeVisible()
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('NotificationSettings — phone', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Notification settings'))

      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

// ── Board regions and phone chrome (acceptance review) ──
test.describe('NotificationSettings — board regions', () => {
  test('says «What reaches me, where» is not available, in plain words with no endpoint', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/notification-settings')
    try {
      await expectNotAvailable(page, lang, 'What reaches me, where')
      await expect(page.getByRole('switch')).toHaveCount(0)
      await expect(page.locator('main [translate="no"]')).toHaveCount(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
