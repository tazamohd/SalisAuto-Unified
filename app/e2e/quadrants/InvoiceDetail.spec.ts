import { test, expect, type Browser, type Page } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { openAt, sideways } from '../quadrant-open'
import { expectNoEndpointText } from '../not-available'
import { expectShellAppBar, say } from '../shell-app-bar'

/** InvoiceDetail, in all four theme x direction quadrants.
 *
 *  Boards: `InvoiceDetail{,.Mobile}.dc.html`; route `/invoice-detail`. Covers one invoice: status rail, lines and totals.
 *
 *  The demo build has no API, so no invoice figure may appear: the screen
 *  shows its honest empty / not-connected state, never the board's sample
 *  numbers. NOTHING IS LOCATED BY A LABEL: every string is translated, so the
 *  assertions count structure (headings) and measure geometry.
 */

const PHONE = { width: 390, height: 844 }
const TABLET = { width: 768, height: 1024 }
const DESKTOP = { width: 1280, height: 720 }
const BOARD_SAMPLE_FIGURES = /INV-26-02219|42,780\.50|18,450\.00|1,546\.75|RCT-26-01544/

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
  await gotoReady(page, '/invoice-detail')
  return { context, page, theme, lang }
}

const overflowOf = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('InvoiceDetail - desktop', () => {
  test('renders one page heading and draws none of the board sample figures', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      const body = await page.locator('main').innerText()
      expect(body).not.toMatch(BOARD_SAMPLE_FIGURES)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('fits 1280 with nothing spilling sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      expect(await overflowOf(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('InvoiceDetail - tablet', () => {
  test('fits 768 with nothing spilling sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, TABLET)
    try {
      expect(await overflowOf(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('InvoiceDetail - mobile', () => {
  test('fits the phone, with nothing spilling sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      expect(await overflowOf(page)).toBeLessThanOrEqual(1)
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

// ── Board regions and phone chrome (acceptance review) ──
test.describe('InvoiceDetail — board regions', () => {
  test('opens a real fixture invoice by id: its rail, its tabs, its lines and its payment panel', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/invoice-detail?id=INV-2026-0141')
    try {
      // INV-2026-0141 is the second fixture invoice (src/data/generated
      // tables.ts INVOICES), opened by id — not the register's first row.
      await expect(page.getByRole('heading', { level: 1 })).toContainText('INV-2026-0141')
      await expect(page.getByRole('navigation', { name: say(lang, 'Workflow') })).toBeVisible()
      const tabs = page.getByRole('tablist', { name: say(lang, 'Invoice tabs') })
      await expect(tabs).toBeVisible()
      await expect(tabs.getByRole('tab').first()).toHaveAttribute('aria-selected', 'true')
      await expect(page.locator('main table').first()).toBeVisible()
      expect(await page.locator('main table').first().getByRole('row').count()).toBeGreaterThan(1)
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Payment') }).first()).toBeVisible()
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
  test('sits under the shell’s one app bar, titled for the page, with one h1', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 390, height: 844 }, '/invoice-detail?id=INV-2026-0141')
    try {
      // The shell's one navy app bar names the page (the board's mobile
      // canvas puts the title there); the screen draws no navy header of its
      // own, and the page keeps one h1.
      await expectShellAppBar(page, `${say(lang, 'Customer invoice')} INV-2026-0141`)
      expect(await sideways(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
