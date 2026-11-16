import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'

/** GoodsReceipt, in all four theme x direction quadrants.
 *
 *  The boards are `GoodsReceipt{,.Dark,.Mobile,.Mobile.Dark}.dc.html`; the screen
 *  is `Goods-Receipt` at `/goods-receipt/PO-SWEEP`.
 *
 *  SCOPE. The demo build. `PO-SWEEP` is the registry's sampleRoute id for this route. The demo repository carries no purchase orders and receiving needs the live server, so this proves the chrome, the honest not-found or needs-the-server state and the layout in every quadrant. The populated receipt is proved in `tests/parts-flow-screens.test.tsx`.
 *
 *  NOTHING IS LOCATED BY A LABEL: every string on screen is translated. */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }
const ROUTE = '/goods-receipt/PO-SWEEP'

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
  test.describe(`GoodsReceipt - ${label}`, () => {
    test('shows a page heading', async ({ browser }, info) => {
      const { context, page } = await open(browser, info, viewport)
      try {
        expect(await page.getByRole('heading', { level: 1 }).count()).toBeGreaterThanOrEqual(1)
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
