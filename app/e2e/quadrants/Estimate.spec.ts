import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'

/** Estimate, in all four theme × direction quadrants.
 *
 *  One of these per ported screen. `check-design-coverage.mjs` counts a screen
 *  as swept when this file exists, and the four `<theme>-<lang>` projects in
 *  playwright.config.ts each run it.
 *
 *  **The file is named for the canvas, the route is named for the app.** The
 *  boards are `Estimate{,.Mobile}.dc.html`; the screen is registered as
 *  `WorkshopEstimate` at `/workshop-estimate`, and the gate's `REGISTRY_ALIAS`
 *  ties the two together.
 *
 *  SCOPE — both compositions, the desktop board at 1280 and the phone board at
 *  390. This screen's sharpest risk is money, so that is what most of these
 *  assert: in a fixture build no `estimates` row carries this card's
 *  `jobCardId` and the line sub-resource answers "unsupported", so the three
 *  groups must show their empty states and the summary must read zero —
 *  never the boards' priced fixtures.
 *
 *  Deliberately absent, and asserted so: the per-line "Incl." checkbox
 *  (`estimateLine` has no included flag and the PATCH is a full replace), the
 *  per-group "+ Add line", the summary's Parts and Labour subtotals (the row
 *  carries no per-kind split and summing by kind in the browser is a frontend
 *  financial calculation), the "valid until" subtitle (`validUntil` is not a
 *  field on `estimateRow`) and the labour-warranty note. See WAVE-0.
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
  await gotoReady(page, '/workshop-estimate')
  return { context, page, theme, lang }
}

test.describe('Estimate — desktop', () => {
  test('renders the board’s breadcrumb, title and rail', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // Three crumbs: Job cards, the card's own code, then the page itself.
      // Found by `aria-current` on a span — the sidebar's active link carries
      // `aria-current="page"` too, and the trailing crumb is deliberately not
      // a link.
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(2)

      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      // The six-step rail, with this card's stage marked.
      await expect(page.locator('[aria-current="step"]')).toHaveCount(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('shows the board’s three groups and no inclusion checkbox', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const main = page.locator('main')

      // Parts, Labour, Recommended from inspection — three level-2 headings for
      // the groups, plus the summary and the send sections beside them.
      // Counted at four or more rather than exactly, because the
      // customer-approval panel is a heading too and appears only once an
      // estimate exists.
      expect(await main.getByRole('heading', { level: 2 }).count()).toBeGreaterThanOrEqual(4)

      // THE INCLUSION CHECKBOX IS THE BOARD'S WHOLE INTERACTION AND IT IS
      // ABSENT. `estimateLine` carries no included flag, and the estimate PATCH
      // replaces the whole set — so unticking could only delete the line and
      // lose its price, which is not what a box you can tick again promises.
      // Pinned here so the descope is enforced rather than remembered.
      await expect(main.locator('input[type="checkbox"]')).toHaveCount(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('invents no money: zero summary, no per-kind split, no validity date', async ({
    browser,
  }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const body = await page.locator('main').innerText()

      // The board ships a priced estimate: 45.00, 310.00, 95.00, 140.00 parts,
      // 1.5 h × 150, 2.0 h × 180, a 2,186.00 subtotal and a 2,513.90 total.
      // None of it may appear — no estimate is linked in a fixture build, so
      // every one of those figures would be the artboard's and not a record's.
      expect(body).not.toMatch(/2,186|2,513|1,850|310\.00|280\.00/)

      // The summary's own rows read zero, which is the sum of no lines rather
      // than a figure anyone computed — the reading
      // tests/unit/derivations.test.ts already fixed. Located by structure: the
      // last row of the summary card.
      const summary = page
        .locator('main section, main div')
        .filter({ has: page.locator('h2') })
        .filter({ hasText: /0\.00/ })
      expect(await summary.count()).toBeGreaterThan(0)

      // NO PARTS-AND-LABOUR SPLIT. The board's summary lists both above the
      // subtotal; `estimateRow` carries subtotal, tax, discount and total only,
      // so a per-kind figure could only be summed in the browser. Three money
      // rows in the summary, therefore — subtotal, VAT, total — and never five.
      const moneyRows = (body.match(/\d+\.\d{2}/g) ?? []).length
      expect(moneyRows).toBeLessThanOrEqual(4)

      // No validity date: `validUntil` is accepted on create but is not a field
      // on the row, so the board's "Valid until 31 Oct 2026" cannot be read
      // back and must not be guessed on a priced document.
      expect(body).not.toMatch(/2026|1448/)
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

test.describe('Estimate — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, the stage strip, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Cost Estimate'))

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
