import { test, expect } from '@playwright/test'
import { seedRole, seedLanguage, gotoReady, bodyText } from './helpers'

test.describe('Insurance Claim (Golden Path 11)', () => {
  test.describe('owner views', () => {
    test.beforeEach(async ({ context }) => {
      await seedRole(context, 'owner')
    })

    test('insurance claims page loads, and says what it is missing', async ({ page }) => {
      await gotoReady(page, '/insurance-claims')
      const text = await bodyText(page)
      expect(text).toContain('Insurance claims')
      expect(text).toContain('Claims')
      // Claims live on the server and a decision cannot be faked: the fixture
      // build says so in the empty state. The wording names the server now,
      // where it used to name the collection the screen would read.
      expect(text).toContain(
        "Insurance claims are kept on the workshop's server, which this build is not connected to.",
      )
    })

    test('insurance reports page loads', async ({ page }) => {
      await gotoReady(page, '/insurance-reports')
      const text = await bodyText(page)
      expect(text).toContain('Insurance Reports')
    })
  })

  test('customer sees insurance in their app', async ({ browser }) => {
    const ctx = await browser.newContext()
    await seedRole(ctx, 'customer')
    const page = await ctx.newPage()
    await gotoReady(page, '/customer-app/insurance')
    const text = await bodyText(page)
    expect(text).toContain('Insurance')
    await ctx.close()
  })

  /* A public page, so no role is seeded — but the language is, because
   * `initialLanguage()` defaults an unseeded session to Arabic and these
   * assertions are in English. */
  test('public insurance info page loads', async ({ page, context }) => {
    await seedLanguage(context, 'en')
    await gotoReady(page, '/public-portal/insurance')
    const text = await bodyText(page)
    expect(text).toContain('Vehicle Insurance')
  })
})

test.describe('Insurance claim lifecycle', () => {
  test('owner views claims → reports → customer sees insurance', async ({ context, page, browser }) => {
    test.setTimeout(90_000)
    await seedRole(context, 'owner')

    await gotoReady(page, '/insurance-claims')
    expect(await bodyText(page)).toContain('Insurance claims')
    expect(await bodyText(page)).toContain(
      "Insurance claims are kept on the workshop's server, which this build is not connected to.",
    )

    await gotoReady(page, '/insurance-reports')
    expect(await bodyText(page)).toContain('Insurance Reports')

    // Switch to customer role
    const customerCtx = await browser.newContext()
    await seedRole(customerCtx, 'customer')
    const customerPage = await customerCtx.newPage()
    await gotoReady(customerPage, '/customer-app/insurance')
    expect(await bodyText(customerPage)).toContain('Insurance')
    await customerCtx.close()
  })
})
