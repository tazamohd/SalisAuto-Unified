import { test, expect } from '@playwright/test'
import { seedRole, gotoReady, bodyText, onMobile, shownReference } from './helpers'

test.describe('Customer Portal (Golden Path 19)', () => {
  test.describe('customer views', () => {
    test.beforeEach(async ({ context }) => {
      await seedRole(context, 'customer')
    })

    test('customer portal dashboard loads with the active job and the garage', async ({ page }) => {
      await gotoReady(page, '/customer-portal')
      const text = await bodyText(page)
      /* The demo customer is Ahmed Al-Rashid, and the active job below is his:
       * `A3F8B2C1` is the Toyota Camry the design's board has in the workshop.
       * They agree on purpose — the login used to be a Khalid who matched no
       * `customers` row, so the portal greeted one person and showed another's
       * car. */
      expect(text).toContain('Ahmed Al-Rashid')
      expect(text).toContain('Active Service')
      expect(text).toContain('A3F8B2C1')
      expect(text).toContain('My Vehicles')
    })

    test('customer portal booking page loads', async ({ page }) => {
      await gotoReady(page, '/customer-portal/booking')
      const text = await bodyText(page)
      expect(text).toContain('Book Appointment')
      expect(text).toContain('Select Vehicle')
    })

    test('customer app home loads with welcome and quick actions', async ({ page }) => {
      await gotoReady(page, '/customer-app/home')
      const text = await bodyText(page)
      expect(text).toContain('Welcome back')
      expect(text).toContain('My Vehicles')
    })

    /* "Add Vehicle" is deliberately gone: `vehicles` grants `customer` `v` and
     * no create, so the button could only ever navigate to the route it was
     * already on — which is exactly what it did. The screen now names who
     * registers a vehicle instead, and this asserts that sentence rather than
     * the label of a control that did nothing. */
    test('customer app garage loads and says who registers a vehicle', async ({ page }) => {
      await gotoReady(page, '/customer-app/garage')
      const text = await bodyText(page)
      expect(text).toContain('My Garage')
      expect(text).toContain('Vehicles are registered by the workshop')
      await expect(page.getByRole('button', { name: 'Add Vehicle' })).toHaveCount(0)
    })

    test('customer app appointments loads', async ({ page }) => {
      await gotoReady(page, '/customer-app/appointments')
      const text = await bodyText(page)
      expect(text).toContain('My Bookings')
      expect(text).toContain('Book Service')
    })

    test('customer app service tracking loads', async ({ page }) => {
      await gotoReady(page, '/customer-app/service-tracking')
      const text = await bodyText(page)
      expect(text).toContain('Active Service')
      expect(text).toContain('Progress')
      /* The timeline is wired to the real job stage (BLK-004): it renders
       * all six real workshop stages from WorkflowStepper.ts, not the old
       * fixture's invented "Vehicle Checked In" wording. "Check-In" is
       * always present as the first rail step regardless of which stage
       * the seeded active job is actually on. */
      expect(text).toContain('Check-In')
    })

    test('customer app wallet names the missing balance instead of inventing one', async ({ page }) => {
      await gotoReady(page, '/customer-app/wallet')
      const text = await bodyText(page)
      /* The wallet holds saved payment tokens only (BLK-013); no stored-value
       * ledger exists, so the old invented "850.00 SAR" balance is replaced by
       * a sentence saying so. */
      expect(text).toContain('Wallet')
      expect(text).toContain('No wallet balance is shown')
      expect(text).not.toMatch(/(?<![\d,.])850\.00 SAR/)
    })

    test('customer app orders has no data source yet', async ({ page }) => {
      await gotoReady(page, '/customer-app/orders')
      const text = await bodyText(page)
      expect(text).toContain('My Orders')
      /* Orders are the customer's own job cards, estimates and invoices
       * (BLK-013); the old invented "ORD-0042" row stays gone. */
      expect(text).toContain('Service jobs')
      expect(text).not.toContain('ORD-0042')
    })

    test('customer app notifications has no data source yet', async ({ page }) => {
      await gotoReady(page, '/customer-app/notifications')
      const text = await bodyText(page)
      expect(text).toContain('Notifications')
      /* The in-app inbox is real (BLK-013) and push is named as not set up;
       * the old invented "Service Update" row stays gone. */
      expect(text).toContain('Push alerts to your phone are not set up yet')
    })

    test('customer app profile loads', async ({ page }) => {
      await gotoReady(page, '/customer-app/profile')
      const text = await bodyText(page)
      expect(text).toContain('Wallet')
      expect(text).toContain('My Orders')
      expect(text).toContain('Logout')
    })
  })

  test('customer approval page loads with real approval lines', async ({ browser }, info) => {
    const ctx = await browser.newContext()
    await seedRole(ctx, 'owner')
    const page = await ctx.newPage()
    // A real approval link names its estimate; the bare route is the empty
    // link (SAL-12), asserted in customer-estimate-approval.spec.ts.
    await gotoReady(page, '/customer-approval?estimate=EST-0231')
    const text = await bodyText(page)
    expect(text).toContain('EST-0231')
    // The phone composition has no "What we found" heading — its line items
    // are a stack of cards — so there the panel is recognised by the state it
    // renders, which with no API in this build is the empty state.
    expect(text).toContain(onMobile(info) ? 'No line items to show' : 'What we found')
    expect(text).toContain('Authorise the work')
    // Which estimate this is, as its own element on either layout.
    await expect(shownReference(page, 'EST-0231')).toBeVisible()
    await ctx.close()
  })

  /* The portal's own way in. "Estimate approvals" lists the estimates the
   * workshop has sent, and each one's button opens the approval for that
   * record. The fixture's sent estimate is EST-0230 — not EST-0231, which the
   * direct link in the test above names — so the portal path is also the proof
   * that the reference follows the record rather than being a fixed value.
   *
   * Seeded as `owner`, like that test: `/customer-approval` is a workshop
   * screen, and a `customer` session is sent to /unauthorized from it. */
  test('portal → estimate approvals → the approval names the estimate the portal listed', async ({
    browser,
  }) => {
    const ctx = await browser.newContext()
    await seedRole(ctx, 'owner')
    const page = await ctx.newPage()
    await gotoReady(page, '/client-portal-approvals')
    // The button carries the reference of the estimate it opens, so the test
    // fails here, loudly, if the fixture's sent estimate ever changes.
    const open = page.getByRole('button', { name: 'Review and approve EST-0230' })
    await expect(open).toBeVisible()
    await open.click()
    await expect(page).toHaveURL(/\/customer-approval\?estimate=/)
    // The approval screen is a lazy chunk. Until it has replaced the list, the
    // list's own reference would satisfy everything asserted below.
    await expect(open).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 1, name: 'Estimate Approval' })).toHaveCount(1)
    await expect(shownReference(page, 'EST-0230')).toBeVisible()
    // The estimate the direct link names is not the one opened here.
    await expect(shownReference(page, 'EST-0231')).toHaveCount(0)
    await expect(page.getByText('Authorise the work')).toBeVisible()
    await ctx.close()
  })
})

test.describe('Customer portal lifecycle', () => {
  test('portal → booking → service tracking → wallet → orders', async ({ context, page }) => {
    test.setTimeout(120_000)
    await seedRole(context, 'customer')

    await gotoReady(page, '/customer-portal')
    expect(await bodyText(page)).toContain('A3F8B2C1')

    await gotoReady(page, '/customer-portal/booking')
    expect(await bodyText(page)).toContain('Book Appointment')

    await gotoReady(page, '/customer-app/home')
    expect(await bodyText(page)).toContain('Welcome back')

    await gotoReady(page, '/customer-app/service-tracking')
    expect(await bodyText(page)).toContain('Active Service')

    // The wallet names its missing balance and orders read the customer's
    // own records (BLK-013) — not the old fixture's invented balance and
    // order number.
    await gotoReady(page, '/customer-app/wallet')
    expect(await bodyText(page)).toContain('No wallet balance is shown')

    await gotoReady(page, '/customer-app/orders')
    expect(await bodyText(page)).toContain('Service jobs')
  })
})
