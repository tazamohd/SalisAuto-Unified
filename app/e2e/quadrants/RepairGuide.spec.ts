import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { openAt, sideways } from '../quadrant-open'
import { expectNoEndpointText, expectNotAvailable } from '../not-available'
import { expectShellAppBar, say } from '../shell-app-bar'

/** RepairGuide, in all four theme x direction quadrants.
 *
 *  The boards are `RepairGuide{,.Mobile}.dc.html`; the screen is registered as
 *  `TechnicianKB` at `/technician-kb`. The library, search, torque, time and code are `kbProcedures` data. Steps
 *  and ticks live on the server, which this build has none of, so the checklist
 *  is a not-available panel here; `e2e/live/repair-guide.spec.ts` ticks real ones.
 *
 *  Nothing is located by a translated label, and nothing is invented: on the
 *  demo build, where no API is configured, the screen shows its real
 *  empty or not-connected state.
 */

const PHONE = { width: 390, height: 844 }
const TABLET = { width: 768, height: 1024 }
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
  await gotoReady(page, '/technician-kb')
  return { context, page, theme, lang }
}

const overflowOf = (page: Awaited<ReturnType<typeof open>>['page']) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('RepairGuide', () => {
  test('has one page heading and draws none of the board fixtures', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      const body = await page.locator('main').innerText()
      expect(body).not.toMatch(/BP-FR-118|Lift, remove front wheels/)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('fits 1280 with nothing spilling sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      expect(await overflowOf(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('fits the tablet, with nothing spilling sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, TABLET)
    try {
      expect(await overflowOf(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('fits the phone, with nothing spilling sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      expect(await overflowOf(page)).toBeLessThanOrEqual(1)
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

// ── Board regions and phone chrome (acceptance review) ──
test.describe('RepairGuide — board regions', () => {
  test('lists the library and opens a real guide: its values, and the step checklist as not available', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/technician-kb')
    try {
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Library') }).first()).toBeVisible()
      const guides = page.getByRole('radiogroup', { name: say(lang, 'Repair guides') })
      const first = guides.getByRole('radio').first()
      await expect(first).toHaveAttribute('aria-checked', 'false')
      await first.click()
      await expect(first).toHaveAttribute('aria-checked', 'true')
      const guide = page.getByRole('region', { name: say(lang, 'Repair guide') })
      // The guide's own title heads the page, above both columns.
      await expect(page.locator('main').getByRole('heading', { level: 2 }).first()).toHaveText(
        (await first.locator('span > span').first().textContent())!,
      )
      // The board's second column: the values card above the library.
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Values and tools') })).toBeVisible()
      await expectNotAvailable(page, lang, 'Step checklist', { within: guide })
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
  test('sits under the shell’s one app bar, titled for the page, with one h1', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 390, height: 844 }, '/technician-kb')
    try {
      // The shell's one navy app bar names the page (the board's mobile
      // canvas puts the title there); the screen draws no navy header of its
      // own, and the page keeps one h1.
      await expectShellAppBar(page, say(lang, 'Repair guide'))
      expect(await sideways(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
