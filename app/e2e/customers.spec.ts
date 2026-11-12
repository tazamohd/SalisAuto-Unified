import { test, expect } from '@playwright/test'
import { seedRole, gotoReady, bodyText } from './helpers'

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

  test('vehicles list loads', async ({ page }) => {
    await gotoReady(page, '/vehicles')
    const text = await bodyText(page)
    expect(text).toContain('All Vehicles')
  })

  test('vehicle detail page loads', async ({ page }) => {
    await gotoReady(page, '/vehicle-detail')
    const text = await bodyText(page)
    expect(text).toContain('RUH 4821')
    expect(text).toContain('Latest Job Cards')
  })
})
