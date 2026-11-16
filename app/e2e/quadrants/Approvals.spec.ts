import { test, expect, type Browser, type Page } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'

/** Approvals, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`Approvals{,.Dark,.Mobile,.Mobile.Dark}.dc.html`); the
 *  screen is `Approval-Inbox` (`ApprovalInbox`), paired by the gate's `REGISTRY_ALIAS`.
 *
 *  Asserts what holds in every state the demo build can reach: the page has
 *  its heading, the direction follows the language, and nothing overflows
 *  sideways at 1280 or 390.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }

async function open(browser: Browser, info: Parameters<typeof quadrant>[0], viewport: { width: number; height: number }) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport, colorScheme: theme })
  await seedRole(context, 'owner')
  await seedTheme(context, theme)
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, '/approval-inbox')
  return { context, page, lang }
}

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

for (const [label, viewport] of [['desktop', DESKTOP], ['phone', PHONE]] as const) {
  test.describe(`Approvals — ${label}`, () => {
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
  })
}
