import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'

/** QualityCheck, in all four theme × direction quadrants.
 *
 *  One of these per ported screen. `check-design-coverage.mjs` counts a screen
 *  as swept when this file exists, and the four `<theme>-<lang>` projects in
 *  playwright.config.ts each run it.
 *
 *  **The file is named for the canvas, the route is named for the app.** The
 *  boards are `QualityCheck{,.Mobile}.dc.html`; the screen is registered as
 *  `WorkshopQC` at `/workshop-qc`, and the gate's `REGISTRY_ALIAS` ties the
 *  two together.
 *
 *  The board's road-test tiles are the two fields those figures are typed in
 *  (`quality_control`, migration 0205). They start empty: the sample figures
 *  the board shows are nobody's record.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated, so a
 *  name matcher passes in `light-en` and matches nothing in either `-ar`
 *  quadrant.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }
/** The board's seven points, which a build with no API checks against. */
const STANDARD_POINTS = 7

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
  await gotoReady(page, '/workshop-qc')
  return { context, page, theme, lang }
}

test.describe('QualityCheck — desktop', () => {
  test('renders the board’s breadcrumb, title and rail', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // Three crumbs: Job cards, the card's own code, then the page itself,
      // found by `aria-current` on a span — the sidebar's active link carries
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

  test('the checklist is real checkboxes with a named progress bar, locked until the card is here', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info)
    try {
      const main = page.locator('main')
      const boxes = main.getByRole('checkbox')
      await expect(boxes).toHaveCount(STANDARD_POINTS)
      // Nothing is ticked on arrival — a QC nobody has done claims nothing.
      await expect(main.getByRole('checkbox', { checked: true })).toHaveCount(0)

      const bar = main.getByRole('progressbar', { name: say(lang, 'QC progress') })
      await expect(bar).toHaveAttribute('aria-valuemax', String(STANDARD_POINTS))
      await expect(bar).toHaveAttribute('aria-valuenow', '0')

      // The demo card is not at quality check, so nothing on it can be ticked.
      // Ticking, on a card that is, is driven against the real API in
      // `e2e/live/workshop-full-flow.spec.ts`.
      for (const box of await boxes.all()) await expect(box).toBeDisabled()
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('takes a road test, and starts it empty', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const main = page.locator('main')
      for (const id of ['#qc-distance', '#qc-odometer-after', '#qc-notes']) await expect(main.locator(id)).toHaveValue('')
      // The board's own sample figures are not this car's.
      const body = await main.innerText()
      expect(body).not.toContain('6.4 km')
      expect(body).not.toContain('48,216')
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

test.describe('QualityCheck — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, the stage strip and the checklist, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Quality Check'))

      // The board's six-segment stage bar (`StageProgressBar`): one
      // progressbar named for the job stage that says "n of 6" in words, its
      // six segments aria-hidden so they carry no meaning of their own.
      const bar = page.getByRole('progressbar', { name: say(lang, 'Job stage') })
      await expect(bar).toHaveCount(1)
      await expect(bar).toHaveAttribute('aria-valuemax', '6')
      await expect(bar.locator('> span[aria-hidden="true"]')).toHaveCount(6)

      await expect(page.locator('main').getByRole('checkbox')).toHaveCount(STANDARD_POINTS)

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
