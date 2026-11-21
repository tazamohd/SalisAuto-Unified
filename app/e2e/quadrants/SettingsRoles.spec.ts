import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'

/**
 * SettingsRoles → `RolesPermissions` (`/roles-permissions`), both
 * compositions, in all four quadrants. Named for the canvas board, because
 * that is the name the design-coverage gate looks for.
 *
 * Nothing here is located by a label: every string is translated, so a name
 * matcher that passes in `light-en` matches nothing in either `-ar` quadrant.
 * The role rows are reached through `role="radio"`, which is the same control
 * in both languages.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }

/** The regions of the board this screen deliberately does not draw, in both
 *  languages: the per-role discount ceiling, the save that would persist it,
 *  the analytics suggestion that advises on it, the runtime role creation, and
 *  the board's claim that the owner can do everything — which `PERMS` denies.
 *  Reasoned where the screen is defined; asserted here so a later contributor
 *  adding one has to decide deliberately. */
const NOT_DRAWN =
  /حد الخصم|Discount limit|حفظ التغييرات|اقتراح فقط|Suggestion only|دور جديد|New role|full access|يملك كل الصلاحيات/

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
  await gotoReady(page, '/roles-permissions')
  return { context, page }
}

test.describe('SettingsRoles — desktop', () => {
  test('renders the board’s trail, title and role rail', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

      const rail = page.locator('main aside [role="radiogroup"]')
      await expect(rail).toBeVisible()
      // The whole compiled role set, not the board's sample of seven.
      await expect(rail.locator('[role="radio"]')).toHaveCount(15)
      await expect(rail.locator('[role="radio"][aria-checked="true"]')).toHaveCount(1)
    } finally {
      await context.close()
    }
  })

  test('one role at a time, and the matrix follows the rail', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const rows = page.locator('main aside [role="radio"]')
      const before = await page.locator('table tbody tr').count()
      expect(before).toBeGreaterThan(5)

      await rows.nth(1).click()
      await expect(rows.nth(1)).toHaveAttribute('aria-checked', 'true')
      await expect(page.locator('main aside [role="radio"][aria-checked="true"]')).toHaveCount(1)
      // Switching roles re-reads the same compiled module list, so the table
      // keeps its height and only its marks change.
      await expect(page.locator('table tbody tr')).toHaveCount(before)
    } finally {
      await context.close()
    }
  })

  test('the matrix is a reader: no editable cells and no save', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      await expect(page.locator('table button')).toHaveCount(0)
      await expect(page.locator('table [aria-pressed]')).toHaveCount(0)
    } finally {
      await context.close()
    }
  })

  test('draws no control over something the product decides at build time', async ({
    browser,
  }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const body = await page.locator('main').innerText()
      expect(body).not.toMatch(NOT_DRAWN)
      // No percentage ceiling anywhere — the approval limit that is real is a
      // SAR amount read from the compiled role table.
      expect(body).not.toMatch(/\b(?:5|7|8|10|15)\s?%/)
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

test.describe('SettingsRoles — phone', () => {
  test('stacks the rail under the matrix list and still fits 390', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      // The phone composition drops the table for a row per module; the rail is
      // the same radiogroup, wrapped below it.
      await expect(page.locator('table')).toHaveCount(0)
      await expect(page.locator('main aside [role="radio"]')).toHaveCount(15)

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(1)
    } finally {
      await context.close()
    }
  })

  test('omits the same regions on the phone board', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      const body = await page.locator('main').innerText()
      expect(body).not.toMatch(NOT_DRAWN)
    } finally {
      await context.close()
    }
  })
})
