import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText, expectNotAvailable } from '../not-available'

/** ProfitLoss, in all four theme × direction quadrants.
 *
 *  The boards are `ProfitLoss{,.Mobile}.dc.html`; the screen is registered as
 *  `Profit-Analysis` at `/profit-analysis` (the owner's mapping, 2026-11-04),
 *  and `REGISTRY_ALIAS` ties the two together.
 *
 *  SCOPE. Both compositions, as the owner, on the demo build — which has no
 *  BI API, so the screen says the income statement is not available and shows
 *  no money at all. The
 *  boards' gross margin, COGS and gross profit lines, labour/parts split,
 *  month-on-month change, month switcher and suggestion card are deliberately
 *  absent; see WAVE-0.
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
  await gotoReady(page, '/profit-analysis')
  return { context, page, theme, lang }
}

test.describe('ProfitLoss — desktop', () => {
  test('renders the board’s breadcrumb, title and link to Expenses', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      await expect(page.locator('main a[href="/expenses"]')).toHaveCount(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('with no API, shows no money and no figure from the board', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info)
    try {
      const main = page.locator('main')
      // No statement, no key figures. The statement's place is held by one
      // not-available region in plain words — the endpoint it used to print
      // («GET /bi/reports/profit») was developer text and is gone.
      await expect(main.locator('section[aria-label]')).toHaveCount(1)
      await expectNotAvailable(page, lang, 'Income statement')
      await expectNoEndpointText(page)
      const body = await main.innerText()
      expect(body).not.toMatch(/SAR|ر\.س/)
      expect(body).not.toMatch(/18,000|COGS/)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('fits 1280 with nothing spilling sideways', async ({ browser }, info) => {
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

test.describe('ProfitLoss — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Profit & Loss'))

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
