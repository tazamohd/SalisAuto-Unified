import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { openAt, sideways } from '../quadrant-open'
import { expectNoEndpointText, expectNotAvailable } from '../not-available'
import { expectShellAppBar, say } from '../shell-app-bar'

/** RevenueReport, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`RevenueReport{,.Dark,.Mobile,.Mobile.Dark}.dc.html`);
 *  the screen is registered as `SalesReports` at `/sales-reports`, tied
 *  together by `REGISTRY_ALIAS`.
 *
 *  Invoice rows and totals are the server's; the demo build shows the screen's
 *  own empty or not-connected state and no figure is invented. The sweep
 *  proves the heading, the direction, and that nothing overflows sideways at
 *  desktop, tablet and phone widths.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const ROUTE = '/sales-reports'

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
  test.describe(`RevenueReport — ${name}`, () => {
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
test.describe('RevenueReport — board regions', () => {
  test('says the period totals are not available and lists the invoices it can read', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/sales-reports')
    try {
      await expectNotAvailable(page, lang, 'Period totals')
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Invoices') }).first()).toBeVisible()
      const table = page.locator('main table')
      await expect(table).toBeVisible()
      // The fixture invoices are listed by their number.
      await expect(table.getByRole('row').filter({ hasText: 'INV-2026-0142' })).toHaveCount(1)
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Largest invoices') }).first()).toBeVisible()
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
  test('sits under the shell’s one app bar, titled for the page, with one h1', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 390, height: 844 }, '/sales-reports')
    try {
      // The shell's one navy app bar names the page (the board's mobile
      // canvas puts the title there); the screen draws no navy header of its
      // own, and the page keeps one h1.
      await expectShellAppBar(page, say(lang, 'Revenue analysis'))
      expect(await sideways(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
