import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'

/** ReportExport, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`ReportExport{,.Dark,.Mobile,.Mobile.Dark}.dc.html`);
 *  the screen is registered as `Report-Export` at `/report-export`, tied
 *  together by `REGISTRY_ALIAS`.
 *
 *  The board's three sections are asserted by structure: the report picker is
 *  a radiogroup of four lists, and the format/schedule and recipients sections
 *  are the "not available yet" regions (`[data-not-available]`) — the server has no
 *  scheduler, recipient list or Excel/PDF writer, so no control stands there.
 *  No schedule or recipient is invented for the sweep.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const ROUTE = '/report-export'

const PHONE = { width: 390, height: 844 }
const TABLET = { width: 768, height: 1024 }
const DESKTOP = { width: 1280, height: 720 }

async function open(
  browser: Browser,
  info: Parameters<typeof quadrant>[0],
  viewport: { width: number; height: number },
) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport, colorScheme: theme })
  await seedRole(context, 'owner')
  await seedTheme(context, theme)
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, ROUTE)
  return { context, page, lang }
}

const overflow = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('ReportExport — desktop', () => {
  test('renders the breadcrumb, the title, the report picker and the unavailable regions', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, DESKTOP)
    try {
      const crumbs = page.locator('main nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.locator('a[href="/reports"]')).toBeVisible()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      const picker = page.locator('main [role="radiogroup"]').first()
      await expect(picker).toBeVisible()
      await expect(picker.getByRole('radio')).toHaveCount(4)
      await expect(picker.locator('[role="radio"][aria-checked="true"]')).toHaveCount(1)
      // Excel/PDF, scheduled delivery and recipients: three not-available regions, no controls.
      await expect(page.locator('main [data-not-available]')).toHaveCount(3)
      await expect(page.locator('main input[type="email"]')).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('ReportExport — tablet', () => {
  test('keeps every section inside the viewport', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, TABLET)
    try {
      await expect(page.locator('[role="radiogroup"]').first()).toBeVisible()
      await expect(page.locator('[data-not-available]').first()).toBeVisible()
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('ReportExport — phone', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, the list picker, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Export reports'))

      await expect(page.locator('[role="radiogroup"]').first()).toBeVisible()
      await expect(page.locator('[data-not-available]')).toHaveCount(3)

      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
