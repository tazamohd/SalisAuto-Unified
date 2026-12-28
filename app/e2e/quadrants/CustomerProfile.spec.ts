import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectInBottomActionBar, expectShellAppBarForRecord } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'

/** CustomerProfile, in all four theme × direction quadrants.
 *
 *  The boards are `CustomerProfile{,.Mobile}.dc.html`; the screen is registered
 *  as `CustomerDetail` at `/customer-detail`, and the gate's `REGISTRY_ALIAS`
 *  ties the two together. The file takes the canvas's name because that is the
 *  name the gate looks for.
 *
 *  SCOPE. Both compositions, on the demo build, opened on a fixture customer by
 *  name. The demo holds no tier, service reminder, declined work or rating, so
 *  none is drawn here; `customer-profile.test.tsx` covers them.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }
const ROUTE = '/customer-detail?name=Ahmed%20Al-Rashid'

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

test.describe('CustomerProfile — desktop', () => {
  test('renders the board’s breadcrumb, identity, figures and tabs', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // Customers, then the customer — a span, not a link, so the sidebar's
      // own `aria-current` link is not what this finds.
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)

      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      const main = page.locator('main')
      // The four figures.
      await expect(main.locator('section[aria-label] > div')).toHaveCount(4)
      // Activity, Invoices, Bookings, Accounting — the notes tab has no backing store.
      await expect(main.getByRole('tablist')).toHaveCount(1)
      await expect(main.getByRole('tab')).toHaveCount(4)
      await expect(main.getByRole('tab', { selected: true })).toHaveCount(1)
      // The one orange action opens the job card form, in this customer's name.
      await main.locator('button.bg-salis-orange').click()
      await expect(page.getByRole('dialog').locator('input').first()).toHaveValue('Ahmed Al-Rashid')
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('draws none of the board’s fixture copy', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const body = await page.locator('main').innerText()
      expect(body).not.toMatch(/14,820\.50|1,347\.32|1,546\.75|RUH 7782|JC-26-04181/)
      await expect(page.locator('main textarea')).toHaveCount(0)
      await expect(page.locator('main [role="switch"]')).toHaveCount(0)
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

test.describe('CustomerProfile — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, the call link and the new job card, no sideways overflow', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled with the record the page's
      // `h1` names, and its menu opener; no navy header of the screen's own.
      await expectShellAppBarForRecord(page)

      // The call link sits beside the page title now, and the new job card is
      // the action bar's primary.
      await expect(page.locator('main a[href^="tel:"][aria-label]')).toHaveCount(1)
      await expectInBottomActionBar(page, page.locator('main button.bg-salis-orange'))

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
