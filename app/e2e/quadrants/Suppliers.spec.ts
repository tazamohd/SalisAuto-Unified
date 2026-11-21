import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'

/** Suppliers, in all four theme × direction quadrants.
 *
 *  The boards are `Suppliers{,.Dark,.Mobile,.Mobile.Dark}.dc.html`; the
 *  screen is registered as `Suppliers` at `/suppliers`, so no alias is
 *  needed.
 *
 *  SCOPE. Both compositions, on the demo build. The demo build has no API
 *  and its supplier fixture is empty, so this sweep sees the directory's
 *  empty state and the one figure the directory can fill (active suppliers):
 *  payables, overdue bills and lead time are live-only reads and are left
 *  out here rather than drawn as zero, and «New supplier» needs a server to
 *  write to. The scorecard and the selected supplier's panel are covered by
 *  the component tests, against injected rows. On-time %, the price index,
 *  returns, the Preferred / Watch tiers and the suggestion strip are not
 *  drawn; see WAVE-0.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }
const ROUTE = '/suppliers'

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

test.describe('Suppliers — desktop', () => {
  test('renders the board’s breadcrumb, title, figures and search', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // Inventory, then Suppliers — a span, not a link.
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)
      await expect(crumbs.locator('a[href="/inventory"]')).toHaveCount(1)

      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      const main = page.locator('main')
      // The figures: only the directory's own count on a build with no API.
      const figures = main.locator('section[aria-label]').first()
      await expect(figures.locator(':scope > [role="group"]')).toHaveCount(1)
      await expect(main.getByRole('searchbox')).toHaveCount(1)
      // The owner may open the supplier bills.
      await expect(main.locator('a[href="/accounts-payable"]')).toHaveCount(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('an empty directory shows its empty state, not an empty scorecard', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const main = page.locator('main')
      await expect(main.locator('button[aria-pressed]')).toHaveCount(0)
      await expect(main.locator('#supplier-scorecard')).toHaveCount(0)
      await expect(main.locator('#supplier-detail-title')).toHaveCount(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('draws none of the board’s fixture copy', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const body = await page.locator('main').innerText()
      expect(body).not.toMatch(/24,615\.75|6,880\.00|48,320\.00|Al-Faisal|الفيصل|United Auto Parts/)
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

test.describe('Suppliers — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Suppliers'))

      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(sideways).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('draws the figures and the search in the scroller', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      const main = page.locator('main')
      await expect(main.locator('section[aria-label] > [role="group"]')).toHaveCount(1)
      await expect(main.getByRole('searchbox')).toHaveCount(1)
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
