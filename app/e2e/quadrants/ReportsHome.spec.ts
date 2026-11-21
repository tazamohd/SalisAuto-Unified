import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { openAt, sideways } from '../quadrant-open'
import { expectNoEndpointText, expectNotAvailable } from '../not-available'
import { expectShellAppBar, say } from '../shell-app-bar'

/** ReportsHome, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`ReportsHome{,.Dark,.Mobile,.Mobile.Dark}.dc.html`);
 *  the screen is registered as `Reports` at `/reports`, tied together by
 *  `REGISTRY_ALIAS`.
 *
 *  The hub's report links are navigation and the saved-report list is the
 *  server's, empty on the demo build; nothing is invented for the sweep. It
 *  proves the heading, the direction, and that nothing overflows sideways at
 *  desktop, tablet and phone widths.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const ROUTE = '/reports'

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

for (const [name, viewport] of [
  ['desktop', DESKTOP],
  ['tablet', TABLET],
  ['phone', PHONE],
] as const) {
  test.describe(`ReportsHome — ${name}`, () => {
    test('renders a heading, mirrors with the language and does not overflow sideways', async ({ browser }, info) => {
      const { context, page, lang } = await open(browser, info, viewport)
      try {
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
        expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
        expect(await overflow(page)).toBeLessThanOrEqual(0)
        await expectNoEndpointText(page)
      } finally {
        await context.close()
      }
    })
  })
}

// ── Board regions and phone chrome (acceptance review) ──
test.describe('ReportsHome — board regions', () => {
  test('draws the period tabs, the key figures as not-available values, the charts and the library', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/reports')
    try {
      await expect(page.getByRole('tablist', { name: say(lang, 'Period') })).toBeVisible()
      await expect(page.getByRole('tablist', { name: say(lang, 'Period') }).getByRole('tab')).toHaveCount(3)
      const figures = page.getByRole('region', { name: say(lang, 'Key figures') })
      await expect(figures).toBeVisible()
      // Every key figure the server does not total is a not-available value,
      // never a zero.
      await expect(figures.locator('[data-unavailable]')).toHaveCount(6)
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Daily revenue') }).first()).toBeVisible()
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Revenue mix') }).first()).toBeVisible()
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Invoiced by status') }).first()).toBeVisible()
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Report library') }).first()).toBeVisible()
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Saved reports') }).first()).toBeVisible()
      await expectNotAvailable(page, lang, 'Suggestions')
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
  test('sits under the shell’s one app bar, titled for the page, with one h1', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 390, height: 844 }, '/reports')
    try {
      // The shell's one navy app bar names the page (the board's mobile
      // canvas puts the title there); the screen draws no navy header of its
      // own, and the page keeps one h1.
      await expectShellAppBar(page, say(lang, 'Reports'))
      expect(await sideways(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
