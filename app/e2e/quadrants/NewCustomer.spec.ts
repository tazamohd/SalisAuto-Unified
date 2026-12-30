import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'

/** NewCustomer, in all four theme × direction quadrants.
 *
 *  The boards are `NewCustomer{,.Mobile}.dc.html`; the screen takes the canvas
 *  name and is routed at `/customers/new`, carved out of the customer and
 *  vehicle modals of `Customers` (PLAN.md §2, class B′).
 *
 *  SCOPE. Both compositions on the demo build, as the front desk (which may
 *  create customers and vehicles). The demo build refuses writes, so saving,
 *  and with it «Check in now», is proved in `e2e/live/new-customer.spec.ts`;
 *  the lookups, which are reads, are exercised here.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }

/** A fixture customer's mobile (`+966 55 210 4471`), typed the way a
 *  receptionist would, without the country code. */
const FIXTURE_MOBILE = '0552104471'

async function open(
  browser: Browser,
  info: Parameters<typeof quadrant>[0],
  viewport: { width: number; height: number } = DESKTOP,
) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport, colorScheme: theme })
  await seedRole(context, 'frontdesk')
  await seedTheme(context, theme)
  // After seedRole, which pins English.
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, '/customers/new')
  return { context, page, theme, lang }
}

test.describe('NewCustomer — desktop', () => {
  test('renders the board’s trail, heading and two numbered sections', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // The trail's current page is a span, not a link, so the sidebar's own
      // `aria-current` link is not what this finds.
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      const main = page.locator('main')
      // 1. Customer, 2. Vehicle.
      await expect(main.locator('h2')).toHaveCount(2)
      // The account type: two choices, the first chosen.
      const types = main.getByRole('radiogroup')
      await expect(types).toHaveCount(1)
      await expect(types.getByRole('radio')).toHaveCount(2)
      await expect(types.getByRole('radio').first()).toHaveAttribute('aria-checked', 'true')
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('finds the customer who already has the mobile', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const main = page.locator('main')
      await main.locator('input[inputmode="numeric"]').first().fill(FIXTURE_MOBILE)
      const duplicate = main.getByRole('alert')
      await expect(duplicate).toBeVisible()
      // The match links to that customer's profile.
      await expect(duplicate.locator('a[href^="/customer-detail"]')).toHaveCount(1)
      // Same person, or somebody who needs a number of their own.
      const answers = duplicate.getByRole('radio')
      await expect(answers).toHaveCount(2)
      await answers.last().click()
      await expect(answers.last()).toHaveAttribute('aria-checked', 'true')
      await expect(main.locator('input[inputmode="numeric"]').first()).toBeFocused()
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('asks a company for its VAT number', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const main = page.locator('main')
      const vat = main.locator('input[aria-describedby="new-customer-vat-format"]')
      await expect(vat).toHaveCount(0)
      await main.getByRole('radio').last().click()
      await vat.fill('12')
      await expect(vat).toHaveAttribute('aria-invalid', 'true')
      await vat.fill('300000000000003')
      await expect(vat).not.toHaveAttribute('aria-invalid', 'true')
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('decodes a VIN offline and shows what it read', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const main = page.locator('main')
      const vin = main.locator('#new-customer-vin')
      await vin.fill('KMHJ381ABMU215508')
      await vin.locator('xpath=following-sibling::button').click()
      // The decode panel: maker, country, model year.
      const panel = main.locator('div[role="status"]')
      await expect(panel).toBeVisible()
      await expect(panel.locator(':scope > span')).toHaveCount(3)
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

test.describe('NewCustomer — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'New customer'))

      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(sideways).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('keeps the save in view, below the scroller', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      // The only orange primary on the page is the save, held in the action
      // bar; until the form is complete it is disabled.
      const save = page.locator('main button:not([role])').last()
      await expect(save).toBeInViewport()
      await expect(save).toBeDisabled()
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('fits the phone with nothing spilling sideways', async ({ browser }, info) => {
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
