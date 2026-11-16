import { test, expect, type Browser, type Page } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'

/** TechMyJobs, in all four theme x direction quadrants.
 *
 *  Named for the canvas (`TechMyJobs{,.Dark,.Mobile,.Mobile.Dark}.dc.html`); the
 *  screen is served at `/technician-portal-my-jobs`. The demo fixtures carry no job stage, so the current-job panel is pinned in `tests/component/technician-my-jobs-board.test.tsx`.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }

async function open(browser: Browser, info: Parameters<typeof quadrant>[0], viewport: { width: number; height: number }) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport, colorScheme: theme })
  await seedRole(context, 'technician')
  await seedTheme(context, theme)
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, '/technician-portal-my-jobs')
  return { context, page, lang }
}

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('TechMyJobs — desktop', () => {
  test('renders the page heading in the right direction without horizontal overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, DESKTOP)
    try {
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      expect(await overflow(page)).toBeLessThanOrEqual(0)
    } finally {
      await context.close()
    }
  })
})

test.describe('TechMyJobs — phone', () => {
  test('fits the phone width in one column', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      expect(await overflow(page)).toBeLessThanOrEqual(0)
    } finally {
      await context.close()
    }
  })
})
