import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'

/** FleetAccount, in all four theme × direction quadrants.
 *
 *  The boards are `FleetAccount{,.Mobile}.dc.html`; the screen is registered as
 *  `FleetContract` at `/fleet-contract`. The file takes the canvas's name because that is the
 *  name the coverage gate looks for.
 *
 *  SCOPE. Both compositions, on the demo build — where no API is configured, so the
 *  spending figures and the balance say why they are empty instead of showing
 *  a number, and the vehicle list is whatever the fixtures join. The
 *  auto-approve limit, budget, VAT number, "Send statement", contract PDF and
 *  client-portal preview are deliberately absent; see the port report.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }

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
  await gotoReady(page, '/fleet-contract?name=Riyadh%20Logistics%20Co.')
  return { context, page, theme, lang }
}

test.describe('FleetAccount — desktop', () => {
  test('renders the board’s breadcrumb, title and sections', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // The fleet, then the page itself — a span, not a link, so the sidebar's
      // own `aria-current` link is not what this finds.
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)

      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      // The board's two links out of the account, and nothing else is a
      // primary: one orange per view.
      await expect(page.locator('main a[href^="/fleet-plan?"]')).toHaveCount(1)
      await expect(page.locator('main a[href^="/fleet-invoice?"]').first()).toBeVisible()
    } finally {
      await context.close()
    }
  })

  test('draws none of the board’s fixture figures', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const body = await page.locator('main').innerText()
      expect(body).not.toMatch(/13,305\.50|18,420\.00|310298764500003/)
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

test.describe('FleetAccount — mobile', () => {
  test('owns its chrome: sub-header and one scroller', async ({ browser }, info) => {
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
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(theme === 'dark')
      await expect
        .poll(() => page.evaluate(() => document.documentElement.dir))
        .toBe(lang === 'ar' ? 'rtl' : 'ltr')
    } finally {
      await context.close()
    }
  })
})
