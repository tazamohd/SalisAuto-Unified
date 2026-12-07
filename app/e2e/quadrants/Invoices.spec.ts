import { test, expect, type Browser, type Page } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { openAt, sideways } from '../quadrant-open'
import { expectNoEndpointText } from '../not-available'
import { expectShellAppBar, say } from '../shell-app-bar'

/** Invoices, in all four theme x direction quadrants.
 *
 *  Boards: `Invoices{,.Mobile}.dc.html`; route `/invoices`. Covers the register: KPI row, search and the invoice table.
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
  await gotoReady(page, '/invoices')
  return { context, page, theme, lang }
}

const overflowOf = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('Invoices - desktop', () => {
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

  test('says what the API cannot back in a note, not as a zero', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // «Invoiced today» has no server figure behind it, so it is an
      // Unavailable value in the summary, never a zero. (The page-level
      // NotAvailable region went with live-audit M11: «Collected today» is
      // now the daily close's own figure, and the credit note is no longer
      // announced — see Invoices.tsx.)
      await expect(page.locator('main [data-unavailable]').first()).toBeVisible()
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

test.describe('Invoices - tablet', () => {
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

test.describe('Invoices - mobile', () => {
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
test.describe('Invoices — board regions', () => {
  test('draws the summary, the register with the fixture invoices, and what it cannot total', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/invoices')
    try {
      const summary = page.getByRole('region', { name: say(lang, 'Invoice summary') })
      await expect(summary).toBeVisible()
      await expect(summary.locator('[data-unavailable]').first()).toBeVisible()
      const register = page.locator('main table')
      await expect(register).toBeVisible()
      await expect(register.getByRole('row').filter({ hasText: 'INV-2026-0142' })).toHaveCount(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
  test('sits under the shell’s one app bar, titled for the page, with one h1', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 390, height: 844 }, '/invoices')
    try {
      // The shell's one navy app bar names the page (the board's mobile
      // canvas puts the title there); the screen draws no navy header of its
      // own, and the page keeps one h1.
      await expectShellAppBar(page, say(lang, 'Invoices'))
      expect(await sideways(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
