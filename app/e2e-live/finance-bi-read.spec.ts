import { expect, test } from '@playwright/test'
import { signInLive } from './helpers'

/** The read-only pack-AA screens against the real API (BLK-013 wave 2). Each
 *  must load its server aggregate and render it — the period note or the
 *  server-totals note — without an error state, as the owner, who holds every
 *  module they are gated on (accounting, execreports, crm, hr). */

const english = () => localStorage.setItem('salis-lang', 'en')

const SCREENS: [string, string][] = [
  ['/assets-management', 'GET /accounting/reports/trial-balance'],
  ['/liabilities-management', 'GET /accounting/reports/trial-balance'],
  ['/capital-management', 'GET /accounting/reports/statements'],
  ['/loss-account', 'GET /accounting/reports/statements'],
  ['/partners-current-account', 'GET /accounting/reports/account-activity?type=Equity'],
  ['/cash-flow-statement', 'GET /accounting/reports/cash-flow'],
  ['/business-intelligence', 'GET /bi/reports/overview'],
  ['/business-intelligence-dashboard', 'GET /bi/reports/overview'],
  ['/business-heatmaps', 'GET /bi/reports/heatmap'],
  ['/profit-analysis', 'GET /bi/reports/profit'],
  ['/kpi-dashboard', 'GET /bi/reports/kpis'],
  ['/customer-ltv-analysis', 'GET /crm/reports/customer-value'],
  ['/technician-performance', 'GET /reports/technician-leaderboard'],
]

test('every read-only finance and BI screen renders its live aggregate', async ({ page }) => {
  await page.addInitScript(english)
  await signInLive(page, 'owner@salisauto.sa')
  for (const [route, endpoint] of SCREENS) {
    await page.goto(route)
    /* `ServerTotalsNote` keeps the endpoint on the element (`data-endpoint`)
     *  rather than printing it — an API path means nothing to the person
     *  reading the note, and the attribute is the contract the component
     *  keeps for exactly this inspection. The assertion makes the same claim
     *  it always did: the screen rendered its live aggregate’s server
     *  source, not a fixture and not a refusal. */
    await expect(page.locator(`[data-endpoint="${endpoint}"]`), route).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText('Connect the API'), route).toHaveCount(0)
    await expect(page.getByRole('button', { name: /retry/i }), route).toHaveCount(0)
  }
})

test('the ledger screens state the calendar basis while D-001 is unset', async ({ page }) => {
  await page.addInitScript(english)
  await signInLive(page, 'finance@salisauto.sa')
  await page.goto('/loss-account')
  await page.getByLabel('Reporting period').selectOption({ index: 1 })
  await expect(page.getByText(/Calendar years: the fiscal year start month is not configured/)).toBeVisible()
})
