import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'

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
  return { context, page }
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

test.describe('SettingsTemplates — phone', () => {
  test('owns its chrome: sub-header with a menu opener, one scroller', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      await expect(page.locator('button[aria-label]').filter({ has: page.locator('svg') }).first()).toBeVisible()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(1)
    } finally {
      await context.close()
    }
  })
})
