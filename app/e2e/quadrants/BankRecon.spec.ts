import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'

/** BankRecon, in all four theme × direction quadrants.
 *
 *  The boards are `BankRecon{,.Mobile}.dc.html`; the screen is registered as
 *  `BankReconciliation` at `/bank-reconciliation`, and the gate's
 *  `REGISTRY_ALIAS` ties the two together. The file takes the canvas's name
 *  because that is the name the gate looks for.
 *
 *  SCOPE. Both compositions, on the demo build — where no bank-statement
 *  source is connected, so the board's decision section shows the honest
 *  no-source state and the account section an em dash. The per-line hints,
 *  split / other-income / fee / ignore choices, the import time, the
 *  suggestion card and the unmatched-difference total are deliberately absent;
 *  see WAVE-0.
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
  await seedRole(context, 'accountant')
  await seedTheme(context, theme)
  // After seedRole, which pins English.
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, '/bank-reconciliation')
  return { context, page, theme, lang }
}

test.describe('BankRecon — desktop', () => {
  test('renders the board’s breadcrumb, title and sections', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // Finance, then the page itself — a span, not a link, so the sidebar's
      // own `aria-current` link is not what this finds.
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)

      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      // The decision section, the account section's fixture card has no
      // heading, and the book side: two section headings.
      await expect(page.locator('main h2')).toHaveCount(2)
      // The book side's table is the one table on the screen.
      await expect(page.locator('main table')).toHaveCount(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('draws no statement line, no difference and no decision it cannot make', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const main = page.locator('main')
      // No source: the import control is present and refused, and nothing in
      // the decision section is a live action.
      await expect(main.locator('button[disabled]')).toHaveCount(1)
      await expect(main.locator('select')).toHaveCount(0)
      // The board's fixture figures never leak in.
      const body = await main.innerText()
      expect(body).not.toMatch(/16,903\.25|18,420\.00|4410/)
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

test.describe('BankRecon — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Bank Reconciliation'))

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
