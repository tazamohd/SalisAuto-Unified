import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectDialogClean, expectNoEndpointText } from '../not-available'

/** Vehicles, in all four theme × direction quadrants.
 *
 *  The boards are `Vehicles{,.Dark,.Mobile,.Mobile.Dark}.dc.html`; the screen
 *  is registered as `Vehicles` at `/vehicles`, so no alias is needed.
 *
 *  SCOPE. Both compositions, on the demo build, against the fixture register.
 *  The demo build has no API, so the «Service due» and papers-expiring figures
 *  and the «Next service» column are absent here by design — they are
 *  live-only reads (see the screen's header comment) — and the figures row
 *  holds the two the fixtures can fill. The fleet split, the fleet and
 *  waiting-for-parts tags and the «Due» / «Docs expiring» chips are not drawn;
 *  see WAVE-0.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }
const ROUTE = '/vehicles'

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
  await gotoReady(page, ROUTE)
  return { context, page, theme, lang }
}

test.describe('Vehicles — desktop', () => {
  test('opens its add, edit and delete dialogs with no developer wording', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info)
    try {
      const main = page.locator('main')
      await expectDialogClean(page, main.getByRole('button', { name: say(lang, 'Add Vehicle') }).first())
      await expectDialogClean(page, main.getByRole('button', { name: new RegExp(`^${say(lang, 'Edit')} `) }).first())
      await expectDialogClean(page, main.getByRole('button', { name: new RegExp(`^${say(lang, 'Delete')} `) }).first())
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('renders the board’s breadcrumb, title, figures, chips and table', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // Dashboard, then Vehicles — a span, not a link, so the sidebar's own
      // `aria-current` link is not what this finds.
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)

      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      const main = page.locator('main')
      // The board's Customers link beside the breadcrumb.
      await expect(main.locator('a[href="/customers"]')).toHaveCount(1)
      // Total and in-service: the two figures a fixture build can fill.
      await expect(main.locator('section[aria-label] > [role="group"]')).toHaveCount(2)
      // One chip per vehicle status plus All, exactly one selected.
      await expect(main.getByRole('radiogroup')).toHaveCount(1)
      await expect(main.getByRole('radio')).toHaveCount(4)
      await expect(main.getByRole('radio', { checked: true })).toHaveCount(1)
      await expect(main.getByRole('searchbox')).toHaveCount(1)
      // Rows link to the vehicle's own screen.
      await expect(main.locator('table a[href^="/vehicle-detail?id="]').first()).toBeVisible()
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('draws none of the board’s fixture copy', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const body = await page.locator('main').innerText()
      expect(body).not.toMatch(/3,104|2,692|102,450|DMM 3308/)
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

test.describe('Vehicles — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, the search and status chips, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Vehicles'))

      // The search and the status chips sit in the content.
      await expect(page.locator('main').getByRole('searchbox')).toHaveCount(1)
      await expect(page.getByRole('radio')).toHaveCount(4)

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
})
