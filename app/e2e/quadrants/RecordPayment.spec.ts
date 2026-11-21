import { test, expect, type Browser, type Page } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { openAt, sideways } from '../quadrant-open'
import { expectNoEndpointText, expectNotAvailable } from '../not-available'
import { expectShellAppBar, say } from '../shell-app-bar'

/** RecordPayment, in all four theme x direction quadrants.
 *
 *  Boards: `RecordPayment{,.Mobile}.dc.html`; route `/invoice-payment`. Covers the desk-side payment page, reached with an invoice id in the link.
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
  await gotoReady(page, '/invoice-payment')
  return { context, page, theme, lang }
}

const overflowOf = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('RecordPayment - desktop', () => {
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

test.describe('RecordPayment - tablet', () => {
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

test.describe('RecordPayment - mobile', () => {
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
test.describe('RecordPayment — board regions', () => {
  test('opens a real fixture invoice: the payment form, and each board extra as a not-available region', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/invoice-payment?id=INV-2026-0142')
    try {
      // INV-2026-0142 is a fixture invoice; the payment page renders its
      // form. Recording needs the server, so the form says so in its own
      // region, and the board's split, credit and tendered/change panels keep
      // their headings as not-available regions.
      await expect(page.getByRole('heading', { level: 1, name: say(lang, 'Record payment') })).toBeVisible()
      const form = page.locator('main form')
      await expect(form).toHaveCount(1)
      await expect(form.getByRole('combobox').first()).toBeVisible()
      await expectNotAvailable(page, lang, 'Needs the live server', { within: form })
      await expectNotAvailable(page, lang, 'Split payment')
      await expectNotAvailable(page, lang, 'Customer credit')
      await expectNotAvailable(page, lang, 'Tendered and change')
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
  test('without an invoice id, offers the invoices to choose from instead of an empty form', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/invoice-payment')
    try {
      await expect(page.getByRole('heading', { level: 1, name: say(lang, 'Record payment') })).toBeVisible()
      await expect(page.locator('main form')).toHaveCount(0)
      const empty = page.getByTestId('state-empty')
      await expect(empty).toBeVisible()
      await expect(empty.getByRole('link', { name: say(lang, 'Invoices') })).toHaveAttribute('href', '/invoices')
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
  test('sits under the shell’s one app bar, titled for the page, with one h1', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 390, height: 844 }, '/invoice-payment?id=INV-2026-0142')
    try {
      // The shell's one navy app bar names the page (the board's mobile
      // canvas puts the title there); the screen draws no navy header of its
      // own, and the page keeps one h1.
      await expectShellAppBar(page, say(lang, 'Record payment'))
      expect(await sideways(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
