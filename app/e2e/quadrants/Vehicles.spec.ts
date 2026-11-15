import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'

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
    } finally {
      await context.close()
    }
  })

  test('draws none of the board’s fixture copy', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const body = await page.locator('main').innerText()
      expect(body).not.toMatch(/3,104|2,692|102,450|DMM 3308/)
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
    } finally {
      await context.close()
    }
  })
})

test.describe('Vehicles — mobile', () => {
  test('owns its chrome: sub-header, one scroller, action bar', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      // In OWNS_MOBILE_CHROME: this screen's sub-header is the top of the
      // viewport, holding the back link and the navigation opener. Counted,
      // not named.
      const header = page.locator('header').first()
      await expect(header).toBeVisible()
      await expect(header.getByRole('button')).toHaveCount(1)
      await expect(header.getByRole('link')).toHaveCount(1)
      await expect(header.getByRole('heading', { level: 1 })).toHaveCount(1)

      // The search and the status chips sit in the scroller.
      await expect(page.getByRole('searchbox')).toHaveCount(1)
      await expect(page.getByRole('radio')).toHaveCount(4)

      const mainScrollsY = await page.evaluate(() => {
        const main = document.querySelector('main')
        if (!main) return 'no main'
        const overflowY = getComputedStyle(main).overflowY
        return /(auto|scroll)/.test(overflowY) && main.scrollHeight > main.clientHeight + 1
      })
      expect(mainScrollsY).toBe(false)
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
    } finally {
      await context.close()
    }
  })
})
