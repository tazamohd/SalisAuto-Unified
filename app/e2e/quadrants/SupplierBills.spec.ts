import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'

/** SupplierBills, in all four theme x direction quadrants.
 *
 *  The boards are `SupplierBills{,.Dark,.Mobile,.Mobile.Dark}.dc.html`; the screen
 *  is `Accounts-Payable` at `/accounts-payable`.
 *
 *  SCOPE. The demo build. Accounts payable reads the supplier-bills collection; the board's fixture suppliers and amounts are never drawn.
 *
 *  NOTHING IS LOCATED BY A LABEL: every string on screen is translated. */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }
const ROUTE = '/accounts-payable'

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

const spill = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

for (const [label, viewport] of [
  ['desktop', DESKTOP],
  ['mobile', PHONE],
] as const) {
  test.describe(`SupplierBills - ${label}`, () => {
    test('shows a page heading', async ({ browser }, info) => {
      const { context, page } = await open(browser, info, viewport)
      try {
        expect(await page.getByRole('heading', { level: 1 }).count()).toBeGreaterThanOrEqual(1)
        const body = await page.locator('main').innerText()
        expect(body).not.toMatch(/BILL-F-88213|2,345\.75|24,615\.75/)
      } finally {
        await context.close()
      }
    })

    test('mirrors and themes itself from the seeded session', async ({ browser }, info) => {
      const { context, page, theme, lang } = await open(browser, info, viewport)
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

    test('fits the viewport with nothing spilling sideways', async ({ browser }, info) => {
      const { context, page } = await open(browser, info, viewport)
      try {
        expect(await spill(page)).toBeLessThanOrEqual(1)
      } finally {
        await context.close()
      }
    })
  })
}

test.describe('Phone chrome', () => {
  test('owns its header: back link, one h1, nav opener, and one scroller', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      // The route is in OWNS_MOBILE_CHROME, so the sub-header is the top of the
      // viewport. Counted, not named.
      const header = page.locator('header').first()
      await expect(header).toBeVisible()
      await expect(header.getByRole('link')).toHaveCount(1)
      await expect(header.getByRole('button')).toHaveCount(1)
      await expect(header.getByRole('heading', { level: 1 })).toHaveCount(1)

      const mainScrollsY = await page.evaluate(() => {
        const main = document.querySelector('main')
        if (!main) return 'no main'
        return /(auto|scroll)/.test(getComputedStyle(main).overflowY) && main.scrollHeight > main.clientHeight + 1
      })
      expect(mainScrollsY).toBe(false)
    } finally {
      await context.close()
    }
  })
})
