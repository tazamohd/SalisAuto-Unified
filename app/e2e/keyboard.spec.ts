/** A keyboard-only walk through the operational shell.
 *
 *  Skip link → sidebar group → table row → detail; a modal and the search
 *  palette (⌘K) each trap focus and give it back on Escape. Every step is
 *  something the static gate cannot verify because it depends on what the
 *  browser actually focuses. */
import { test, expect } from '@playwright/test'
import { seedRole, gotoReady } from './helpers'

test.describe('keyboard', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 860, 'desktop project only')
  test.use({ viewport: { width: 1280, height: 800 } })

  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('skip link is the first tab stop and lands in main', async ({ page }) => {
    await gotoReady(page, '/job-cards')
    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', { name: 'Skip to main content' })
    await expect(skip).toBeFocused()
    // It floats over the page: a link-sized box, and the sidebar stays put.
    const box = await skip.boundingBox()
    expect(box!.height).toBeGreaterThanOrEqual(44)
    expect(box!.height).toBeLessThan(60)
    expect((await page.locator('[data-shell-nav="sidebar"]').boundingBox())!.x).toBe(0)
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/#main-content$/)
    await expect(page.locator('#main-content')).toBeFocused()
  })

  test('sidebar groups fold and unfold from the keyboard', async ({ page }) => {
    await gotoReady(page, '/dashboard')
    const group = page.locator('button[aria-controls="nav-group-workshop"]')
    const jobCards = page.locator('#nav-group-workshop').getByRole('link', { name: /Job cards/i })
    await group.focus()
    await expect(group).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Enter')
    await expect(group).toHaveAttribute('aria-expanded', 'false')
    await expect(jobCards).toHaveCount(0)
    await page.keyboard.press('Enter')
    await expect(group).toHaveAttribute('aria-expanded', 'true')
    await expect(jobCards).toBeVisible()
  })

  test('a table row is reachable and Enter opens the record', async ({ page }) => {
    await gotoReady(page, '/job-cards')
    const row = page.getByTestId('data-table-row').first()
    await row.focus()
    await expect(row).toBeFocused()
    await page.keyboard.press('Enter')
    await page.waitForURL('**/job-card-detail**')
  })

  test('a sortable header is a button and announces its sort state', async ({ page }) => {
    await gotoReady(page, '/job-cards')
    const sort = page.locator('[data-testid^="data-table-sort-"]').first()
    await sort.focus()
    await page.keyboard.press('Enter')
    const th = sort.locator('xpath=ancestor::th[1]')
    await expect(th).toHaveAttribute('aria-sort', /ascending|descending/)
  })

  test('the search palette opens on Ctrl+K, traps focus and gives it back on Escape', async ({ page }) => {
    await gotoReady(page, '/dashboard')
    const trigger = page.getByRole('button', { name: /Search job, plate, VIN, customer/ })
    await trigger.focus()
    await page.keyboard.press('Control+k')
    const palette = page.getByRole('dialog', { name: 'Global Search' })
    const field = palette.getByRole('textbox')
    await expect(field).toBeFocused()

    // Tab walks the results and comes round to the field; it never leaves.
    await field.fill('toyota')
    const results = palette.getByRole('option')
    await expect(results.first()).toBeVisible()
    const count = await results.count()
    await page.keyboard.press('Tab')
    await expect(results.first()).toBeFocused()
    for (let i = 0; i < count; i++) await page.keyboard.press('Tab')
    await expect(field).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(results.last()).toBeFocused()

    await page.keyboard.press('Escape')
    await expect(palette).toBeHidden()
    await expect(trigger).toBeFocused()
  })

  test('a dialog returns focus to the control that opened it', async ({ page }) => {
    await gotoReady(page, '/customers')
    const add = page.getByRole('button', { name: /Add Customer/i })
    if ((await add.count()) === 0) test.skip(true, 'role has no create grant on this build')
    await add.focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    // Focus is inside the dialog, and Tab cannot leave it.
    for (let i = 0; i < 12; i++) await page.keyboard.press('Tab')
    const inside = await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))
    expect(inside).toBe(true)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(add).toBeFocused()
  })

  test('every focused control shows a visible ring', async ({ page }) => {
    await gotoReady(page, '/dashboard')
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab')
      const visible = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null
        if (!el || el === document.body) return true
        // A field inside a drawn frame puts the ring on the frame
        // (`focus-within`), so its label counts as well. A transparent
        // outline is not a ring.
        return [el, el.closest('label')].some((node) => {
          if (!node) return false
          const style = getComputedStyle(node)
          const outlined =
            style.outlineStyle !== 'none' &&
            parseFloat(style.outlineWidth) > 0 &&
            !/^(transparent|rgba\(.*, 0\))$/.test(style.outlineColor)
          return outlined || style.boxShadow !== 'none'
        })
      })
      expect(visible).toBe(true)
    }
  })
})
