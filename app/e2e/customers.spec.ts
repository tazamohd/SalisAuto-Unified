import { test, expect } from '@playwright/test'
import { seedRole, gotoReady, bodyText, onMobile } from './helpers'

test.describe('Customer registry', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('customers list loads with customer data', async ({ page }) => {
    await gotoReady(page, '/customers')
    const text = await bodyText(page)
    expect(text).toContain('Customers')
  })

  test('customers list is not blank', async ({ page }) => {
    await gotoReady(page, '/customers')
    const text = await bodyText(page)
    expect(text.trim().length).toBeGreaterThan(50)
  })

  test('customer detail page loads with the account and its service history', async ({ page }) => {
    await gotoReady(page, '/customer-detail')
    const text = await bodyText(page)
    expect(text).toContain('Ahmed Al-Rashid')
    expect(text).toContain('Toyota Camry 2022')
    // Both layouts carry the profile tabs, whose activity tab opens on the
    // customer's job cards (CustomerProfile board).
    expect(text).toContain('Activity')
    expect(text).toContain('A3F8B2C1')
  })

  test('vehicles list loads', async ({ page }, info) => {
    await gotoReady(page, '/vehicles')
    if (onMobile(info)) {
      // The phone board's compact title, under the shell's app bar, carries
      // the title; the subtitle is the desktop composition's.
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Vehicles')
    } else {
      // The Vehicles board's subtitle: only this screen draws it, where the
      // title alone would also match the sidebar.
      expect(await bodyText(page)).toContain('Every vehicle registered with the workshop')
    }
  })

  test('vehicle detail page loads', async ({ page }) => {
    await gotoReady(page, '/vehicle-detail')
    const text = await bodyText(page)
    expect(text).toContain('RUH 4821')
    expect(text).toContain('Service history')
  })
})
