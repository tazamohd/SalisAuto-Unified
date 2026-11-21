import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'

/** SettingsRoles, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`SettingsRoles{,.Dark,.Mobile,.Mobile.Dark}.dc.html`);
 *  the screen is registered as `RolesPermissions` at `/roles-permissions`,
 *  tied together by `REGISTRY_ALIAS`.
 *
 *  The role matrix is the shipped table, so it renders in the demo build; the
 *  per-role staff counts need the API and are absent there rather than zero.
 *  Nothing is located by a label — every string on screen is translated — and
 *  nothing is invented for the sweep. Desktop, tablet and phone are all
 *  checked for sideways overflow.
 */

const ROUTE = '/roles-permissions'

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

test.describe('SettingsRoles — desktop', () => {
  test('renders the breadcrumb, the title, the matrix and the role list', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, DESKTOP)
    try {
      const crumbs = page.locator('main nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(2)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('main table').first()).toBeVisible()
      await expect(page.locator('main [role="radiogroup"]').first()).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('SettingsRoles — tablet', () => {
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

test.describe('SettingsRoles — phone', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, the role picker, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Users & roles'))

      await expect(page.locator('[role="radiogroup"]').first()).toBeVisible()

      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
