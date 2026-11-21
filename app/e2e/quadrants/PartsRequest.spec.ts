import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'

/** PartsRequest, in all four theme × direction quadrants.
 *
 *  The boards are `PartsRequest{,.Mobile}.dc.html`; the screen is the registry
 *  entry `PartsNetwork.SendRequest`, routed at `/parts-network/send-request`
 *  (alias pair in both maps), stage one of the four-step parts flow.
 *
 *  SCOPE. Both compositions on the demo build, as procurement (network create,
 *  inventory view). The per-line source choice, a second part line, accepted
 *  brands, regions and the request code are deliberately absent; see WAVE-0.
 *  Confirming is not exercised: it is a write. The stock lookup, a read of the
 *  workshop's own parts, is.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }

/** A fixture part's SKU — the design bundle's front brake pads, 18 on hand. */
const FIXTURE_SKU = 'BP-FR-220'

async function open(
  browser: Browser,
  info: Parameters<typeof quadrant>[0],
  viewport: { width: number; height: number } = DESKTOP,
) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport, colorScheme: theme })
  await seedRole(context, 'procurement')
  await seedTheme(context, theme)
  // After seedRole, which pins English.
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, '/parts-network/send-request')
  return { context, page, theme, lang }
}

test.describe('PartsRequest — desktop', () => {
  test('renders the trail, heading, the parts-flow stepper and two sections', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // The trail's current page is a span, not a link, so the sidebar's own
      // `aria-current` link is not what this finds.
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      const main = page.locator('main')
      // Four stages, the first current.
      const stepper = main.locator('nav ol')
      await expect(stepper.locator('li')).toHaveCount(4)
      await expect(stepper.locator('li').first().locator('[aria-current="step"]')).toHaveCount(1)
      // Requested part & availability; Request quotes from the network.
      await expect(main.locator('h2')).toHaveCount(2)
      // One confirm, and it submits the form.
      await expect(main.locator('form button[type="submit"]')).toHaveCount(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test("shows the workshop's own stock for a SKU it carries", async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const stock = page.getByTestId('parts-request-stock')
      await expect(stock).toBeVisible()
      // «Our SKU», by the field id the form derives from its name.
      await page.locator('main form input[id$="-partSku"]').first().fill(FIXTURE_SKU)
      // The chip carries the count in the mono face.
      await expect(stock.locator('span.font-mono').first()).toHaveText('18')
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('adds a part line with its own stock lookup, and removes it again', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const lines = page.getByTestId('parts-request-line')
      await expect(lines).toHaveCount(1)
      // The only line cannot be removed: a request names at least one part.
      await expect(lines.first().locator('button')).toHaveCount(0)
      await page.getByTestId('parts-request-add-line').click()
      await expect(lines).toHaveCount(2)
      const second = lines.nth(1)
      await second.locator('input[id$="-partSku"]').fill(FIXTURE_SKU)
      await expect(second.getByTestId('parts-request-stock').locator('span.font-mono').first()).toHaveText('18')
      // Each line beside another carries its own remove control.
      await second.locator('button').click()
      await expect(lines).toHaveCount(1)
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

test.describe('PartsRequest — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, the stage bar, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Parts request'))

      // The four-segment stage bar stands in for the stepper, at step one.
      const bar = page.getByRole('progressbar')
      await expect(bar).toHaveAttribute('aria-valuenow', '1')
      await expect(bar).toHaveAttribute('aria-valuemax', '4')

      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(sideways).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('keeps the confirm in view, below the scroller', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      const confirm = page.locator('main form button[type="submit"]')
      await expect(confirm).toHaveCount(1)
      await expect(confirm).toBeInViewport()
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
