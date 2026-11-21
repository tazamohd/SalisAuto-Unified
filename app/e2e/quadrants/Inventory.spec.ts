import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectInBottomActionBar, expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'

/** Inventory, in all four theme × direction quadrants.
 *
 *  The boards are `Inventory{,.Dark,.Mobile,.Mobile.Dark}.dc.html`; the screen
 *  is registered as `Inventory` at `/inventory`, so no alias is needed.
 *
 *  SCOPE. Both compositions, on the demo build, against the fixture parts.
 *  The demo build has no API, so «On order» (the chip, the filter and its
 *  count, from the availability report) is absent here by design and the
 *  level filter holds the three chips the fixtures can fill. The fixtures
 *  carry no cost, so the stock value is at sell price. The category column
 *  and filter, OEM / vehicle search, the last-count date, the branch name and
 *  the suggestion strip are not drawn; see WAVE-0.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }
const ROUTE = '/inventory'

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

test.describe('Inventory — desktop', () => {
  test('renders the board’s breadcrumb, title, figures, filter and table', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // Dashboard, then Inventory — a span, not a link, so the sidebar's own
      // `aria-current` link is not what this finds.
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)

      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      const main = page.locator('main')
      // The one orange action: reorder low stock, on Parts Auto-Reorder.
      await expect(main.locator('a[href="/parts-auto-reorder"]')).toHaveCount(1)
      // Receive goods, on the purchase orders goods are received against.
      await expect(main.locator('a[href="/purchase-orders"]')).toHaveCount(1)
      // Four figures: value and open orders as tiles, the low and out counts
      // as the two buttons that set the filter.
      const figures = main.locator('section[aria-label]').first()
      await expect(figures.locator(':scope > [role="group"]')).toHaveCount(2)
      await expect(figures.locator(':scope > button[aria-pressed]')).toHaveCount(2)
      // All, Low, Out of stock — exactly one selected.
      await expect(main.getByRole('radiogroup')).toHaveCount(1)
      await expect(main.getByRole('radio')).toHaveCount(3)
      await expect(main.getByRole('radio', { checked: true })).toHaveCount(1)
      await expect(main.getByRole('searchbox')).toHaveCount(1)
      // Each row carries the available-against-reorder bar.
      await expect(main.locator('table [role="img"]').first()).toBeVisible()
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('a low-stock figure filters the list', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const main = page.locator('main')
      const low = main.locator('section[aria-label]').first().locator(':scope > button[aria-pressed]').first()
      await low.click()
      await expect(low).toHaveAttribute('aria-pressed', 'true')
      await expect(main.getByRole('radio', { checked: true })).toHaveCount(1)
      await expect(main.getByRole('radio').nth(1)).toHaveAttribute('aria-checked', 'true')
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('draws none of the board’s fixture copy', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const body = await page.locator('main').innerText()
      expect(body).not.toMatch(/1,248|184,320|18,640|BP-RR-221|EO-5W30-4L/)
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

test.describe('Inventory — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, the search, the level filter and receive goods, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Inventory'))

      // The search and the level filter sit in the content; the figures are
      // the desktop's only. Receive goods is the action bar's primary.
      await expect(page.locator('main').getByRole('searchbox')).toHaveCount(1)
      await expect(page.getByRole('radio')).toHaveCount(3)
      await expectInBottomActionBar(page, page.locator('main a[href="/purchase-orders"]'))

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
