import { test, expect, type Browser, type Page } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'

/** Campaigns, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`Campaigns{,.Dark,.Mobile,.Mobile.Dark}.dc.html`);
 *  the screen is `/campaigns`, the same name in the registry.
 *
 *  The demo build has no API, so these run with no consent count available —
 *  which is itself the assertion that matters: the composer's Send is
 *  `aria-disabled` and says why, rather than offering a send nobody has
 *  checked consent for. The consent arithmetic is pinned in
 *  `tests/component/campaigns-board-consent.test.tsx`.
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
  await gotoReady(page, '/campaigns')
  return { context, page, lang }
}

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('Campaigns — desktop', () => {
  test('renders the breadcrumb, figures, the composer and the list', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, DESKTOP)
    try {
      const crumbs = page.locator('main nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.getByRole('link')).toHaveCount(1)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('main section[aria-label]').first().locator('> div')).toHaveCount(4)
      await expect(page.locator('section[aria-labelledby="campaigns-list"]')).toBeVisible()
      // No consent count in the demo build → the send is not offered.
      const send = page.locator('section[aria-labelledby="campaigns-new"] button[aria-disabled]')
      await expect(send).toHaveAttribute('aria-disabled', 'true')
      expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('Campaigns — phone', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, the campaign list, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Campaigns & follow-up'))

      await expect(page.locator('section[aria-labelledby="campaigns-list"]')).toBeVisible()

      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
