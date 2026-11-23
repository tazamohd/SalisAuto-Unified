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

  test('invoice create opens empty and recomputes total as lines change', async ({ browser }) => {
    const ctx = await browser.newContext()
    await seedRole(ctx, 'accountant')
    const page = await ctx.newPage()
    await gotoReady(page, '/invoice-create')
    // Live-audit C1: a new invoice starts with one empty line — never the
    // design bundle's seven demo lines (2,116 SAR of them).
    const before = await bodyText(page)
    expect(before).not.toContain('Brake Pads (Front) — Repair')
    expect(before).not.toMatch(/(?<![\d,.])2,116\.00 SAR/)

    await page.getByRole('textbox', { name: 'Unit Price' }).first().fill('310')
    expect(await bodyText(page)).toContain('356.50 SAR')
    await page.getByRole('button', { name: /Remove/ }).first().click()
    expect(await bodyText(page)).not.toMatch(/(?<![\d,.])356\.50 SAR/)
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
