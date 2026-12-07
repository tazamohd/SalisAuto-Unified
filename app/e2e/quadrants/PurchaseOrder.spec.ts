import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'

/** PurchaseOrder, in all four theme × direction quadrants.
 *
 *  The boards are `PurchaseOrder{,.Dark,.Mobile,.Mobile.Dark}.dc.html`; the
 *  screen is registered as `PurchaseOrder` at `/purchase-order`, so no alias
 *  is needed.
 *
 *  SCOPE. Both compositions, on the demo build, against the fixture parts.
 *  The demo build has no API, so the supplier picker is disabled, Raise Order
 *  and Save Draft are disabled with the reason beside them, and the approval
 *  and receiving panel says why it is empty. The stock alert and the order
 *  lines are real against the fixtures: a part ordered from the alert becomes
 *  a line whose quantity the stepper moves. The board's draft code, RFQ and
 *  job-card references, «Deliver to», Print and the suggestion text are not
 *  drawn; see WAVE-0.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }
const ROUTE = '/purchase-order'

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

test.describe('PurchaseOrder — desktop', () => {
  test('renders the board’s breadcrumb, title, stepper, supplier, lines and summary', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // Purchase orders (the register the form opens from), then this page —
      // a span, not a link, so the sidebar's own `aria-current` link is not
      // what this finds. Live-audit M10 moved the crumb off /inventory.
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)
      await expect(crumbs.locator('a[href="/purchase-orders"]')).toHaveCount(1)

      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      const main = page.locator('main')
      // No parts-flow stepper (live-audit M10): a blank new-order form has no
      // flow position, so nothing links back to the requests list.
      await expect(main.locator('a[href="/parts-network/requests"]')).toHaveCount(0)
      // One supplier picker, disabled with no API to list suppliers from.
      await expect(main.locator('select')).toHaveCount(1)
      await expect(main.locator('select')).toBeDisabled()
      // The summary column: Raise Order and Save Draft, both disabled here.
      const aside = main.locator('aside')
      await expect(aside.locator('button')).toHaveCount(2)
      await expect(aside.locator('button[disabled]')).toHaveCount(2)
      // The stock alert lists the fixture parts at or under reorder.
      await expect(main.locator('section[aria-labelledby="po-below-reorder"] li').first()).toBeVisible()
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('a part ordered from the stock alert becomes a line the stepper moves', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const main = page.locator('main')
      await expect(main.locator('table')).toHaveCount(0)
      await main.locator('section[aria-labelledby="po-below-reorder"] li button').first().click()
      const row = main.locator('table tbody tr')
      await expect(row).toHaveCount(1)
      const qty = row.locator('[aria-live="polite"]')
      const before = Number(await qty.innerText())
      // − then +: the second button of the stepper is the increase.
      await row.locator('td').nth(2).locator('button').nth(1).click()
      await expect(qty).toHaveText(String(before + 1))
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('draws none of the board’s fixture copy', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const body = await page.locator('main').innerText()
      expect(body).not.toMatch(/PO-26-00112|RFQ-26-00412|JC-26-04181|Al-Faisal|الفيصل|498 2210|Olaya/)
      await expectNoEndpointText(page)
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
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('PurchaseOrder — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Purchase order'))

      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(sideways).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('draws the stage bar, the supplier card and the stock alert', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      const main = page.locator('main')
      // No four-segment stage bar (live-audit M10): a blank new-order form
      // has no flow position to report.
      await expect(main.locator('[role="progressbar"]')).toHaveCount(0)
      await expect(main.locator('select')).toHaveCount(1)
      await expect(main.locator('section[aria-labelledby="po-below-reorder"] li').first()).toBeVisible()
      // An ordered part becomes a row with its stepper.
      await main.locator('section[aria-labelledby="po-below-reorder"] li button').first().click()
      await expect(main.locator('li [aria-live="polite"]')).toHaveCount(1)
      await expect(main.locator('li [aria-live="polite"]')).toBeVisible()
      await expectNoEndpointText(page)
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
      await expectNoEndpointText(page)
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
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
