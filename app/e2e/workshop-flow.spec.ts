import { test, expect } from '@playwright/test'
import { seedRole, gotoReady, bodyText } from './helpers'

test.describe('Workshop golden path', () => {
  // Workshop forms and table interactions need the desktop layout
  test.use({ viewport: { width: 1280, height: 720 } })

  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('navigate to Job Cards and see the list', async ({ page }) => {
    await gotoReady(page, '/job-cards')
    const text = await bodyText(page)
    expect(text).toContain('Job Cards')
    // The list should have seeded data
    expect(text.length).toBeGreaterThan(50)
  })

  test('open New Job Card modal and see form fields', async ({ page }) => {
    await gotoReady(page, '/job-cards')

    // Click the "New Job Card" button
    const newButton = page.getByRole('button', { name: /New Job Card/i })
    await expect(newButton).toBeVisible()
    await newButton.click()

    // Modal should appear with the form
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    // The modal title should say "New Job Card"
    await expect(dialog).toContainText('New Job Card')

    // Form fields should be present
    // "Customer *" — not the "Customer Authorization" label further down.
    await expect(dialog.locator('label', { hasText: /^Customer\s*\*?$/ })).toBeVisible()
    await expect(dialog.locator('label:has-text("Brand")')).toBeVisible()
    await expect(dialog.locator('label:has-text("Model Year")')).toBeVisible()
    await expect(dialog.locator('label:has-text("Odometer")')).toBeVisible()
    await expect(dialog.locator('label:has-text("Service")')).toBeVisible()
    await expect(dialog.locator('label:has-text("Priority")')).toBeVisible()
  })

  test('fill New Job Card form fields', async ({ page }) => {
    await gotoReady(page, '/job-cards')

    const newButton = page.getByRole('button', { name: /New Job Card/i })
    await newButton.click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    // Fill in the customer name
    const customerField = dialog.locator('input[name="customerName"]')
    await customerField.fill('Test Customer')
    await expect(customerField).toHaveValue('Test Customer')

    // Fill in the vehicle, in parts: the brand picker keeps a native select
    // behind the visual control, which is the test (and no-JS) path.
    const brandSelect = dialog.locator('select[name="vehicleBrand"]')
    await brandSelect.selectOption('toyota')
    await expect(brandSelect).toHaveValue('toyota')
    const seriesField = dialog.locator('input[name="vehicleSeries"]')
    await seriesField.fill('Camry')
    await expect(seriesField).toHaveValue('Camry')
    await dialog.locator('select[name="vehicleYear"]').selectOption('2024')
    const odometerField = dialog.locator('input[name="odometerKm"]')
    await odometerField.fill('48100')
    await expect(odometerField).toHaveValue('48100')

    // Select a service type
    const serviceSelect = dialog.locator('select[name="service"]')
    await serviceSelect.selectOption('repair')

    // Select priority
    const prioritySelect = dialog.locator('select[name="priority"]')
    await prioritySelect.selectOption('high')

    // Cancel the form
    const cancelButton = dialog.getByRole('button', { name: /Cancel/i })
    await cancelButton.click()
  })

  test('navigate from job cards list to job detail', async ({ page }) => {
    await gotoReady(page, '/job-cards')
    const text = await bodyText(page)
    expect(text).toContain('Job Cards')

    // Click on a job card row in the table to navigate to detail
    const firstRow = page.locator('tbody tr').first()
    const rowCount = await firstRow.count()
    if (rowCount > 0) {
      await firstRow.click()
      // Should navigate to job detail
      await page.waitForURL('**/job-card-detail**')
      // The shell alone is more than 100 characters, so waiting on body length
      // read the page while it still said «Loading job card...». Wait for the
      // detail's own Activity section instead.
      await expect(page.getByRole('heading', { name: 'Activity', exact: true })).toBeVisible()
    }
  })

  test('workshop full lifecycle renders each stage', async ({ page }) => {
    test.setTimeout(60_000)

    // Check-in
    await gotoReady(page, '/workshop-check-in')
    expect(await bodyText(page)).toContain('Vehicle Check-In')

    // Inspection
    await gotoReady(page, '/workshop-inspection')
    expect(await bodyText(page)).toContain('Multi-point inspection')

    // Estimate
    await gotoReady(page, '/workshop-estimate')
    const estimateText = await bodyText(page)
    expect(estimateText).toContain('Cost Estimate')
    // Estimate should show computed totals
    expect(estimateText).toContain('SAR')

    // QC
    await gotoReady(page, '/workshop-qc')
    expect(await bodyText(page)).toContain('Quality Check')

    // Signature
    await gotoReady(page, '/workshop-signature')
    expect(await bodyText(page)).toContain('Customer Signature')

    // Delivery
    await gotoReady(page, '/workshop-delivery')
    expect(await bodyText(page)).toContain('Vehicle Delivery')
  })

  test('technician cannot approve QC (segregation of duties)', async ({ browser }) => {
    const ctx = await browser.newContext()
    await seedRole(ctx, 'technician')
    const page = await ctx.newPage()
    await gotoReady(page, '/workshop-qc')
    const approve = page.getByRole('button', { name: /Approve QC/ })
    await expect(approve).toBeDisabled()
    await ctx.close()
  })

  test('estimate totals come from the linked estimate, never from design fixtures', async ({ page }) => {
    await gotoReady(page, '/workshop-estimate')
    // The subtotal, VAT and grand total are the server's figures for the
    // estimate linked to the job card (§5b); the browser does not re-sum
    // money. The fixture build links no estimate to a job card, so both line
    // tables say so and every total is zero — not the design board's sample
    // figures.
    await expect(page.getByText('No estimate is linked to this job card yet.').first()).toBeVisible()
    const text = await bodyText(page)
    expect(text).toMatch(/Subtotal\s+0\.00 SAR/)
    expect(text).toMatch(/VAT \(15%\)\s+0\.00 SAR/)
    expect(text).toMatch(/Grand Total\s+0\.00 SAR/)
    expect(text).not.toContain('1,345.00 SAR')
  })
})
