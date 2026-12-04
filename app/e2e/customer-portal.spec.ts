import { test, expect } from '@playwright/test'
import { seedRole, gotoReady, bodyText } from './helpers'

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

    /* "Add Vehicle" is deliberately gone from this screen: the button could
     * only ever navigate to the route it was already on — which is exactly what
     * it did — so the screen points at where a car is actually added instead,
     * and that is what is asserted here rather than the label of a control that
     * did nothing.
     *
     * The sentence asserted used to be "Vehicles are registered by the
     * workshop", and the screen deliberately stopped saying it, because it was
     * not true: `vehicles` grants `customer` `vc` and the server's
     * `selfColumns` writes `customerId` from the principal, so a customer may
     * add their own car and the row is theirs by construction
     * (`CustomerAppGarage.tsx`: "The note used to say the workshop registers
     * every car, which was not true: it refused the one action the customer may
     * take"). The note now names the destination, and so does this. */
    test('customer app garage loads and points at where a car is added', async ({ page }) => {
      await gotoReady(page, '/customer-app/garage')
      const text = await bodyText(page)
      expect(text).toContain('My Garage')
      expect(text).toContain('Add a car in My Vehicles and it appears here.')
      await expect(page.getByRole('link', { name: 'My Vehicles' }).first()).toBeVisible()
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
      /* "Service Tracking", the screen's own title. It used to assert "Active
       * Service", which is the heading of the home screen's section about the
       * job in progress (`CustomerApp.tsx`, `CustomerAppHome`) and has never
       * been rendered by this screen — so the assertion could only pass while
       * the two screens shared wording. */
      expect(text).toContain('Service Tracking')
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

  test('customer approval page loads with real approval lines', async ({ browser }) => {
    const ctx = await browser.newContext()
    await seedRole(ctx, 'owner')
    const page = await ctx.newPage()
    // A real approval link names its estimate; the bare route is the empty
    // link (SAL-12), asserted in customer-estimate-approval.spec.ts.
    await gotoReady(page, '/customer-approval?estimate=EST-0231')
    const text = await bodyText(page)
    expect(text).toContain('EST-0231')
    expect(text).toContain('What we found')
    expect(text).toContain('Authorise the work')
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
    // The tracking screen's own title; "Active Service" belongs to the home
    // screen's in-progress section, which the step above already walked.
    expect(await bodyText(page)).toContain('Service Tracking')

    // The wallet names its missing balance and orders read the customer's
    // own records (BLK-013) — not the old fixture's invented balance and
    // order number.
    await gotoReady(page, '/customer-app/wallet')
    expect(await bodyText(page)).toContain('No wallet balance is shown')

    await gotoReady(page, '/customer-app/orders')
    expect(await bodyText(page)).toContain('Service jobs')
  })
})
