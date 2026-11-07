import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'

/** ProfitLoss, in all four theme × direction quadrants.
 *
 *  The boards are `ProfitLoss{,.Mobile}.dc.html`; the screen is registered as
 *  `Profit-Analysis` at `/profit-analysis` (the owner's mapping, 2026-11-04),
 *  and `REGISTRY_ALIAS` ties the two together.
 *
 *  SCOPE. Both compositions, as the owner, on the demo build — which has no
 *  BI API, so the screen names the endpoint and shows no money at all. The
 *  boards' gross margin, COGS and gross profit lines, labour/parts split,
 *  month-on-month change, month switcher and suggestion card are deliberately
 *  absent; see WAVE-0.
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
  await gotoReady(page, '/profit-analysis')
  return { context, page, theme, lang }
}

test.describe('ProfitLoss — desktop', () => {
  test('renders the board’s breadcrumb, title and link to Expenses', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      await expect(page.locator('main a[href="/expenses"]')).toHaveCount(1)
    } finally {
      await context.close()
    }
  })

  test('with no API, shows no money and no figure from the board', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const main = page.locator('main')
      // No statement, no key figures: the endpoint is named instead.
      await expect(main.locator('section[aria-label]')).toHaveCount(0)
      await expect(main.getByText('GET /bi/reports/profit')).toHaveCount(1)
      const body = await main.innerText()
      expect(body).not.toMatch(/SAR|ر\.س/)
      expect(body).not.toMatch(/18,000|COGS/)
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

test.describe('ProfitLoss — mobile', () => {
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
