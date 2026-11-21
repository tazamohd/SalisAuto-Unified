import { test, expect, type Browser, type Page } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { openAt, sideways } from '../quadrant-open'
import { expectNoEndpointText, expectNotAvailable } from '../not-available'
import { expectShellAppBar, say } from '../shell-app-bar'

/** QuoteNew, in all four theme × direction quadrants.
 *
 *  The boards are `QuoteNew{,.Dark,.Mobile,.Mobile.Dark}.dc.html`; the screen
 *  is registered as `Quote-New` at `/quotes/new` (`REGISTRY_ALIAS` and
 *  `CANVAS_NAME` tie the two names together).
 *
 *  SCOPE. Both compositions on the demo build, plus 768 wide. The form opens
 *  empty: nothing is prefilled and no price list is invented. The mobile
 *  field (+966) reads left to right in both directions. Saving needs the
 *  live server, which the screen says outright on its total card, so no
 *  quote is written by this sweep. Send via WhatsApp, PDF/booking, the parts
 *  tier and the suggestion are not-available regions.
 *
 *  NOTHING IS LOCATED BY A LABEL — fields are found by their ids.
 */

const ROUTE = '/quotes/new'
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
  // After seedRole, which pins English.
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, ROUTE)
  return { context, page, theme, lang }
}

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('QuoteNew — desktop', () => {
  test('renders an empty form under the title and breadcrumb, mirrored for the language', async ({ browser }, info) => {
    const { context, page, theme, lang } = await open(browser, info, DESKTOP)
    try {
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      const crumbs = page.locator('main nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)
      await expect(page.locator('#quote-customer')).toHaveValue('')
      await expect(page.locator('#quote-vehicle')).toHaveValue('')
      await expect(page.locator('#quote-mobile')).toHaveAttribute('dir', 'ltr')
      await expect(page.locator('main')).not.toContainText('VITE_API_URL')
      await expect
        .poll(() => page.evaluate(() => document.documentElement.dir))
        .toBe(lang === 'ar' ? 'rtl' : 'ltr')
      await expect
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(theme === 'dark')
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('fits 1280 with nothing spilling sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, DESKTOP)
    try {
      expect(await overflow(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('QuoteNew — tablet', () => {
  test('fits 768 with nothing spilling sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, TABLET)
    try {
      await expect(page.locator('#quote-customer')).toBeVisible()
      expect(await overflow(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('QuoteNew — phone', () => {
  test('fits the phone with nothing spilling sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      await expect(page.locator('#quote-customer')).toBeVisible()
      expect(await overflow(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

// ── Board regions and phone chrome (acceptance review) ──
test.describe('QuoteNew — board regions', () => {
  test('opens with no error summary, and keeps the customer, items and total with the board’s extras not available', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/quotes/new')
    try {
      // Nothing has been submitted, so nothing is wrong yet: no
      // «things to fix» summary may be drawn (or take focus) on load.
      await expect(page.getByRole('alert')).toHaveCount(0)
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Customer') }).first()).toBeVisible()
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Items') }).first()).toBeVisible()
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Total') }).first()).toBeVisible()
      await expectNotAvailable(page, lang, 'Parts tier')
      await expectNotAvailable(page, lang, 'Send via WhatsApp')
      await expectNotAvailable(page, lang, 'PDF and booking')
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
  test('sits under the shell’s one app bar, titled for the page, with one h1', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 390, height: 844 }, '/quotes/new')
    try {
      // The shell's one navy app bar names the page (the board's mobile
      // canvas puts the title there); the screen draws no navy header of its
      // own, and the page keeps one h1.
      await expectShellAppBar(page, say(lang, 'Quick quote'))
      expect(await sideways(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
