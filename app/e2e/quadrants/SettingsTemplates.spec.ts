import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'

/**
 * SettingsTemplates → `Templates` (`/templates`), both compositions, in all
 * four quadrants. Named for the canvas board, because that is the name the
 * design-coverage gate looks for.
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
  await gotoReady(page, '/templates')
  return { context, page, lang }
}

test.describe('SettingsTemplates — desktop', () => {
  test('renders the board’s breadcrumb, title and template list', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('main aside')).toBeVisible()
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('at most one template is open at a time', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const rows = page.locator('main aside button[aria-pressed]')
      const count = await rows.count()
      await expect(page.locator('main aside button[aria-pressed="true"]')).toHaveCount(count > 0 ? 1 : 0)
      if (count > 1) {
        await rows.nth(1).click()
        await expect(rows.nth(1)).toHaveAttribute('aria-pressed', 'true')
        await expect(page.locator('main aside button[aria-pressed="true"]')).toHaveCount(1)
      }
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('draws no WhatsApp approval control the data cannot serve', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const body = await page.locator('main').innerText()
      expect(body).not.toMatch(/Submit for approval|إرسال للاعتماد/)
      expect(body).not.toMatch(/\/\s?1024/)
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

test.describe('SettingsTemplates — phone', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Message templates'))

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
