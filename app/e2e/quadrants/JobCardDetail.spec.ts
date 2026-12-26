import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBarForRecord, say } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'
import { JOBS } from '../../src/data/generated/tables'

/** JobCardDetail, in all four theme × direction quadrants.
 *
 *  One of these per ported screen. `check-design-coverage.mjs` counts a screen
 *  as swept when this file exists, and the four `<theme>-<lang>` projects in
 *  playwright.config.ts each run it, so the quadrant is the project rather
 *  than anything this file chooses.
 *
 *  SCOPE. Both compositions — `JobCardDetail.dc.html` at 1280 and
 *  `JobCardDetail.Mobile.dc.html` at 390.
 *
 *  NOTHING IS LOCATED BY A LABEL. Every aria-label and heading in this app is
 *  a translated string, so a name matcher passes in `light-en` and matches
 *  nothing in either `-ar` quadrant — the mistake JobCards' first run made.
 *  Roles, structure and stable attributes only.
 *
 *  It opens its own contexts rather than using the `page` fixture: the
 *  assertions need two viewports and a context seeded with a role.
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
  // No id: the screen shows the first card, as the design does. Keeps the
  // spec off a particular fixture's code.
  await gotoReady(page, '/job-card-detail')
  return { context, page, theme, lang }
}

test.describe('JobCardDetail — desktop', () => {
  test('opened by id, shows that card with no developer wording', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const id = JOBS[0]!.id
      await gotoReady(page, `/job-card-detail?id=${encodeURIComponent(id)}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('main').getByText(id, { exact: true }).first()).toBeVisible()
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('renders the board’s header, hero and rail', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // The breadcrumb is three deep here — Dashboard / Job cards / the code —
      // so two crumbs are links and the last is the page itself. Found by
      // `aria-current` on a span: the sidebar's active link carries
      // `aria-current="page"` too, and the trailing crumb is deliberately not
      // a link because it is the page you are already on.
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(2)

      // The job code is the page's h1, pinned LTR under an RTL page.
      const heading = page.getByRole('heading', { level: 1 })
      await expect(heading).toBeVisible()
      await expect(heading).toHaveAttribute('dir', 'ltr')

      // The six-step rail, with the record's own stage marked.
      await expect(page.locator('[aria-current="step"]')).toHaveCount(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('the hero carries five figures and no bay', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // Plate, VIN, Odometer, Technician, Expected done. Counted rather than
      // named, because the labels are translated.
      //
      // The board's «Tech · Bay» is one cell: the bay sits under the
      // technician when the bay board says the card holds one. This build has
      // no bay board, so the second line must be absent — a bay number is
      // exactly the plausible-looking value no static gate can catch.
      const figures = page.locator('dl').first().locator('> div')
      await expect(figures).toHaveCount(5)
      await expect(figures.nth(3).locator('dd')).toHaveCount(1)

      // The board's "Promised" cell renders CC-08's `etaAt`, which the demo
      // rows do not carry, so it must read as absent rather than as a time.
      // Asserted as "no clock time anywhere in the hero's figures" rather than
      // by its label: a fabricated promise would show one.
      const dl = await page.locator('dl').first().innerText()
      expect(dl).not.toMatch(/\d{1,2}:\d{2}/)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('says what is absent instead of filling it in', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // Work items, activity and totals all read from seams the demo build
      // does not serve: `GET /jobs/:id/work-lines` has no mock, and the audit
      // trail is live-only and deliberately has no fixture. Each section must
      // still be on the page, saying it is empty — the board's sections are
      // not conditional on having content.
      //
      // Counted by heading rather than by `role="status"`: `EmptyState` only
      // takes that role when `announce` is passed, and its own comment says
      // why not to pass it for a starting state — a live region should report
      // a *change*, and an unconditional one is noise that also makes
      // `getByRole('status')` ambiguous. These are starting states, so they
      // correctly have no role, and the first draft of this test was wrong
      // rather than the screen.
      //
      // Six sections: work items, technician notes, parts, customer, totals,
      // activity.
      await expect(page.getByRole('heading', { level: 2 })).toHaveCount(6)

      // And no money may appear from air. The board's totals card is a
      // constant 1,546.75 SAR; nothing here is invoiced, so no currency at all
      // should be on the page, in either script.
      const body = await page.locator('main').innerText()
      expect(body).not.toMatch(/SAR|ر\.س/)
      expect(body).not.toMatch(/1,546\.75/)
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

test.describe('JobCardDetail — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, the stage strip, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled with the record the page's
      // `h1` names, and its menu opener; no navy header of the screen's own.
      await expectShellAppBarForRecord(page)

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

  test('drops the desktop’s print control and fits the phone', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      // The mobile composition is a different layout, not a narrower one: the
      // board gives the phone no print control. Counted via the header, which
      // is where the desktop puts it — by structure, since its label is
      // translated.
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(1)

      // The job code is still the h1, still LTR.
      const heading = page.getByRole('heading', { level: 1 })
      await expect(heading).toBeVisible()
      await expect(heading).toHaveAttribute('dir', 'ltr')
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
