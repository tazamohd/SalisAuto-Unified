import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectInBottomActionBar, expectShellAppBarForRecord } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'

/** VehicleProfile, in all four theme × direction quadrants.
 *
 *  The boards are `VehicleProfile{,.Mobile}.dc.html`; the screen is registered
 *  as `VehicleDetail` at `/vehicle-detail`, and the gate's `REGISTRY_ALIAS`
 *  ties the two together. The file takes the canvas's name because that is the
 *  name the gate looks for.
 *
 *  SCOPE. Both compositions, on the demo build, opened on a fixture vehicle by
 *  plate. Transfer owner, the deferred item's automatic reminder, the
 *  document «Remind customer», the engine-to-tyres specs and the mileage
 *  forecast are deliberately absent; see WAVE-0, VehicleProfile. The demo
 *  build serves no expiry dates, work lines or declined jobs, so those panels
 *  show their own states here rather than rows.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }
const ROUTE = '/vehicle-detail?plate=RUH%204821'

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

test.describe('VehicleProfile — desktop', () => {
  test('renders the board’s breadcrumb, identity card and the two columns', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // Vehicles, the owner, then the car — a span, not a link, so the
      // sidebar's own `aria-current` link is not what this finds.
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(2)
      await expect(crumbs.locator('a[href^="/customer-detail"]')).toHaveCount(1)

      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      const main = page.locator('main')
      // The one orange action goes to check-in.
      await expect(main.locator('a[href="/workshop-check-in"]')).toHaveCount(1)
      // The history rows are disclosures; the fixture's one job card is one.
      await expect(main.locator('button[aria-expanded]').first()).toBeVisible()
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('opens a history row to the link to its job card', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const row = page.locator('main button[aria-expanded="false"]').first()
      await row.click()
      await expect(page.locator('main button[aria-expanded="true"]')).toHaveCount(1)
      await expect(page.locator('main a[href^="/job-card-detail?id="]')).toHaveCount(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('draws none of the board’s fixture copy', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const body = await page.locator('main').innerText()
      expect(body).not.toMatch(/4T1B11HK5NU612047|JC-26-04181|1,546\.75|460\.00|0W-20|235\/45R18|49,200/)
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

test.describe('VehicleProfile — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, the new job card, no sideways overflow', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled with the record the page's
      // `h1` names, and its menu opener; no navy header of the screen's own.
      await expectShellAppBarForRecord(page)

      // The new job card is the action bar's primary.
      await expectInBottomActionBar(page, page.locator('main a[href="/workshop-check-in"]'))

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
