import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'

/** CheckIn, in all four theme × direction quadrants.
 *
 *  One of these per ported screen. `check-design-coverage.mjs` counts a screen
 *  as swept when this file exists, and the four `<theme>-<lang>` projects in
 *  playwright.config.ts each run it.
 *
 *  **The file is named for the canvas, the route is named for the app.** The
 *  boards are `CheckIn{,.Mobile}.dc.html`; the screen is registered as
 *  `WorkshopCheckIn` at `/workshop-check-in`, and the gate's `REGISTRY_ALIAS`
 *  is what ties the two together. The spec file takes the canvas's name
 *  because that is the name the gate looks for.
 *
 *  SCOPE. Both compositions — the desktop board at 1280 and the phone board at
 *  390. Bay, promised time, "save draft", the customer-signed checkbox, the six
 *  named photo tiles and the damage diagram are all deliberately absent; see
 *  WAVE-0.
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
  await gotoReady(page, '/workshop-check-in')
  return { context, page, theme, lang }
}

test.describe('CheckIn — desktop', () => {
  test('renders the board’s header, title and rail', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // Two crumbs: Job cards, then the page itself. Found by `aria-current` on
      // a span — the sidebar's active link carries `aria-current="page"` too,
      // and the trailing crumb is deliberately not a link.
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)

      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      // The six-step rail, with this card's stage marked.
      await expect(page.locator('[aria-current="step"]')).toHaveCount(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('the arrival form is the one the data can hold', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // Scoped to `main`: the shell's Topbar carries a read-only search input
      // that also has the textbox role, so a page-wide count finds three and
      // says nothing about this form.
      const form = page.locator('main')

      // The odometer is the only free-text identity-or-reading input the board
      // keeps: plate, VIN, vehicle and customer are read back, not edited,
      // because nothing here writes a vehicle record. So exactly one textbox
      // (the odometer) and one textarea (the concern).
      await expect(form.getByRole('textbox')).toHaveCount(2)

      // The fuel gauge is a radiogroup of five — one choice of five, which is
      // what the board draws and what `role="radio"` says. Counted, not named.
      const gauge = form.getByRole('radiogroup')
      await expect(gauge).toHaveCount(1)
      await expect(gauge.getByRole('radio')).toHaveCount(5)

      // The board's Assignment panel has three controls: a technician select,
      // a bay select and a promised-time input. Only the technician is real
      // (`POST /jobs/:id/assign`); bay has no column and promised time has no
      // column, and both are *inputs* on this board, so shipping them would
      // mean accepting a value and dropping it.
      //
      // At most one select, therefore — never two. Not exactly one, because
      // the technician select only appears when the register holds rows the
      // server can address by id, and a demo build's seeded technicians carry
      // no `_id`: the panel then shows its empty state rather than a picker
      // whose options cannot be submitted. Either way a second select would
      // mean a bay had been invented.
      expect(await form.locator('select').count()).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('invents no reading, no money and no signature', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // The board ships a filled-in form: plate RUH 4821, VIN
      // JTNB11HK0N3045217, odometer 48,210, "Last recorded 41,980 km",
      // "Today 2:30 PM". None of that may appear from air.
      const body = await page.locator('main').innerText()
      expect(body).not.toMatch(/JTNB11HK0N3045217/)
      expect(body).not.toMatch(/48,210|41,980/)
      expect(body).not.toMatch(/SAR|ر\.س/)
      // No promised time, so no clock time anywhere on the form.
      expect(body).not.toMatch(/\d{1,2}:\d{2}\s?(AM|PM)/i)

      // The odometer field starts empty — a reading nobody took must not be
      // pre-filled with the last one. Scoped to `main` so this is the form's
      // first input and not the Topbar's search box.
      const odometer = page.locator('main').getByRole('textbox').first()
      await expect(odometer).toHaveValue('')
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

test.describe('CheckIn — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, the stage strip, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Vehicle Check-In'))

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
