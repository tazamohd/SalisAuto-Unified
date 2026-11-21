import { test, expect, type Browser, type Page } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'

/** Inbox, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`Inbox{,.Dark,.Mobile,.Mobile.Dark}.dc.html`); the
 *  screen is `Inbox` at `/inbox`.
 *
 *  Asserts what holds in every state the demo build can reach: the board's
 *  trail, title, channel filter and conversation column; that none of the four
 *  regions the boards draw over data this product does not have is rendered;
 *  that the direction follows the language; and that nothing overflows
 *  sideways at 1280 or 390.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }

/** The regions left out, in both languages: the per-row unread badge has no
 *  per-staff read state behind it, a customer has no tier to mark «مميز», no
 *  payment-link or photo-send path exists, and the three quick replies are
 *  board literals with no template store to read them from. Reasoned in
 *  `screens/call-center/Inbox.tsx`. */
const NOT_DRAWN = /رابط الدفع|Pay link|صور الفحص|\bPhotos\b|مميز|\bVIP\b|Premium/

async function open(browser: Browser, info: Parameters<typeof quadrant>[0], viewport: { width: number; height: number }) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport, colorScheme: theme })
  await seedRole(context, 'owner')
  await seedTheme(context, theme)
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, '/inbox')
  return { context, page, lang }
}

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

for (const [label, viewport] of [['desktop', DESKTOP], ['phone', PHONE]] as const) {
  test.describe(`Inbox — ${label}`, () => {
    test('renders its heading, follows the language direction and does not overflow', async ({ browser }, info) => {
      const { context, page, lang } = await open(browser, info, viewport)
      try {
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
        expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
        expect(await overflow(page)).toBeLessThanOrEqual(0)
      } finally {
        await context.close()
      }
    })

    test('draws the board’s trail, channel filter and conversation column', async ({ browser }, info) => {
      const { context, page } = await open(browser, info, viewport)
      try {
        // The board's trail: «لوحة التحكم / المحادثات».
        const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
        await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
        await expect(crumbs.getByRole('link')).toHaveCount(1)
        // One channel per chip the role may read, as a radio group.
        await expect(page.locator('main [role="radio"]').first()).toBeVisible()
        // The conversations card, headed as the board heads it.
        await expect(page.locator('main').getByRole('heading', { level: 2 }).first()).toBeVisible()
      } finally {
        await context.close()
      }
    })

    test('draws no region the data cannot serve', async ({ browser }, info) => {
      const { context, page } = await open(browser, info, viewport)
      try {
        const body = await page.locator('main').innerText()
        expect(body).not.toMatch(NOT_DRAWN)
      } finally {
        await context.close()
      }
    })
  })
}
