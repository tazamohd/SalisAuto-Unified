import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'

/** PayrollPrep, in all four theme × direction quadrants.
 *
 *  One of these per ported screen; `check-design-coverage.mjs` counts a screen
 *  as swept when this file exists. Named for the canvas
 *  (`PayrollPrep{,.Mobile}.dc.html`); the screen is registered as
 *  `Payroll-Management` at `/payroll-management`, tied together by `REGISTRY_ALIAS`.
 *
 *  WHAT THIS CAN AND CANNOT PROVE. The e2e build is the demo build, which has
 *  no API, and the HR fixtures are empty on purpose — a payroll line names an
 *  employee and there are no fixture employees to name. So the run rows
 *  and the open / post controls are not rendered here, and are not
 *  asserted here. What this measures is the chrome the board draws around them:
 *  the breadcrumb, the title, the section, the honest "no data source" state,
 *  and the phone's own sub-header and single scroller. The row rendering is
 *  covered by `tests/hr-payroll-management.test.tsx`, which supplies rows.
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
  await seedRole(context, 'owner')
  await seedTheme(context, theme)
  // After seedRole, which pins English.
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, '/payroll-management')
  return { context, page, theme, lang }
}

test.describe('PayrollPrep — desktop', () => {
  test('renders the board’s breadcrumb, title and runs section', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // Two crumbs: the staff directory link, then the page itself — found by
      // `aria-current` on a span, because the sidebar's active link carries
      // `aria-current="page"` too.
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)

      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      // Two sections with no run open: the runs, then the commission rules that
      // feed a line's allowances (kept reachable on this screen).
      await expect(page.getByRole('heading', { level: 2 })).toHaveCount(2)
    } finally {
      await context.close()
    }
  })

  test('says plainly that there is no data source, rather than drawing rows', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // The empty card names the endpoint in an LTR, no-translate span; no run row
      // and no open button exists to be found.
      await expect(page.locator('main ul > li')).toHaveCount(0)
      await expect(page.locator('main span[translate="no"]').first()).toBeVisible()
    } finally {
      await context.close()
    }
  })

  test('fits the desktop, with nothing spilling sideways', async ({ browser }, info) => {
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

test.describe('PayrollPrep — mobile', () => {
  test('owns its chrome: sub-header over one scroller', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      // `/payroll-management` is in OWNS_MOBILE_CHROME, so the navy sub-header is
      // the top of the viewport: the back link and exactly one button, the
      // navigation opener. Counted, not named.
      const header = page.locator('header').first()
      await expect(header).toBeVisible()
      await expect(header.getByRole('button')).toHaveCount(1)
      await expect(header.getByRole('link')).toHaveCount(1)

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

  test('fits the phone, with nothing spilling sideways', async ({ browser }, info) => {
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
