import { test, expect } from '@playwright/test'
import { seedRole, gotoReady, bodyText } from './helpers'

test.describe('Inventory and parts', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('inventory page loads', async ({ page }) => {
    await gotoReady(page, '/inventory')
    // The desktop board titles the page «Inventory & Parts»; the phone board's
    // sub-header says «Inventory» (Inventory.tsx, MobileSubHeader). Both are
    // the page's one h1. The phone layout is `useIsMobile()`, max-width 860px.
    const phone = (page.viewportSize()?.width ?? 1280) <= 860
    await expect(
      page.getByRole('heading', { level: 1, name: phone ? 'Inventory' : 'Inventory & Parts', exact: true }),
    ).toBeVisible()
  })

  test('parts network dashboard loads', async ({ page }) => {
    await gotoReady(page, '/parts-network')
    const text = await bodyText(page)
    expect(text).toContain('Parts Network')
  })

  test('parts network requests page loads', async ({ page }) => {
    await gotoReady(page, '/parts-network/requests')
    const text = await bodyText(page)
    expect(text).toContain('My Requests')
  })

  test('parts network quotations loads and shows its empty state', async ({ page }) => {
    await gotoReady(page, '/parts-network/quotations')
    await expect(page.getByRole('heading', { level: 1, name: 'Supplier quotes', exact: true })).toBeVisible()

    // The fixture build holds no network quotations on purpose (mock.ts: a
    // literal seed would break the seed-coherence check), so the screen says
    // there are none rather than drawing supplier rows. Ranking the quotes by
    // price, deadline and rating is covered against seeded rows in
    // tests/component/parts-network.test.tsx.
    const text = await bodyText(page)
    expect(text).toContain('No quotations yet')
    expect(text).toContain('Quotes appear here once a member answers one of your requests.')
  })

  test('parts network orders loads', async ({ page }) => {
    await gotoReady(page, '/parts-network/orders')
    const text = await bodyText(page)
    expect(text).toContain('Orders')
  })

  test('purchase order detail loads', async ({ page }) => {
    await gotoReady(page, '/purchase-order')
    const text = await bodyText(page)
    // Stage three of the parts flow; the phone sub-header reads the same
    // title, with «3 of 4» beneath it.
    await expect(page.getByRole('heading', { level: 1, name: 'Purchase order', exact: true })).toBeVisible()
    expect(text).toContain('The order number is assigned by the server when the order is saved.')
    // The fixture build has no procurement records, and the screen says so
    // where approving and receiving would be instead of pretending.
    expect(text).toContain('This build is reading design fixtures, which hold none')
  })

  test('inventory reports loads', async ({ page }) => {
    await gotoReady(page, '/inventory-reports')
    const text = await bodyText(page)
    expect(text).toContain('Inventory Reports')
    expect(text).toContain('Stock Value')
  })
})
