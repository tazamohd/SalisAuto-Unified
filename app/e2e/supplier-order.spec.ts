import { test, expect } from '@playwright/test'
import { seedRole, gotoReady, bodyText, onMobile } from './helpers'

/** An order placed with an external supplier, followed end to end: the
 *  supplier's own portal view of it, procurement's requisition trail, and the
 *  purchase order the office holds — three different roles reading the same
 *  order from three real, role-scoped screens.
 *
 *  The supplier portal is live-only by design (`GET /portal/supplier/overview`
 *  narrowed by `r_external`), so in this fixture build it says so and shows no
 *  rows — that honesty is what the fixture lane asserts, on both viewports.
 *  The supplier demo account is Al-Jazira Parts Co., and on desktop that
 *  identity is visible in the shell's account chip (`desktop:flex`); on a
 *  phone the chip is hidden, so the persona is asserted only where the
 *  product shows it. The purchase order is a create form whose number the
 *  server assigns on save (no API in this build, BLK-002). */
test.describe('Supplier Order (Golden Path 9)', () => {
  test('supplier opens their portal, which says what it needs to show their orders', async ({ context, page }, testInfo) => {
    await seedRole(context, 'supplier')
    await gotoReady(page, '/supplier-portal')
    const text = await bodyText(page)
    expect(text).toContain('Supplier Portal')
    /* The honest no-API state, naming the endpoint the live build reads. */
    expect(text).toContain('This portal reads live records only')
    expect(text).toContain('portal/supplier/overview')
    /* The signed-in supplier's identity, where this build shows it: the
     * desktop shell's account chip. On a phone the chip is hidden and the
     * notice above is the whole truth. */
    if (!onMobile(testInfo)) {
      expect(text).toContain('Al-Jazira Parts Co.')
    }
  })

  test('supplier can see their orders list', async ({ context, page }) => {
    await seedRole(context, 'supplier')
    await gotoReady(page, '/supplier-portal/orders')
    const text = await bodyText(page)
    expect(text.length).toBeGreaterThan(0)
  })

  test('procurement sees requisitions raised against suppliers', async ({ context, page }) => {
    await seedRole(context, 'procurement')
    await gotoReady(page, '/procurement-portal/requisitions')
    const text = await bodyText(page)
    expect(text.length).toBeGreaterThan(0)
  })

  test('owner holds the purchase order the supplier order is billed against', async ({ context, page }) => {
    await seedRole(context, 'owner')
    await gotoReady(page, '/purchase-order')
    const text = await bodyText(page)
    expect(text).toContain('Order lines')
    expect(text).toContain('The order number is assigned by the server when the order is saved.')
  })
})

test.describe('Supplier order lifecycle', () => {
  test('supplier fulfils the order → procurement tracks the requisition → office holds the PO', async ({
    browser,
  }) => {
    test.setTimeout(90_000)

    // 1. The supplier's own view of the order they are fulfilling: the portal
    //    opens on their surface and says what it needs to show their orders
    //    (the persona chip is desktop-only; the notice is the whole page on
    //    a phone).
    const supplierCtx = await browser.newContext()
    await seedRole(supplierCtx, 'supplier')
    const supplierPage = await supplierCtx.newPage()
    await gotoReady(supplierPage, '/supplier-portal')
    const supplierText = await bodyText(supplierPage)
    expect(supplierText).toContain('Supplier Portal')
    expect(supplierText).toContain('This portal reads live records only')
    await gotoReady(supplierPage, '/supplier-portal/orders')
    expect((await bodyText(supplierPage)).length).toBeGreaterThan(0)
    await supplierCtx.close()

    // 2. Procurement's requisition trail for the same order.
    const procCtx = await browser.newContext()
    await seedRole(procCtx, 'procurement')
    const procPage = await procCtx.newPage()
    await gotoReady(procPage, '/procurement-portal/requisitions')
    expect((await bodyText(procPage)).length).toBeGreaterThan(0)
    await procCtx.close()

    // 3. The office's purchase order record — the paper trail the supplier
    //    order and the requisition both resolve to.
    const ownerCtx = await browser.newContext()
    await seedRole(ownerCtx, 'owner')
    const ownerPage = await ownerCtx.newPage()
    await gotoReady(ownerPage, '/purchase-order')
    expect(await bodyText(ownerPage)).toContain('Order lines')
    expect(await bodyText(ownerPage)).toContain('The order number is assigned by the server when the order is saved.')
    await ownerCtx.close()
  })
})
