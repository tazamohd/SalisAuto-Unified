import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectDialogClean, expectNoEndpointText } from '../not-available'

/** Customers, in all four theme × direction quadrants.
 *
 *  The boards are `Customers{,.Mobile}.dc.html`; the screen is registered
 *  under the same name, at `/customers`, so neither name map needs a pair.
 *
 *  SCOPE. Both compositions, on the demo build, as the owner. The «Active 90
 *  days» and «Service due» figures, the balance filter and column, and the
 *  «In shop», tier and «Service due» tags need the server's visits, reminders
 *  and invoices, so they are absent here and covered by
 *  `e2e/live/customers-register.spec.ts`. The demo build has no API, so Import (a way to the data import
 *  screen) is not offered there either.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }
const ROUTE = '/customers'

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

test.describe('Customers — desktop', () => {
  test('opens its add, edit and delete dialogs with no developer wording', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info)
    try {
      const main = page.locator('main')
      await expectDialogClean(page, main.getByRole('button', { name: say(lang, 'Add Customer') }).first())
      await expectDialogClean(page, main.getByRole('button', { name: new RegExp(`^${say(lang, 'Edit')} `) }).first())
      await expectDialogClean(page, main.getByRole('button', { name: new RegExp(`^${say(lang, 'Delete')} `) }).first())
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('renders the board’s breadcrumb, figures, filter and table', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // Dashboard, then Customers — a span, not a link, so the sidebar's own
      // `aria-current` link is not what this finds.
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)

      const main = page.locator('main')
      await expect(main.getByRole('heading', { level: 1 })).toHaveCount(1)
      // The way across to the vehicle register.
      await expect(main.locator('a[href="/vehicles"]')).toHaveCount(1)
      // Customers and Corporate — the two figures the server can count.
      await expect(main.locator('section[aria-label] > [role="group"]')).toHaveCount(2)
      // All, Individuals, Corporate; one selected.
      await expect(main.getByRole('radiogroup')).toHaveCount(1)
      await expect(main.getByRole('radio')).toHaveCount(3)
      await expect(main.getByRole('radio', { checked: true })).toHaveCount(1)
      await expect(main.locator('input[type="search"]')).toHaveCount(1)
      await expect(main.locator('table')).toHaveCount(1)
      // The board's orange action: a customer and their car on one page.
      await expect(main.locator('a[href="/customers/new"]')).toHaveCount(1)
      // Every row opens the customer's profile.
      await expect(main.locator('tbody a[href^="/customer-detail?"]').first()).toBeVisible()
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('draws none of the board’s fixture copy', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const body = await page.locator('main').innerText()
      expect(body).not.toMatch(/2,418|1,136|18,420\.00|1,546\.75|RUH 4821 \+1|\+966 55 482 1190/)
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

test.describe('Customers — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, cards not a table, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Customers'))

      // Cards, not a table; each opens the profile.
      await expect(page.locator('table')).toHaveCount(0)
      await expect(page.locator('a[href^="/customer-detail?"]').first()).toBeVisible()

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
