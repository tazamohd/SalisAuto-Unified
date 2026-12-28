import { test, expect, type Browser, type Page } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { openAt, sideways } from '../quadrant-open'
import { expectNoEndpointText, expectNotAvailable } from '../not-available'
import { expectShellAppBar, say } from '../shell-app-bar'

/** Quotes, in all four theme × direction quadrants.
 *
 *  The boards are `Quotes{,.Dark,.Mobile,.Mobile.Dark}.dc.html`; the screen is
 *  registered as `Quotes` at `/quotes`, so no alias is needed.
 *
 *  SCOPE. Both compositions on the demo build, plus 768 wide. The list is
 *  `GET /estimates` with no job card, so whatever the demo build holds is
 *  shown as it is and nothing is invented for the sweep. The right-hand
 *  column is drawn: on the demo build the loss reasons need the live server,
 *  and the WhatsApp follow-up and suggestion have no source, so all three are
 *  not-available regions (dashed groups). "Time to decide" is a not-available
 *  KPI slot. The board's fixture customers and figures must not appear.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const ROUTE = '/quotes'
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

test.describe('Quotes — desktop', () => {
  test('renders the title, the breadcrumb and the filter, mirrored for the language', async ({ browser }, info) => {
    const { context, page, theme, lang } = await open(browser, info, DESKTOP)
    try {
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      const crumbs = page.locator('main nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(page.locator('main [role="radiogroup"]').first()).toBeVisible()
      await expect
        .poll(() => page.evaluate(() => document.documentElement.dir))
        .toBe(lang === 'ar' ? 'rtl' : 'ltr')
      await expect
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(theme === 'dark')
      expect(await page.locator('main').innerText()).not.toMatch(/Q-26-|38,410|Accord|أكورد/)
      // The right-hand column, in the board's order: the suggestion, then the
      // loss reasons. The WhatsApp follow-up sits on each open row instead.
      await expect(page.locator('main aside [role="group"]')).toHaveCount(2)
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

test.describe('Quotes — tablet', () => {
  test('fits 768 with nothing spilling sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, TABLET)
    try {
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      expect(await overflow(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('Quotes — phone', () => {
  test('fits the phone with nothing spilling sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
      await expect(page.locator('main [role="radiogroup"]').first()).toBeVisible()
      expect(await overflow(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

// ── Board regions and phone chrome (acceptance review) ──
test.describe('Quotes — board regions', () => {
  test('draws the summary and the quotes register, and names what it cannot back', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/quotes')
    try {
      const summary = page.getByRole('region', { name: say(lang, 'Quote summary') })
      await expect(summary).toBeVisible()
      await expect(page.getByRole('table', { name: say(lang, 'Quotes') })).toBeVisible()
      await expect(page.getByRole('table', { name: say(lang, 'Quotes') }).getByRole('row').filter({ hasText: 'EST-0231' })).toHaveCount(1)
      await expectNotAvailable(page, lang, 'Why quotes are lost')
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
  test('sits under the shell’s one app bar, titled for the page, with one h1', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 390, height: 844 }, '/quotes')
    try {
      // The shell's one navy app bar names the page (the board's mobile
      // canvas puts the title there); the screen draws no navy header of its
      // own, and the page keeps one h1.
      await expectShellAppBar(page, say(lang, 'Quotations before check-in'))
      expect(await sideways(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
