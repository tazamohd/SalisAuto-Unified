import { test, expect, type Locator, type Page } from '@playwright/test'
import { gotoReady, seedRole } from './helpers'

const demoRefusal = /Saving needs the API|demo data|VITE_API_URL/i

async function expectVisibleDemoRefusal(scope: Locator) {
  await expect(scope.getByRole('alert')).toContainText(demoRefusal)
}

async function openTemplateDialog(page: Page) {
  await gotoReady(page, '/templates')
  await page.getByRole('button', { name: 'New template' }).click()
  return page.getByRole('dialog', { name: 'New template' })
}

test.describe('SAL Batch 1 — fixture write integrity', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('SAL-01-fixture-create-is-honest-and-never-crashes', async ({ page }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (error) => pageErrors.push(error.message))

    const dialog = await openTemplateDialog(page)
    await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill('QA template without placeholders')
    await dialog.getByRole('textbox', { name: 'Template text' }).fill('Plain template body')
    await dialog.getByRole('button', { name: 'Create template', exact: true }).click()

    await expectVisibleDemoRefusal(dialog)
    await expect(page.getByText('Template created', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Templates', exact: true })).toBeVisible()
    expect(pageErrors).toEqual([])
  })

  test('SAL-02-lead-create-never-combines-success-and-pageerror', async ({ page }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (error) => pageErrors.push(error.message))

    await gotoReady(page, '/lead-pipeline')
    await page.getByRole('button', { name: 'New Lead' }).click()
    const dialog = page.getByRole('dialog', { name: 'New Lead' })
    await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill('QA Lead')
    await dialog.getByRole('textbox', { name: 'Company' }).fill('QA Motors')
    await dialog.getByRole('button', { name: 'Add Lead', exact: true }).click()

    await expectVisibleDemoRefusal(dialog)
    await expect(page.getByText('Lead added', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Lead Pipeline' })).toBeVisible()
    expect(pageErrors).toEqual([])
  })

  test('SAL-03-fixture-conversion-has-visible-refusal-and-no-state-change', async ({ page }) => {
    await gotoReady(page, '/lead-detail?name=Tariq%20Al-Dosari')
    await expect(page.getByRole('heading', { name: 'Tariq Al-Dosari' })).toBeVisible()
    await page.getByRole('button', { name: 'Convert to Opportunity' }).click()

    const dialog = page.getByRole('dialog', { name: 'Convert to Opportunity' })
    await dialog.getByRole('button', { name: 'Convert', exact: true }).click()

    await expectVisibleDemoRefusal(dialog)
    await expect(page).toHaveURL(/\/lead-detail\?name=Tariq/)
    await expect(page.getByText('Lead converted', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Convert to Opportunity' })).toBeVisible()
  })

  test('SAL-04-fixture-feedback-refusal-never-claims-recorded', async ({ page }) => {
    await gotoReady(page, '/customer-feedback')
    const rating = page
      .getByRole('radiogroup', { name: 'Overall rating' })
      .getByRole('radio', { name: '5 stars' })
    await rating.click()
    await page.getByRole('button', { name: 'Submit Feedback' }).click()

    await expectVisibleDemoRefusal(page.getByRole('main'))
    await expect(page.getByText('Thank you for your feedback', { exact: true })).toHaveCount(0)
    await expect(page.getByText(/Your rating has been recorded/)).toHaveCount(0)

    await page.reload()
    await expect(
      page.getByRole('radiogroup', { name: 'Overall rating' }).getByRole('radio', { name: '5 stars' }),
    ).toHaveAttribute('aria-checked', 'false')
  })

  test('SAL-05-seeded-fixture-edit-uses-demo-boundary-copy', async ({ page }) => {
    await gotoReady(page, '/customers')
    await page.getByRole('button', { name: 'Edit Ahmed Al-Rashid', exact: true }).click()
    const customerDialog = page.getByRole('dialog', { name: 'Edit Customer' })
    await customerDialog.getByRole('button', { name: 'Save Changes', exact: true }).click()
    await expectVisibleDemoRefusal(customerDialog)
    await expect(customerDialog.getByText(/This record has no id/)).toHaveCount(0)

    /* The desktop register has row actions; the phone register opens the
     * vehicle profile. The detail screen exposes the same edit form on both. */
    await gotoReady(page, '/vehicle-detail?id=RUH%204821')
    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    const vehicleDialog = page.getByRole('dialog', { name: 'Edit Vehicle' })
    await vehicleDialog.getByRole('button', { name: 'Save Changes', exact: true }).click()
    await expectVisibleDemoRefusal(vehicleDialog)
    await expect(vehicleDialog.getByText(/This record has no id/)).toHaveCount(0)
  })

  test('SAL-06-fixture-create-policy-is-consistent-for-customer-and-vehicle', async ({ page }) => {
    await gotoReady(page, '/customers')
    await page.getByRole('button', { name: 'Add Customer', exact: true }).click()
    const customerDialog = page.getByRole('dialog', { name: 'Add New Customer' })
    await customerDialog.getByRole('textbox', { name: 'Full Name' }).fill('QA Refused Customer')
    await customerDialog.getByRole('textbox', { name: 'Phone' }).fill('+966 50 123 4567')
    await customerDialog.getByRole('button', { name: 'Add Customer', exact: true }).click()
    await expectVisibleDemoRefusal(customerDialog)
    await expect(page.getByText('Customer added', { exact: true })).toHaveCount(0)

    await gotoReady(page, '/vehicles')
    await page.getByRole('button', { name: 'Add New Vehicle', exact: true }).click()
    const vehicleDialog = page.getByRole('dialog', { name: 'Add New Vehicle' })
    await vehicleDialog.getByRole('textbox', { name: 'Plate' }).fill('KSA 0001')
    await vehicleDialog.getByRole('textbox', { name: 'Make & Model' }).fill('Toyota Camry 2022')
    await vehicleDialog.locator('select[name=ownerRef]').selectOption({ index: 1 })
    await vehicleDialog.getByRole('button', { name: 'Add Vehicle', exact: true }).click()
    await expectVisibleDemoRefusal(vehicleDialog)
    await expect(page.getByText('Vehicle added', { exact: true })).toHaveCount(0)

    await page.reload()
    await expect(page.getByRole('heading', { name: 'Vehicles', exact: true })).toBeVisible()
    await expect(page.getByText('KSA 0001', { exact: true })).toHaveCount(0)
  })
})
