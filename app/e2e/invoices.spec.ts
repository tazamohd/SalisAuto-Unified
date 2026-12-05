import { test, expect } from '@playwright/test'
import { seedRole, gotoReady, bodyText } from './helpers'

test.describe('Invoices and finance', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('invoices list loads', async ({ page }) => {
    await gotoReady(page, '/invoices')
    const text = await bodyText(page)
    expect(text).toContain('Invoices')
  })

  test('invoice detail loads with line items', async ({ page }) => {
    await gotoReady(page, '/invoice-detail')
    const text = await bodyText(page)
    expect(text).toContain('Line items')
  })

  test('invoice create starts empty and prices only what is typed', async ({ browser }) => {
    const ctx = await browser.newContext()
    await seedRole(ctx, 'accountant')
    const page = await ctx.newPage()
    await gotoReady(page, '/invoice-create')
    // P0-3 (C1): a new invoice opens with one empty line and no demo rows —
    // 0.00 SAR, nothing priced, nothing to remove by accident.
    const before = await bodyText(page)
    expect(before).toMatch(/(?<![\d,.])0\.00 SAR/)
    expect(before).not.toContain('Brake Pads')

    await page.getByLabel('Description').first().fill('Brake pads (front)')
    await page.getByLabel('Unit Price').first().fill('310')
    const typed = await bodyText(page)
    expect(typed).toContain('310.00 SAR')
    expect(typed).toContain('356.50 SAR')

    await page.getByRole('button', { name: /^Remove/ }).first().click()
    expect(await bodyText(page)).toMatch(/(?<![\d,.])0\.00 SAR/)
    await ctx.close()
  })

  test('payments screen loads', async ({ page }) => {
    await gotoReady(page, '/payments')
    const text = await bodyText(page)
    expect(text).toContain('Outstanding')
  })

  test('invoice preview renders', async ({ page }) => {
    await gotoReady(page, '/invoice-preview')
    const text = await bodyText(page)
    expect(text).toContain('Tax invoice')
    expect(text).toContain('INV-2026-0142')
  })
})
