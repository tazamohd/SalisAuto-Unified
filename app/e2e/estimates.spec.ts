import { test, expect } from '@playwright/test'
import { seedRole, gotoReady, bodyText } from './helpers'

test.describe('Estimates', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('estimates list loads', async ({ page }) => {
    await gotoReady(page, '/estimates')
    const text = await bodyText(page)
    expect(text).toContain('Estimates')
  })

  test('estimate detail loads with reference number', async ({ page }) => {
    await gotoReady(page, '/estimate-detail')
    const text = await bodyText(page)
    expect(text).toContain('EST-0231')
  })

  test('workshop estimate shows computed totals', async ({ page }) => {
    /* The first fixture job card has no estimate behind it, so the totals
     * are the computed zero of no lines — never the design board's priced
     * fixture (1,345.00 / 201.75 / 1,546.75), which the no-fake-data rule
     * took off the screen. */
    await gotoReady(page, '/workshop-estimate')
    const text = await bodyText(page)
    expect(text).toContain('No estimate is linked to this job card yet.')
    expect(text).toContain('Subtotal')
    expect(text).toContain('VAT (15%)')
    expect(text).toContain('0.00 SAR')
    expect(text).not.toMatch(/1,345\.00|201\.75|1,546\.75/)
  })

  test('customer approval without an estimate says the link is empty', async ({ page }) => {
    /* SAL-12: a link with no estimate behind it has nothing to approve, so
     * the page says so — it does not fill the gap with the design bundle's
     * generic recommended work. */
    await gotoReady(page, '/customer-approval')
    const text = await bodyText(page)
    expect(text).toContain('No estimate attached')
    expect(text).not.toContain('What we found')
  })

  test('customer approval with an estimate shows that estimate', async ({ page }) => {
    await gotoReady(page, '/customer-approval?estimate=EST-0231')
    const text = await bodyText(page)
    expect(text).toContain('EST-0231')
    expect(text).toContain('What we found')
  })

  test('approval inbox loads', async ({ page }) => {
    await gotoReady(page, '/approval-inbox')
    const text = await bodyText(page)
    // The inbox is titled «Approvals» on the workshop-flow board.
    expect(text).toContain('Approvals')
  })
})
