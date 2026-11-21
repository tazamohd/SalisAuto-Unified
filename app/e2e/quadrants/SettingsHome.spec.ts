import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'

/**
 * SettingsHome → `Settings` (`/settings`), both compositions, in
 * all four quadrants. Named for the canvas board, because that is the name
 * the design-coverage gate looks for.
 *
 * Nothing here is located by a label: every string is translated, so a name
 * matcher that passes in `light-en` matches nothing in either `-ar` quadrant.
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
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, '/settings')
  return { context, page, lang }
}

test.describe('SettingsHome — desktop', () => {
  test('renders the board’s breadcrumb, title, hub cards and aside', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('main section[aria-label] a[href]')).toHaveCount(4)
      await expect(page.locator('main aside')).toBeVisible()
      await expect(page.locator('main aside').getByRole('heading', { level: 2 })).toHaveCount(3)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('draws no subscription price, cycle tabs or upgrade the data cannot serve', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      await expect(page.locator('main [role="tab"]')).toHaveCount(0)
      const body = await page.locator('main').innerText()
      expect(body).not.toMatch(/Upgrade|ترقية|السعر/)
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

test.describe('SettingsHome — phone', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Settings'))

      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(sideways).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
