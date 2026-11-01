import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'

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
 *  SCOPE. The mobile composition only, because that is what is ported. The
 *  desktop half of `JobCards.dc.html` still renders the pre-port screen and is
 *  blocked on a decision about its bulk-assign bar (no endpoint creates an
 *  assignment offer — see WAVE-0). Desktop assertions arrive with that half;
 *  asserting them now would either fail or encode the old design. */

const PHONE = { width: 390, height: 844 }

async function open(browser: Browser, info: Parameters<typeof quadrant>[0]) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport: PHONE, colorScheme: theme })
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
  test('renders the board\'s four regions, and only one of them scrolls', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // The navy header with the screen's own title, not the shell's
      // MobileHeader: `/job-cards` is in OWNS_MOBILE_CHROME, so the shell
      // renders none and this heading is the top of the viewport.
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      // The filter rail, as a tablist — picking one narrows the list below
      // rather than navigating, which is what the role tells a screen reader.
      const rail = page.getByRole('tablist')
      await expect(rail).toBeVisible()
      await expect(rail.getByRole('tab').first()).toBeVisible()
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

      // `main` must not scroll vertically. The screen's own body is the
      // scroller, and a second one above it scrolls the page behind the navy
      // header and carries the tab bar off the bottom.
      //
      // Asserted on `main` rather than by counting scrollers on the page: the
      // filter rail is deliberately `overflow-x-auto`, and CSS computes the
      // other axis of a non-visible overflow to `auto`, so a naive count finds
      // the rail and reads as a second vertical scroller. It did, on the first
      // run of this file.
      const mainScrollsY = await page.evaluate(() => {
        const main = document.querySelector('main')
        if (!main) return 'no main'
        const overflowY = getComputedStyle(main).overflowY
        return /(auto|scroll)/.test(overflowY) && main.scrollHeight > main.clientHeight + 1
      })
      expect(mainScrollsY).toBe(false)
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
    } finally {
      await context.close()
    }
  })
})
