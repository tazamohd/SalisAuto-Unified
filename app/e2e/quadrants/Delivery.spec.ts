import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'

/** Delivery, in all four theme × direction quadrants.
 *
 *  **The file is named for the canvas, the route is named for the app.** The
 *  boards are `Delivery{,.Mobile}.dc.html`; the screen is registered as
 *  `WorkshopDelivery` at `/workshop-delivery`, and the gate's `REGISTRY_ALIAS`
 *  ties the two together.
 *
 *  SCOPE — both compositions, the desktop board at 1280 and the phone board at
 *  390. This is the money screen of the loop (G-06), so most of this asserts
 *  what must NOT appear: in a fixture build no invoice carries this card's
 *  `jobCardId`, so the invoice card shows its empty state and none of the
 *  board's priced fixtures — 1,546.75 due, 590.00 parts, 755.00 labour,
 *  201.75 VAT — and no payment-method row, since there is nothing to pay.
 *
 *  Deliberately absent, and asserted so: Apple Pay (not a `paymentMethod`),
 *  any online "pay now" (G-16 has no provider), the board's 58,210 km /
 *  Feb 2027 next-service fixture (the card reads `GET /service-reminders`,
 *  which the fixture build does not have), and the board's four checklist rows
 *  that the sign-off row has no column for. See WAVE-0.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated, so a
 *  name matcher passes in `light-en` and matches nothing in either `-ar`
 *  quadrant.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }

async function open(
  browser: Browser,
  info: Parameters<typeof quadrant>[0],
  viewport: { width: number; height: number } = DESKTOP,
) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport, colorScheme: theme })
  await seedRole(context, 'owner')
  await seedTheme(context, theme)
  // After seedRole, which pins English — a quadrant that wants Arabic has to
  // override it, in that order.
  await seedLanguage(context, lang)
  const page = await context.newPage()
  // No id: the stage screen resolves the first card, which keeps this spec off
  // a particular fixture's code.
  await gotoReady(page, '/workshop-delivery')
  return { context, page, theme, lang }
}

test.describe('Delivery — desktop', () => {
  test('renders the board’s breadcrumb, title and rail', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // Three crumbs: Job cards, the card's own code, then the page itself.
      // Found by `aria-current` on a span — the sidebar's active link carries
      // `aria-current="page"` too, and the trailing crumb is not a link.
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(2)

      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('[aria-current="step"]')).toHaveCount(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('the handover checklist holds the six stored checks and counts them', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const main = page.locator('main')
      const boxes = main.locator('input[type="checkbox"]')
      // Six, the sign-off row's own keys — never the board's six, four of
      // which nothing stores.
      await expect(boxes).toHaveCount(6)
      await expect(main).toContainText('0 / 6')
      // The input is visually hidden behind its drawn tick box (Checklist.tsx),
      // which takes the pointer; a person clicks the row's label, so does this.
      await boxes.first().locator('xpath=ancestor::label[1]').click()
      await expect(boxes.first()).toBeChecked()
      await expect(main).toContainText('1 / 6')
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('invents no money and offers no payment it cannot record', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const main = page.locator('main')
      const body = await main.innerText()

      // The board's priced invoice and its next-service fixture: none of it
      // may appear, because none of it is a record in a fixture build.
      expect(body).not.toMatch(/1,546|590\.00|755\.00|201\.75|58,210|1448|2027/)

      // No invoice is linked, so there is nothing to pay and no method row —
      // and Apple Pay would never be one of them. Counted, not named.
      await expect(main.locator('[role="radio"]')).toHaveCount(0)

      // The three money controls need an invoice, or the API: none here.
      await expect(main.locator('[role="radiogroup"]')).toHaveCount(0)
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

test.describe('Delivery — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, the stage strip, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Vehicle Delivery'))

      // The board's six-segment stage bar (`StageProgressBar`): one
      // progressbar named for the job stage that says "n of 6" in words, its
      // six segments aria-hidden so they carry no meaning of their own.
      const bar = page.getByRole('progressbar', { name: say(lang, 'Job stage') })
      await expect(bar).toHaveCount(1)
      await expect(bar).toHaveAttribute('aria-valuemax', '6')
      await expect(bar.locator('> span[aria-hidden="true"]')).toHaveCount(6)

      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(sideways).toBeLessThanOrEqual(1)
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
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(theme === 'dark')
      await expect
        .poll(() => page.evaluate(() => document.documentElement.dir))
        .toBe(lang === 'ar' ? 'rtl' : 'ltr')
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
