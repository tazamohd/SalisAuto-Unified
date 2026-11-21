import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { openAt, sideways } from '../quadrant-open'
import { expectNoEndpointText, expectNotAvailable } from '../not-available'
import { expectShellAppBar, say } from '../shell-app-bar'

/** GoodsReceipt, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`GoodsReceipt{,.Dark,.Mobile,.Mobile.Dark}.dc.html`); the
 *  screen is registered as `Goods-Receipt` at `/goods-receipt` and tied together by `REGISTRY_ALIAS`.
 *  Opened with no `?po=` it lists the purchase orders that can be received; the demo build has no procurement API, so it shows
 *  the screen's empty state. No order is invented for the sweep.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const ROUTE = '/goods-receipt'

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

test.describe('GoodsReceipt — desktop', () => {
  test('renders its title and the purchase-order chooser', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, DESKTOP)
    try {
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('main')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('GoodsReceipt — tablet', () => {
  test('does not overflow sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, TABLET)
    try {
      await expect(page.locator('main')).toBeVisible()
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('GoodsReceipt — phone', () => {
  test('does not overflow sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      await expect(page.locator('main')).toBeVisible()
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

// ── Board regions and phone chrome (acceptance review) ──
test.describe('GoodsReceipt — board regions', () => {
  test('with a purchase order named, keeps the board’s two steps as not-available regions', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/goods-receipt?po=PO-2026-0090')
    try {
      // The fixture build holds no purchase orders — they exist only on the
      // workshop's server (procurementApi() is null without one) — so no real
      // record can be opened here. The board's two steps keep their headings
      // and say they are not available; no line, quantity or supplier of the
      // board's PO-26-00112 is drawn.
      await expect(page.getByRole('navigation', { name: 'مراحل طلب القطع · Parts stages' })).toBeVisible()
      await expectNotAvailable(page, lang, 'Confirm receipt')
      await expectNotAvailable(page, lang, 'Issue to job')
      await expect(page.locator('main')).not.toContainText('PO-26-00112')
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
  test('with no order named, offers the receivable purchase orders and says there are none', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/goods-receipt')
    try {
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Choose a purchase order to receive') }).first()).toBeVisible()
      await expect(page.locator('main').getByRole('searchbox')).toBeVisible()
      await expect(page.getByText(say(lang, 'No purchase orders to receive'), { exact: true })).toBeVisible()
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
  test('sits under the shell’s one app bar, titled for the page, with one h1', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 390, height: 844 }, '/goods-receipt?po=PO-2026-0090')
    try {
      // The shell's one navy app bar names the page (the board's mobile
      // canvas puts the title there); the screen draws no navy header of its
      // own, and the page keeps one h1.
      await expectShellAppBar(page, say(lang, 'Goods receipt'))
      expect(await sideways(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
