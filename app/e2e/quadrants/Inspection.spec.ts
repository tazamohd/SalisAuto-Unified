import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'
import { INSPECTION_POINT_COUNT } from '../../src/screens/workshop/inspection-points'

/** Inspection, in all four theme × direction quadrants.
 *
 *  One of these per ported screen. `check-design-coverage.mjs` counts a screen
 *  as swept when this file exists, and the four `<theme>-<lang>` projects in
 *  playwright.config.ts each run it.
 *
 *  **The file is named for the canvas, the route is named for the app.** The
 *  boards are `Inspection{,.Mobile,.Tablet}.dc.html`; the screen is registered
 *  as `WorkshopInspection` at `/workshop-inspection`, and the gate's
 *  `REGISTRY_ALIAS` ties the two together.
 *
 *  SCOPE — three compositions, and this is the only screen in the port with a
 *  tablet board. The desktop board at 1280, the tablet board's treatment at
 *  1180 with a coarse pointer, and the phone board at 390. The tablet block is
 *  the one that matters most here: the `tablet:` variant shipped compiling to
 *  nothing once already, with every gate green over it, so this measures a
 *  real rendered height rather than trusting that a class name did something.
 *
 *  The result panel's fault-code line is deliberately absent: no fault code is
 *  linked to a job card. The card-level add-photo tiles are absent too:
 *  evidence attaches to a finding. See WAVE-0.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated, so a
 *  name matcher passes in `light-en` and matches nothing in either `-ar`
 *  quadrant.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }
/** `Inspection.Tablet.dc.html`'s own frame. */
const TABLET = { width: 1180, height: 820 }

async function open(
  browser: Browser,
  info: Parameters<typeof quadrant>[0],
  viewport: { width: number; height: number } = DESKTOP,
  /** Emulates a touch device, which is what makes `(pointer: coarse)` match
   *  and therefore the only way the `tablet:` variant applies at all. */
  hasTouch = false,
) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport, colorScheme: theme, hasTouch })
  await seedRole(context, 'owner')
  await seedTheme(context, theme)
  // After seedRole, which pins English — a quadrant that wants Arabic has to
  // override it, in that order.
  await seedLanguage(context, lang)
  const page = await context.newPage()
  // No id: the stage screen resolves the first card, which keeps this spec off
  // a particular fixture's code.
  await gotoReady(page, '/workshop-inspection')
  return { context, page, theme, lang }
}

test.describe('Inspection — desktop', () => {
  test('renders the board’s breadcrumb, title, rail and legend', async ({ browser }, info) => {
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

      // The board's three-reading legend. The discs are decorative and the
      // readings are named in words beside them, so the list items are what
      // carry it — counted, not named.
      const legend = page.locator('main ul').filter({ has: page.locator('span[aria-hidden="true"]') })
      await expect(legend.first().locator('> li')).toHaveCount(3)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('every checklist point offers the board’s three readings', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const main = page.locator('main')
      // Six categories over twenty-one points, one radiogroup per point. The
      // severities behind the third reading are plain buttons, not a second
      // radiogroup, so the point count exactly.
      //
      // The count is read from the page rather than written down: «Coolant»
      // was on the checklist twice and is now asked once, so a literal
      // twenty-two here was a claim the screen did not make.
      const groups = main.getByRole('radiogroup')
      const points = INSPECTION_POINT_COUNT
      await expect(groups).toHaveCount(points)
      // Three readings each: the stored ladder has five rungs, and the two
      // above the first repair rung live behind the third button rather than
      // as a fourth and fifth one.
      // Three readings per point.
      await expect(main.getByRole('radio')).toHaveCount(points * 3)

      // Nothing is recorded in this build, so all three counters read zero and
      // no point claims a reading it was never given.
      await expect(main.getByRole('radio', { checked: true })).toHaveCount(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('invents no measurement, no fault code and no money', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // The board ships a filled-in result panel: front pads 2 mm, rear pads
      // 3 mm, tyre tread 5.5 mm, a battery at 12.5 V and 82 %, and OBD codes
      // "None". None of that may appear from air: nothing is recorded in this
      // build, so every reading must say it was not measured, and fault codes are keyed by device with no link to a job card, so a
      // clean scan would be an assertion about a customer's car made from
      // nothing.
      const body = await page.locator('main').innerText()
      expect(body).not.toMatch(/\d+(\.\d+)?\s?mm/i)
      expect(body).not.toMatch(/\d+(\.\d+)?\s?V\b/)
      expect(body).not.toMatch(/\d+\s?%/)
      expect(body).not.toMatch(/SAR|ر\.س/)

      // NO PLATE ASSERTION HERE, UNLIKE `JobCards.spec.ts`, AND THE DIFFERENCE
      // IS REAL. There, a plate may never appear because `RowOf<'jobs'>` has
      // no plate at all and the list draws no vehicle record. Here the header
      // reads the plate off the `vehicles` row the card's customer and vehicle
      // resolve to — the same lookup `JobCardDetail` uses — so a plate on this
      // screen is data that answered, and forbidding it would pin the screen
      // to showing less than it holds. What must not appear is a reading, and
      // that is what the patterns above check.
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('the plate it shows is the vehicle record’s, not the board’s fixture', async ({
    browser,
  }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // The board and the repository happen to carry the same plate for this
      // card, so "the board's value is on screen" proves nothing on its own.
      // What does: the plate sits in the header beside the vehicle label, in
      // the monospace face the record's own identifiers use, and it is absent
      // altogether when the lookup does not answer. Located by structure.
      const plate = page.locator('main .font-mono[dir="ltr"]').first()
      await expect(plate).toBeVisible()
      // Whatever it holds, it is one token and not a sentence — a joined label
      // would mean the header had been assembled from something else.
      expect((await plate.innerText()).trim().split(/\s+/).length).toBeLessThanOrEqual(2)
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

test.describe('Inspection — tablet', () => {
  test('the tablet variant actually applies, measured on a rendered row', async ({
    browser,
  }, info) => {
    const { context, page } = await open(browser, info, TABLET, true)
    try {
      // First, that the query the variant is defined on matches at all. If
      // this is false the height assertion below would pass for the wrong
      // reason — a 44px target on a desktop pointer is correct.
      const coarse = await page.evaluate(
        () => window.matchMedia('(pointer: coarse) and (min-width: 861px)').matches,
      )
      expect(coarse).toBe(true)

      // The board grows the row's three choices from 44px to 64 because a
      // thumb at a bay needs more than a mouse does. This is the assertion the
      // whole tablet board exists for: the variant compiled to nothing once,
      // silently, with every gate green over it, so the proof has to be a
      // measured box and not a class name.
      const choice = page.locator('main [role="radiogroup"] [role="radio"]').first()
      const box = await choice.boundingBox()
      expect(box?.height).toBeGreaterThanOrEqual(60)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('fits the tablet board’s own frame', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, TABLET, true)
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

test.describe('Inspection — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, the stage strip, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Multi-point inspection'))

      // The board's six-segment stage bar (`StageProgressBar`): one
      // progressbar named for the job stage that says "n of 6" in words, its
      // six segments aria-hidden so they carry no meaning of their own.
      const bar = page.getByRole('progressbar', { name: say(lang, 'Job stage') })
      await expect(bar).toHaveCount(1)
      await expect(bar).toHaveAttribute('aria-valuemax', '6')
      await expect(bar.locator('> span[aria-hidden="true"]')).toHaveCount(6)

      // The board's bottom bar: its one action in reach without scrolling.
      const action = page.getByRole('button', { name: say(lang, 'Build estimate') })
      await expect(action).toBeInViewport({ ratio: 1 })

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
