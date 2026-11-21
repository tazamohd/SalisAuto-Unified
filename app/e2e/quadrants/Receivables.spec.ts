import { test, expect, type Browser, type Page } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { openAt, sideways } from '../quadrant-open'
import { expectNoEndpointText, expectNotAvailable } from '../not-available'
import { expectShellAppBar, say } from '../shell-app-bar'

/** Receivables, in all four theme x direction quadrants.
 *
 *  Boards: `Receivables{,.Mobile}.dc.html`; route `/accounts-receivable`. Covers outstanding invoices and the server aging.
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
  await gotoReady(page, '/accounts-receivable')
  return { context, page, theme, lang }
}

const overflowOf = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('Receivables - desktop', () => {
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
      // The board regions with no backing data are NotAvailable regions (section role=group).
      await expect(page.locator('main section[role="group"]').first()).toBeVisible()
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

test.describe('Receivables - tablet', () => {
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

test.describe('Receivables - mobile', () => {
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
test.describe('Receivables — board regions', () => {
  test('keeps the ageing, the customer accounts and the outstanding invoices, naming what it cannot back', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/accounts-receivable')
    try {
      await expectNotAvailable(page, lang, 'Ageing is not available yet')
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Customer accounts') }).first()).toBeVisible()
      await expectNotAvailable(page, lang, 'Credit limits, credit terms, Hold credit and Statement are not available yet')
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Outstanding Invoices') }).first()).toBeVisible()
      await expect(page.locator('main table')).toBeVisible()
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
  test('sits under the shell’s one app bar, titled for the page, with one h1', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 390, height: 844 }, '/accounts-receivable')
    try {
      // The shell's one navy app bar names the page (the board's mobile
      // canvas puts the title there); the screen draws no navy header of its
      // own, and the page keeps one h1.
      await expectShellAppBar(page, say(lang, 'Receivables'))
      expect(await sideways(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
