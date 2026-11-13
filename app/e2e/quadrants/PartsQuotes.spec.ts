import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'

/** PartsQuotes, in all four theme × direction quadrants.
 *
 *  The boards are `PartsQuotes{,.Dark,.Mobile,.Mobile.Dark}.dc.html`; the
 *  screen is registered as `PartsNetwork.Quotations` at
 *  `/parts-network/quotations` (the alias is in both maps).
 *
 *  SCOPE. Both compositions, on the demo build. The parts-network collections
 *  ship empty on the fixtures — quotations come only from members answering a
 *  request, which needs the server — so this sweep proves the chrome, the
 *  empty state and the layout in every quadrant, and that none of the board's
 *  fixture suppliers or prices are drawn. The populated comparison (sort rail,
 *  quote cards, Selected, Reject) is proved in
 *  `tests/component/parts-network.test.tsx` against seeded rows.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }
const ROUTE = '/parts-network/quotations'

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

test.describe('PartsQuotes — desktop', () => {
  test('renders the board’s breadcrumb and title over an honest empty state', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // Parts Network, then Quotations — a span, not a link, so the sidebar's
      // own `aria-current` link is not what this finds.
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)
      await expect(crumbs.locator('a[href="/parts-network"]')).toHaveCount(1)

      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      const main = page.locator('main')
      // No quotations on the fixtures: no picker, no sort rail, no cards.
      await expect(main.getByRole('radiogroup')).toHaveCount(0)
      await expect(main.getByRole('tablist')).toHaveCount(0)
      await expect(main.locator('select')).toHaveCount(0)
    } finally {
      await context.close()
    }
  })

  test('draws none of the board’s fixture copy', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const body = await page.locator('main').innerText()
      expect(body).not.toMatch(/PR-26-00318|RFQ-26-00412|740\.00|851\.00|Al-Faisal|الفيصل|Brembo|Bosch/)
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

test.describe('PartsQuotes — mobile', () => {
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
      await expect(header.locator('a[href="/parts-network"]')).toHaveCount(1)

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
