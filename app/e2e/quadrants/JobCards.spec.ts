import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectDialogClean, expectNoEndpointText } from '../not-available'

/** JobCards, in all four theme × direction quadrants.
 *
 *  One of these per ported screen. `check-design-coverage.mjs` counts a screen
 *  as swept when this file exists, and the four `<theme>-<lang>` projects in
 *  playwright.config.ts each run it, so the quadrant is the project rather
 *  than anything this file chooses.
 *
 *  It opens its own contexts rather than using the `page` fixture, for the
 *  reason `a11y-inventory` does: the assertions need two viewports, and a
 *  context seeded with a role. `quadrant(info)` reads the theme and language
 *  back off the project name so the seeding matches the project the test is
 *  running in — a context made by hand inherits no `storageState`.
 *
 *  SCOPE. Both compositions, which is what is ported: the mobile half against
 *  `JobCards.Mobile.dc.html` and the desktop half against `JobCards.dc.html`.
 *  Row selection and the bulk bar are deliberately absent from both and from
 *  these assertions — the owner descoped them because nothing in `server/src/`
 *  creates an assignment offer (see WAVE-0). */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }

async function open(
  browser: Browser,
  info: Parameters<typeof quadrant>[0],
  viewport: { width: number; height: number } = PHONE,
) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport, colorScheme: theme })
  await seedRole(context, 'owner')
  await seedTheme(context, theme)
  // After seedRole, which pins English — a quadrant that wants Arabic has to
  // override it, in that order.
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, '/job-cards')
  return { context, page, theme, lang }
}

test.describe('JobCards — mobile', () => {
  test('renders the board\'s regions under the shell\'s app bar and over its tab bar', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; one h1 on the page.
      await expectShellAppBar(page, say(lang, 'Job Cards'))
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      // The one stage filter (FIX-006): the six stages and the
      // invoiced cards beside them (D2), none pressed on arrival.
      const rail = page.getByTestId('pipeline-strip')
      await expect(rail).toBeVisible()
      await expect(rail.getByRole('button')).toHaveCount(7)
      await expect(rail.locator('[aria-pressed="true"]')).toHaveCount(0)
      // The secondary filters are folded under one button on a phone.
      const main = page.locator('main')
      await expect(main.getByRole('combobox')).toHaveCount(0)
      await main.getByRole('searchbox').locator('xpath=ancestor::*[.//button][1]').getByRole('button').first().click()
      await expect(main.getByRole('combobox')).toHaveCount(3)
      // The bottom bar, and the button in it that opens the drawer — the nav
      // entry point the app-shell contract requires at a mobile width, which
      // the design reaches through "More" instead of a hamburger.
      //
      // Located by `data-shell-nav`, not by the label. Every aria-label in
      // this app is a translated string (check-a11y enforces it), so
      // /open menu/i matches in English and nothing in Arabic — which is what
      // the first run of this file in the two `-ar` quadrants showed, and
      // exactly the class of bug three unswept quadrants were hiding.
      // `e2e/tablet.spec.ts` can match that label because it seeds English.
      const tabs = page.locator('[data-shell-nav="tabs"]')
      await expect(tabs).toBeVisible()
      await expect(tabs.getByRole('button')).toHaveCount(1)
      await expect(tabs.getByRole('link')).toHaveCount(3)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('mirrors and themes itself from the seeded session', async ({ browser }, info) => {
    const { context, page, theme, lang } = await open(browser, info)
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

  test('fits the phone, with nothing spilling sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // The filter rail scrolls horizontally on purpose; the *document* must
      // not. A mirrored Arabic layout is where this breaks, which is why it is
      // asserted per quadrant rather than once.
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('says which empty it is, and offers the way out of the narrow one', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // A search that cannot match anything. The empty state must be the
      // "nothing matches, clear the filters" one — which carries an action —
      // and not the bare "there is nothing here yet"; the board draws both and
      // they are not interchangeable.
      //
      // Found by role and structure, never by its label: this file runs in
      // Arabic too, where every string on screen is different. `EmptyState` is
      // the `role="status"` region, and the way out of a narrowed list is the
      // button inside it.
      await page.getByRole('searchbox').fill('zzzz-no-such-job-zzzz')
      const empty = page.getByRole('status').filter({ has: page.getByRole('button') })
      await expect(empty).toBeVisible()
      const clear = empty.getByRole('button')
      await clear.click()
      // Cleared, so the rows are back and the empty state is gone.
      await expect(page.getByRole('status')).toHaveCount(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('JobCards — desktop', () => {
  test('opens the New Job Card form with no developer wording', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, DESKTOP)
    try {
      const main = page.locator('main')
      await expectDialogClean(page, main.getByRole('button', { name: say(lang, 'New Job Card') }).first())
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('renders the board\'s blocks, and the shell\'s rather than the phone\'s chrome', async ({
    browser,
  }, info) => {
    const { context, page } = await open(browser, info, DESKTOP)
    try {
      // The breadcrumb, which is the one part of the board's header strip the
      // shell had no equivalent for. Found by `aria-current` on a span, not by
      // its text: both crumbs are translated. The span is what distinguishes
      // it from the sidebar's active link, which carries `aria-current="page"`
      // too and correctly so — the trailing crumb is deliberately not a link,
      // because it is the page you are already on. Matching `nav
      // [aria-current="page"]` resolves to both and fails strict mode, which
      // is how this was found.
      await expect(page.locator('nav span[aria-current="page"]')).toBeVisible()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      // The shell's own top bar — it carries the 44px notifications button the
      // board draws, which is why the screen does not draw one.
      await expect(page.locator('header').first()).toBeVisible()
      // And NOT the phone chrome. `AppShell` draws the tab bar only below the
      // mobile breakpoint, so a regression that dropped that guard would hand
      // the desktop a tab bar; this is what notices.
      await expect(page.locator('[data-shell-nav="tabs"]')).toHaveCount(0)
      await expect(page.getByRole('table')).toBeVisible()
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('ships the columns the demo data can fill, and invents nothing', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, DESKTOP)
    try {
      const table = page.getByRole('table')
      // Seven, counted rather than named — the headers are translated: card,
      // customer, vehicle, service, priority, status, technician. The board's
      // eighth, Total, is the server's figure (FIX-009) and is not drawn in
      // this lane, which has no API; an eighth header here would be a total no
      // document carries.
      await expect(table.getByRole('columnheader')).toHaveCount(7)

      // No selection column either, so no checkbox in the table at all.
      await expect(table.locator('input[type="checkbox"]')).toHaveCount(0)

      // The board's fixture rows carry money and Saudi plates. The demo rows
      // link no vehicle, so neither may appear here — and a plausible-looking
      // plate is exactly what no static gate can catch. Both patterns are
      // script-independent: the ids are unspaced hex and the vehicle labels
      // are words, so nothing legitimate matches either.
      const body = await table.innerText()
      expect(body).not.toMatch(/SAR|ر\.س/)
      expect(body).not.toMatch(/\b[A-Z]{3}[  ]\d{4}\b/)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('the stage strip narrows the table, and the pager agrees with it', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, DESKTOP)
    try {
      const table = page.getByRole('table')
      const rows = table.locator('tbody tr')
      const all = await rows.count()
      expect(all).toBeGreaterThan(0)

      // The pager's total must be the real one. The board's footer says "of
      // 27" — a fixture — so a pager still reporting a hardcoded total would
      // disagree with the rows beside it. Below one page there is exactly one
      // page button between a disabled previous and a disabled next; that is
      // only true if the total came from the rows.
      const pager = page.locator('nav').filter({ has: page.getByRole('button', { disabled: true }) })
      await expect(pager.getByRole('button')).toHaveCount(3)

      // Picking a stage narrows the list rather than navigating.
      // By position, never by label: this file runs in Arabic too.
      // The first stage whose tile promises cards: choosing it shows exactly
      // that many rows, and choosing it again brings the list back.
      const tiles = page.getByTestId('pipeline-strip').getByRole('button')
      const counts = (await tiles.allInnerTexts()).map((text) => Number(/\d+/.exec(text)?.[0]))
      const index = counts.findIndex((count) => count > 0 && count < all)
      expect(index).toBeGreaterThanOrEqual(0)
      await tiles.nth(index).click()
      await expect(tiles.nth(index)).toHaveAttribute('aria-pressed', 'true')
      await expect(rows).toHaveCount(counts[index])
      await tiles.nth(index).click()
      await expect(rows).toHaveCount(all)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('a row opens the board\'s Job Card screen', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, DESKTOP)
    try {
      await page.getByRole('table').getByRole('link').first().click()
      await expect(page).toHaveURL(/\/job-card-detail\?id=/)
    } finally {
      await context.close()
    }
  })

  test('fits 1280 with the table, not the page, taking the overflow', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, DESKTOP)
    try {
      // The board's table is `min-width: 1000px` inside a horizontal scroller,
      // and the sidebar takes 264px of 1280 — so something has to absorb the
      // remainder, and it must be the table's own region rather than the
      // document. Asserted on the document, and on the specific scroller,
      // rather than by counting scrollers: CSS computes the other axis of a
      // non-visible overflow to `auto`, so a count finds innocent elements.
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(1)

      const tableScrollsPage = await page.evaluate(() => {
        const table = document.querySelector('table')
        if (!table) return 'no table'
        // Walk out of the table to whichever ancestor absorbs the width, and
        // confirm it is not <body> or <html>.
        let node: HTMLElement | null = table.parentElement
        while (node && node !== document.body) {
          if (/(auto|scroll)/.test(getComputedStyle(node).overflowX)) return false
          node = node.parentElement
        }
        return true
      })
      expect(tableScrollsPage).toBe(false)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
