import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'

/** RecordPayment, in all four theme x direction quadrants.
 *
 *  The boards are `RecordPayment{,.Dark,.Mobile,.Mobile.Dark}.dc.html`; the screen is
 *  registered as `RecordPayment` at `/record-payment`.
 *
 *  SCOPE. Both compositions, on the demo build: with no invoice named the page shows its choose-an-invoice state; the lines, split and idempotency are covered by tests/finance-record-payment-page.test.tsx.
 *
 *  NOTHING IS LOCATED BY A LABEL: every string on screen is translated.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }
const ROUTE = '/record-payment'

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

const overflow = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('RecordPayment - desktop', () => {
  test('renders one page heading in the quadrant direction', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info)
    try {
      await expect(page.locator('main').getByRole('heading', { level: 1 }).first()).toBeVisible()
      await expect
        .poll(() => page.evaluate(() => document.documentElement.dir))
        .toBe(lang === 'ar' ? 'rtl' : 'ltr')
    } finally {
      await context.close()
    }
  })

  test('fits 1280 with nothing spilling sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      expect(await overflow(page)).toBeLessThanOrEqual(1)
    } finally {
      await context.close()
    }
  })
})

test.describe('RecordPayment - mobile', () => {
  test('owns its chrome and scrolls in one place', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      // In OWNS_MOBILE_CHROME: the screen's sub-header is the top of the
      // viewport (back link, title, menu opener). Counted, not named.
      const header = page.locator('header').first()
      await expect(header).toBeVisible()
      await expect(header.getByRole('link')).toHaveCount(1)
      await expect(header.getByRole('button')).toHaveCount(1)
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

  test('fits the phone, mirrored and themed from the seeded session', async ({ browser }, info) => {
    const { context, page, theme, lang } = await open(browser, info, PHONE)
    try {
      expect(await overflow(page)).toBeLessThanOrEqual(1)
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
