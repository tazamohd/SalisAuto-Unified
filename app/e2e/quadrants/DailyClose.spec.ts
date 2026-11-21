import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { openAt, sideways } from '../quadrant-open'
import { expectNoEndpointText, expectNotAvailable } from '../not-available'
import { expectShellAppBar, say } from '../shell-app-bar'

/** DailyClose, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`DailyClose{,.Dark,.Mobile,.Mobile.Dark}.dc.html`);
 *  the screen is registered as `Daily-Close` at `/daily-close`, tied together
 *  by `REGISTRY_ALIAS`.
 *
 *  The demo build has no API, so the cash box renders its not-connected
 *  notice: no payment is summed and no count is invented. The sweep proves the
 *  chrome, the heading, the direction, and that nothing overflows sideways at
 *  desktop, tablet and phone widths.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const ROUTE = '/daily-close'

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
  test.describe(`DailyClose — ${name}`, () => {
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
test.describe('DailyClose — board regions', () => {
  test('keeps the board’s two regions and says each is not available, with no sum invented', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/daily-close')
    try {
      // DailyClose.dc.html: «Today's receipts» and «Before closing». The
      // fixture build has no payments to sum, so each region keeps its
      // heading and says so; no figure stands in.
      await expectNotAvailable(page, lang, 'Receipts of the day')
      await expectNotAvailable(page, lang, 'Before closing')
      await expect(page.locator('main [data-not-available="true"]')).toHaveCount(2)
      await expect(page.getByRole('alert')).toHaveCount(0)
      await expect(page.locator('main')).not.toContainText(/16,903\.25|12,001\.31/)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
  test('sits under the shell’s one app bar, titled for the page, with one h1', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 390, height: 844 }, '/daily-close')
    try {
      // The shell's one navy app bar names the page (the board's mobile
      // canvas puts the title there); the screen draws no navy header of its
      // own, and the page keeps one h1.
      await expectShellAppBar(page, say(lang, 'Daily close'))
      expect(await sideways(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
