import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'

/** Expenses, in all four theme × direction quadrants.
 *
 *  The boards are `Expenses{,.Mobile}.dc.html`; the registry entry has the
 *  same name, so no alias is needed.
 *
 *  SCOPE. Both compositions, as the accountant — the role holding `accounting:c`, so "New expense" is drawn; the owner's grant on accounting authorises and does not create. The
 *  board's inline form fields with no column (cost centre, reclaimable VAT,
 *  supplier VAT number, receipt photo) and its per-category monthly totals are
 *  deliberately absent; see WAVE-0.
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
  await gotoReady(page, '/expenses')
  return { context, page, theme, lang }
}

test.describe('Expenses — desktop', () => {
  test('renders the board’s breadcrumb, title, cross-links and sections', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      // The board's two cross-links, by their routes.
      await expect(page.locator('main a[href="/bank-reconciliation"]')).toHaveCount(1)
      // "New expense" and "Recent".
      await expect(page.locator('main h2')).toHaveCount(2)
      await expect(page.locator('main table')).toHaveCount(1)
      await expect(page.locator('main table tbody tr').first()).toBeVisible()
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('invents no VAT, no cost centre and no category total', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const main = page.locator('main')
      await expect(main.locator('[role="switch"]')).toHaveCount(0)
      await expect(main.locator('[role="tablist"]')).toHaveCount(0)
      const body = await main.innerText()
      expect(body).not.toMatch(/212,230\.00|142,000|EXP-26-0418/)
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

test.describe('Expenses — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Expenses'))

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
