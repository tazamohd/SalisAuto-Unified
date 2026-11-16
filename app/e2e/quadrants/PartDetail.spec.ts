import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'

/** PartDetail, in all four theme x direction quadrants.
 *
 *  The boards are `PartDetail{,.Dark,.Mobile,.Mobile.Dark}.dc.html`; the screen
 *  is `Part-Detail` at `/parts/OF-TY-118`.
 *
 *  SCOPE. The demo build. `OF-TY-118` is the oil filter in the demo parts fixtures, so the part card and ledger render from real fixture data; stock and costs are the repository's, never invented here.
 *
 *  NOTHING IS LOCATED BY A LABEL: every string on screen is translated. */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }
const ROUTE = '/parts/OF-TY-118'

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
  test.describe(`PartDetail - ${label}`, () => {
    test('shows a page heading', async ({ browser }, info) => {
      const { context, page } = await open(browser, info, viewport)
      try {
        expect(await page.getByRole('heading', { level: 1 }).count()).toBeGreaterThanOrEqual(1)
      } finally {
        await context.close()
      }
    })

    test('draws none of the board fixture copy, only the part it was opened on', async ({ browser }, info) => {
      const { context, page } = await open(browser, info, viewport)
      try {
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
        const body = await page.locator('main').innerText()
        // The board's own part, jobs and supplier prices: none is this build's data.
        expect(body).not.toMatch(/BP-RR-221|JC-26-04181|628100004221|GRN-26-00071/)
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
