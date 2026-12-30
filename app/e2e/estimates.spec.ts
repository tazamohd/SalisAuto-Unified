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
    /* The totals come from the estimate the server priced — the subtotal, the
     * VAT and the grand total are what the record carries, and the screen
     * does not re-sum them in the browser. The design bundle's constants
     * (1,345.00 / 201.75 / 1,546.75 SAR) were a one-off drawing, not a
     * figure any record holds, and the screen must never render them. */
    await gotoReady(page, '/workshop-estimate')
    const text = await bodyText(page)
    expect(text).toContain('0.00 SAR')
    expect(text).not.toContain('1,546.75')
    expect(text).not.toContain('1,345.00')
    expect(text).not.toContain('201.75')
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
    /* The screen is «Approvals» — «Approval Inbox» was the name it carried
     * before it grew into the workshop's approval queue. */
    await gotoReady(page, '/approval-inbox')
    const text = await bodyText(page)
    expect(text).toContain('Approvals')
  })
})
