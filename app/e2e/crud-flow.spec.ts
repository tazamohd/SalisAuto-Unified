import { test, expect, type Locator } from '@playwright/test'
import { seedRole, gotoReady, bodyText } from './helpers'

const demoRefusal = /Saving needs the API|demo data|VITE_API_URL/i

async function expectDemoRefusal(dialog: Locator) {
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('alert')).toContainText(demoRefusal)
}

test.describe('Customer CRUD flow', () => {
  test.use({ viewport: { width: 1280, height: 720 } })

  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('customers list loads with seeded data', async ({ page }) => {
    await gotoReady(page, '/customers')
    const text = await bodyText(page)
    expect(text).toContain('Customers')
    expect(text.trim().length).toBeGreaterThan(100)
  })

  test('Add Customer button opens the create modal', async ({ page }) => {
    await gotoReady(page, '/customers')

    const addButton = page.getByRole('button', { name: /Add Customer/i })
    await expect(addButton).toBeVisible()
    await addButton.click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('Add New Customer')
    await expect(dialog.getByRole('textbox', { name: 'Full Name' })).toBeVisible()
    await expect(dialog.getByRole('textbox', { name: 'Phone' })).toBeVisible()
    await expect(dialog.getByRole('textbox', { name: 'Email' })).toBeVisible()
  })

  test('fixture create refuses honestly and inserts no row', async ({ page }) => {
    await gotoReady(page, '/customers')
    await page.getByRole('button', { name: /Add Customer/i }).click()

    const dialog = page.getByRole('dialog', { name: 'Add New Customer' })
    await dialog.getByRole('textbox', { name: 'Full Name' }).fill('Khalid Al-Rashid')
    await dialog.getByRole('textbox', { name: 'Phone' }).fill('+966 55 123 4567')
    await dialog.getByRole('textbox', { name: 'Email' }).fill('khalid@example.com')
    await dialog.getByRole('button', { name: /^Add Customer$/i }).click()

    await expectDemoRefusal(dialog)
    await expect(page.getByText('Customer added', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('table')).not.toContainText('Khalid Al-Rashid')
  })

  test('cancel button dismisses the create modal without saving', async ({ page }) => {
    await gotoReady(page, '/customers')
    await page.getByRole('button', { name: /Add Customer/i }).click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: /Cancel/i }).click()
    await expect(dialog).toBeHidden()
  })

  test('fixture edit uses the demo refusal rather than a missing-id error', async ({ page }) => {
    await gotoReady(page, '/customers')
    await page.getByRole('button', { name: 'Edit Ahmed Al-Rashid', exact: true }).click()

    const dialog = page.getByRole('dialog', { name: 'Edit Customer' })
    await dialog.getByRole('button', { name: /Save Changes/i }).click()

    await expectDemoRefusal(dialog)
    await expect(dialog.getByText(/This record has no id/)).toHaveCount(0)
    await expect(page.getByText('Customer updated', { exact: true })).toHaveCount(0)
  })

  test('fixture delete refuses honestly and keeps the seeded row', async ({ page }) => {
    await gotoReady(page, '/customers')
    await page.getByRole('button', { name: 'Delete Ahmed Al-Rashid', exact: true }).click()

    const dialog = page.getByRole('dialog', { name: /Delete Customer/ })
    await dialog.getByRole('button', { name: /^Delete$/i }).click()

    await expectDemoRefusal(dialog)
    await expect(page.getByText('Customer deleted', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('table')).toContainText('Ahmed Al-Rashid')
  })
})

test.describe('Customer form validation', () => {
  test.use({ viewport: { width: 1280, height: 720 } })

  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('submitting an empty form keeps the modal open and marks invalid fields', async ({ page }) => {
    await gotoReady(page, '/customers')
    await page.getByRole('button', { name: /Add Customer/i }).click()

    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: /^Add Customer$/i }).click()

    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('textbox', { name: 'Full Name' })).toHaveAttribute('aria-invalid', 'true')
    await expect(dialog.getByRole('textbox', { name: 'Phone' })).toHaveAttribute('aria-invalid', 'true')
  })
})
