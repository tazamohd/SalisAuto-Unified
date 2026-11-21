import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'

/** InspectionTemplates, in all four theme × direction quadrants.
 *
 *  The boards are `InspectionTemplates{,.Mobile}.dc.html`; the screen is
 *  registered under the same name at `/inspection-templates`, so it needs no
 *  `REGISTRY_ALIAS` entry.
 *
 *  SCOPE. Both compositions on the demo build, whose `checklistTemplates`
 *  fixture serves empty — the tables are new in 0042 and no fixture rows were
 *  invented for them — so the empty composition is what the quadrants sweep,
 *  and it is the honest thing to sweep: it is what a fresh tenant sees. The
 *  populated composition (sections, the photo switches, save) is asserted by
 *  `tests/component/workshop-inspection-templates.test.tsx`, which can arrange
 *  rows. The board's per-item blank-rate panel and its `{{ i.kind }}`
 *  descriptor are deliberately absent; see WAVE-0.
 *
 *  This screen does NOT own its phone chrome and does not set the shell's app
 *  bar either: like `VehicleInspections` and the rest of this family it draws
 *  `MobilePageHeader` on a phone and `PageHeader` above it, so the header
 *  element with `data-testid="page-header"` is the desktop composition's and
 *  only its.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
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
  // `advisor` holds jobcards `vcea` — view, create, edit — so the create
  // action is drawn for it. The read-only case is a component test.
  await seedRole(context, 'advisor')
  await seedTheme(context, theme)
  // After seedRole, which pins English.
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, '/inspection-templates')
  return { context, page, theme, lang }
}

test.describe('InspectionTemplates — desktop', () => {
  test('renders the board’s trail, title and its one secondary header action', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const header = page.getByTestId('page-header')
      await expect(header).toBeVisible()
      // The trail: one link back, then the page itself as a span, so the
      // sidebar's own `aria-current` link is not what this finds.
      await expect(header.locator('span[aria-current="page"]')).toBeVisible()
      await expect(header.getByRole('link')).toHaveCount(1)
      await expect(header.getByRole('heading', { level: 1 })).toHaveCount(1)
      // The board draws exactly one action beside the title.
      await expect(header.getByRole('button')).toHaveCount(1)
    } finally {
      await context.close()
    }
  })

  test('the header action goes to the repair guides', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      await page.getByTestId('page-header').getByRole('button').click()
      await expect.poll(() => new URL(page.url()).pathname).toBe('/ar-repair-guide')
    } finally {
      await context.close()
    }
  })

  test('the empty composition offers the first template, and invents no numbers', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const body = page.locator('main')
      // Two controls on the empty page: the header's guides action and the one
      // that makes the first template. Counted, not named.
      await expect(body.getByRole('button')).toHaveCount(2)
      // No template means no rail of templates, no switches and no save.
      await expect(body.getByRole('switch')).toHaveCount(0)
      await expect(body.getByRole('radiogroup')).toHaveCount(0)
      // The board's «22%» blank rate is an analytics number nothing computes.
      expect(await body.innerText()).not.toMatch(/\d+\s?%/)
    } finally {
      await context.close()
    }
  })

  test('the create action opens the smallest form the server will accept', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const body = page.locator('main')
      // The create action is the one button that is not in the header.
      const create = body.getByRole('button').nth(1)
      await create.click()
      // A name and a first point: `checklistItems` refuses an items array
      // shorter than one, so the smallest acceptable create takes both.
      await expect(body.locator('input')).toHaveCount(2)
      // Create and cancel replace the opener, beside the header's action.
      await expect(body.getByRole('button')).toHaveCount(3)
      // And nothing is sent while either field is empty.
      await expect(body.getByRole('button').nth(1)).toBeDisabled()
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
    } finally {
      await context.close()
    }
  })
})

test.describe('InspectionTemplates — mobile', () => {
  test('draws the phone header the Mobile board draws, not the desktop one', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      // The desktop header, breadcrumb trail and all, is not rendered here.
      await expect(page.getByTestId('page-header')).toHaveCount(0)
      // The phone composition names the page, and nothing else: the Mobile
      // board's header is a back link and a two-line title, so the desktop
      // board's one header action is not drawn at this width. The only button
      // in the empty composition is the one that makes the first template.
      await expect(page.locator('main').getByRole('heading', { level: 1 })).toHaveCount(1)
      await expect(page.locator('main').getByRole('button')).toHaveCount(1)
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
    } finally {
      await context.close()
    }
  })
})
