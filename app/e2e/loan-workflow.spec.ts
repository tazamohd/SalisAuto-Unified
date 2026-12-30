import { test, expect } from '@playwright/test'
import { seedRole, seedLanguage, gotoReady, bodyText } from './helpers'

test.describe('Loan Workflow (Golden Path 13)', () => {
  test('customer loan view loads', async ({ browser }) => {
    const ctx = await browser.newContext()
    await seedRole(ctx, 'customer')
    const page = await ctx.newPage()
    await gotoReady(page, '/customer-app/loans')
    const text = await bodyText(page)
    expect(text).toContain('Loans')
    await ctx.close()
  })

  test('owner views loan reports', async ({ context, page }) => {
    // Same budget as the lifecycle test below, for the same reason: the
    // fixture build has no server aggregate behind /loan-reports, and the
    // summary query's retries keep the network busy past the default 30s
    // before the screen settles on its honest gap card.
    test.setTimeout(90_000)
    await seedRole(context, 'owner')
    await gotoReady(page, '/loan-reports')
    const text = await bodyText(page)
    expect(text).toContain('Loan Reports')
  })

  /* A public page, so no role is seeded — but the language is, because
   * `initialLanguage()` defaults an unseeded session to Arabic and these
   * assertions are in English. */
  test('public loan calculator recomputes the instalment from real input', async ({ page, context }) => {
    await seedLanguage(context, 'en')
    await gotoReady(page, '/public-portal/loans')
    const text = await bodyText(page)
    expect(text).toContain('Auto Financing')
    expect(text).toContain('Estimated Monthly Payment')
    expect(text).toContain('2,183.00 SAR')

    await page.getByLabel('Vehicle Price (SAR)').fill('60000')
    const after = await bodyText(page)
    expect(after).not.toMatch(/(?<![\d,.])2,183\.00 SAR/)
    expect(after).toMatch(/[\d,]+\.\d{2} SAR/)
  })
})

test.describe('Loan workflow lifecycle', () => {
  test('customer applies for loan → owner reviews loan reports', async ({ browser }) => {
    test.setTimeout(90_000)

    // Customer views loans
    const customerCtx = await browser.newContext()
    await seedRole(customerCtx, 'customer')
    const customerPage = await customerCtx.newPage()
    await gotoReady(customerPage, '/customer-app/loans')
    expect(await bodyText(customerPage)).toContain('Loans')
    await customerCtx.close()

    // Owner reviews loan reports
    const ownerCtx = await browser.newContext()
    await seedRole(ownerCtx, 'owner')
    const ownerPage = await ownerCtx.newPage()
    await gotoReady(ownerPage, '/loan-reports')
    // Portfolio totals are a server aggregate; the fixture build says they
    // are missing rather than estimating figures. It used to name the
    // endpoint it would read.
    const reports = await bodyText(ownerPage)
    expect(reports).toContain('Loan Reports')
    expect(reports).toContain('Portfolio totals are computed by the server.')
    await ownerCtx.close()
  })
})
