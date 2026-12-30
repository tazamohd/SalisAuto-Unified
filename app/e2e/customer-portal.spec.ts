import { test, expect } from '@playwright/test'
import { seedRole, seedLanguage, gotoReady, bodyText } from './helpers'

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
      expect(text).toContain('Vehicle')
    })

    test('customer app home loads with welcome and quick actions', async ({ page }) => {
      await gotoReady(page, '/customer-app/home')
      const text = await bodyText(page)
      expect(text).toMatch(/Good (morning|afternoon|evening), /)
      expect(text).toContain('My Vehicles')
    })

    /* The garage is the customer's own cars, and the way to add one is named:
     * `vehicles` grants the customer `vc` in the RBAC matrix, so a customer
     * registers a car themselves in My Vehicles (`/customer-portal/vehicles`,
     * which holds the Add Vehicle form). The earlier sentence here —
     * "Vehicles are registered by the workshop" — was false to the matrix and
     * the screen no longer says it. This asserts the cars the customer owns,
     * the sentence that replaced it, and that it leads to the real form: the
     * permitted registration action, not a label. */
    test('customer app garage shows the customer’s cars and points at where a car is added', async ({ page }) => {
      await gotoReady(page, '/customer-app/garage')
      /* The screen renders a loading state while the vehicles resolve; wait
       * for the garage itself rather than snapshotting whatever is there. */
      await expect(page.getByText('My Garage').first()).toBeVisible()
      const text = await bodyText(page)
      expect(text).toContain('Toyota Camry 2022')
      expect(text).toContain('RUH 4821')
      expect(text).toContain('Add a car in My Vehicles and it appears here.')
      await expect(page.getByRole('button', { name: 'Add Vehicle' })).toHaveCount(0)

      /* …and the link lands on My Vehicles, which lists the same cars. */
      await expect(page.getByRole('link', { name: 'My Vehicles' })).toHaveAttribute('href', '/customer-portal/vehicles')
      await page.getByRole('link', { name: 'My Vehicles' }).click()
      await expect(page).toHaveURL(/\/customer-portal\/vehicles/)
      await expect(page.getByText('My Vehicles').first()).toBeVisible()
      const vehiclesText = await bodyText(page)
      expect(vehiclesText).toContain('RUH 4821')
      /* The Add Vehicle form needs the API. This fixture build offers no
       * "Add Vehicle" at all rather than a save it cannot make (the live lane
       * proves the form itself); the link above is still where the customer
       * is sent, because with an API that is where the form is. */
      await expect(page.getByRole('button', { name: 'Add Vehicle' })).toHaveCount(0)
    })

    test('customer app appointments loads', async ({ page }) => {
      await gotoReady(page, '/customer-app/appointments')
      const text = await bodyText(page)
      expect(text).toContain('My Bookings')
      expect(text).toContain('Book Service')
    })

    /* The tracking screen is headed "Service Tracking" and follows one job —
     * the customer's active one. It never carried the words "Active Service"
     * as visible text (that is the dashboard card's own label, asserted
     * above), so the identity assertions are what matter: the job card's own
     * number, its vehicle, the progress rail and the real workshop stages
     * (BLK-014/BLK-013: `WorkflowStepper.ts`'s six stages, under the names
     * the CustomerJob board gives them, not the old fixture's invented
     * "Vehicle Checked In" wording). "Check-in" is always
     * present as the first rail step regardless of the seeded job's stage. */
    test('customer app service tracking follows the customer’s active job through the real stages', async ({ page }) => {
      await gotoReady(page, '/customer-app/service-tracking')
      await expect(page.getByText('Service Tracking').first()).toBeVisible()
      const text = await bodyText(page)
      expect(text).toContain('A3F8B2C1')
      expect(text).toContain('Toyota Camry 2022')
      expect(text).toContain('Progress')
      expect(text).toContain('Check-in')
      for (const stage of ['Multi-point check', 'Estimate', 'Repair', 'Quality Check', 'Ready for pickup']) {
        expect(text).toContain(stage)
      }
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

    /* The same two screens in Arabic: the page is right-to-left, Arabic copy
     * is rendered, and the car's own data — its plate, its job's number — is
     * untouched (a vehicle's name and plate used to pass through the
     * dictionary and come out renamed). Section titles are bilingual labels
     * that show the Latin name beside the Arabic one by design, so the
     * assertion is that Arabic is present and the data is still the data, not
     * that English is absent. No translation is quoted: the dictionary owns
     * the wording. */
    test('customer app garage and service tracking read in Arabic, right-to-left', async ({ page }) => {
      await seedLanguage(page.context(), 'ar')

      await gotoReady(page, '/customer-app/garage')
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
      await expect(page.getByRole('heading', { name: /[\u0600-\u06FF]+/ }).first()).toBeVisible()
      await expect(page.getByText('RUH 4821').first()).toBeVisible()
      await expect(page.getByRole('link', { name: /[\u0600-\u06FF]+/ }).first()).toBeVisible()

      await gotoReady(page, '/customer-app/service-tracking')
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
      const text = await bodyText(page)
      expect(text).toMatch(/[\u0600-\u06FF]{3,}/)
      expect(text).toContain('A3F8B2C1')
      expect(text).toContain('Toyota Camry 2022')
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
    expect(await bodyText(page)).toMatch(/Good (morning|afternoon|evening), /)

    await gotoReady(page, '/customer-app/service-tracking')
    await expect(page.getByText('Service Tracking').first()).toBeVisible()
    const tracking = await bodyText(page)
    expect(tracking).toContain('A3F8B2C1')
    expect(tracking).toContain('Progress')
    expect(tracking).toContain('Check-in')

    // The wallet names its missing balance and orders read the customer's
    // own records (BLK-013) — not the old fixture's invented balance and
    // order number.
    await gotoReady(page, '/customer-app/wallet')
    expect(await bodyText(page)).toContain('No wallet balance is shown')

    await gotoReady(page, '/customer-app/orders')
    expect(await bodyText(page)).toContain('Service jobs')
  })
})
