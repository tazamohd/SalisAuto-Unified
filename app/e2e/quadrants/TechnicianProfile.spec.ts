import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBarForRecord, say } from '../shell-app-bar'
import { openAt } from '../quadrant-open'
import { expectNoEndpointText, expectNotAvailable } from '../not-available'

/** TechnicianProfile, in all four theme x direction quadrants.
 *
 *  Named for the canvas (`TechnicianProfile{,.Dark,.Mobile,.Mobile.Dark}.dc.html`); the
 *  screen is registered as `Technician-Management` at `/technician-management?tech=none`, tied together by
 *  `REGISTRY_ALIAS`.
 *
 *  The demo build has no API, so this proves the chrome, the title, the
 *  direction and that nothing overflows sideways at desktop, tablet and phone.
 *  No technician, shift or job is invented for the sweep: regions without data
 *  show their honest empty, not-connected or not-available state.
 *
 *  NOTHING IS LOCATED BY A LABEL: every string on screen is translated.
 */

const ROUTE = '/technician-management?tech=none'
const DESKTOP = { width: 1280, height: 720 }
const TABLET = { width: 768, height: 1024 }
const PHONE = { width: 390, height: 844 }

async function open(
  browser: Browser,
  info: Parameters<typeof quadrant>[0],
  viewport: { width: number; height: number },
) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport, colorScheme: theme })
  await seedRole(context, 'owner')
  await seedTheme(context, theme)
  // After seedRole, which pins English.
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, ROUTE)
  return { context, page, lang }
}

const overflow = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('TechnicianProfile — desktop', () => {
  test('renders the breadcrumb and the title, in the right direction', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, DESKTOP)
    try {
      const crumbs = page.locator('main nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      expect(await overflow(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('TechnicianProfile — tablet', () => {
  test('fits the tablet, with nothing spilling sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, TABLET)
    try {
      expect(await overflow(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('TechnicianProfile — phone', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, no sideways overflow', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled with the record the page's
      // `h1` names, and its menu opener; no navy header of the screen's own.
      await expectShellAppBarForRecord(page)

      expect(await overflow(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

// ── Board regions and phone chrome (acceptance review) ──
test.describe('TechnicianProfile — board regions', () => {
  test('opens a real fixture technician: key figures, assigned job cards, skills, and what is not recorded', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/technician-management?tech=Yousef%20Al-Otaibi')
    try {
      // «Yousef Al-Otaibi» is a fixture technician (tables.ts TECHS), opened
      // by the natural key the list links with.
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(say(lang, 'Yousef Al-Otaibi'))
      // One region for everything read from the server: the week, the daily
      // hours and the log. The live spec proves them with real records.
      await expectNotAvailable(page, lang, 'Hours and utilisation')
      await expect(page.getByRole('region', { name: say(lang, 'Key figures') })).toBeVisible()
      // Counted from the demo job cards: Yousef has one open card, B7E4D9A2.
      await expect(page.getByRole('group', { name: say(lang, 'Active Jobs') })).toContainText('1')
      await expect(page.getByRole('group', { name: say(lang, 'Open job cards') })).toContainText('1')
      await expect(page.locator('main').getByText('B7E4D9A2').first()).toBeVisible()
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Assigned job cards') }).first()).toBeVisible()
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Skills and certificates') }).first()).toBeVisible()
      await expectNotAvailable(page, lang, 'Certificates')
      await expectNotAvailable(page, lang, 'Suggestions')
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
  test('phone: «Their jobs» sits at the bottom edge and leads to the assigned job cards', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, PHONE, '/technician-management?tech=Yousef%20Al-Otaibi')
    try {
      const button = page.getByRole('button', { name: say(lang, 'Their jobs') })
      await expect(button).toHaveCount(1)
      const box = (await button.boundingBox())!
      expect(box.y + box.height).toBeGreaterThan(PHONE.height - 60)
      expect(box.height).toBeGreaterThanOrEqual(44)
      await button.click()
      await expect(page.locator('#tech-jobs')).toBeFocused()
      await expect(page.locator('#tech-jobs')).toBeInViewport()
      expect(await overflow(page)).toBeLessThanOrEqual(1)
    } finally {
      await context.close()
    }
  })
  test('an unknown technician is said to be not found, not drawn from the board', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/technician-management?tech=none')
    try {
      await expect(page.getByRole('heading', { level: 1, name: say(lang, 'Technician') })).toBeVisible()
      await expect(page.getByText(say(lang, 'Technician not found'), { exact: true })).toBeVisible()
      await expect(page.locator('main [data-not-available="true"]')).toHaveCount(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
