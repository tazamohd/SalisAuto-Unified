import { expect, test } from '@playwright/test'
import { apiGet, apiToken, signInLive } from './helpers'

/** Settings and Advanced Settings against the real API and database (BLK-013
 *  wave 2, pack AH). Both screens write, so each test reads the result back
 *  from the API — and the first proves the loop the settings editor exists to
 *  close: a `[D]` decision set here changes what a part-I screen computes.
 *
 *  `finance.fiscalYearStartMonth` (D-001) is governed by `accounting:e`, which
 *  the accountant and the all-access test account hold. The accountant cannot
 *  open Advanced Settings (a `settings` screen) and sets it on Financial
 *  Settings instead (financial-settings.spec.ts); here the test account does. */

interface SettingRow {
  key: string
  configured: boolean
  value: unknown
}

test('a fiscal-year decision set in Advanced Settings changes the finance screen’s period, and clearing it reverts', async ({ page }) => {
  await signInLive(page, 'test@salisauto.sa')

  /* Before: calendar years, with the decision named. */
  await page.goto('/cash-flow-statement')
  await expect(page.getByText('Calendar years: the fiscal year start month is not configured')).toBeVisible()

  await page.goto('/advanced-settings')
  await expect(page.getByRole('heading', { name: 'Advanced Settings' })).toBeVisible()
  const card = page.locator('[data-setting="finance.fiscalYearStartMonth"]')
  await expect(card.getByText('D-001')).toBeVisible()
  await expect(card.getByText('Not configured').first()).toBeVisible()
  await card.getByLabel('Financial year start month').selectOption('4')
  await card.getByRole('button', { name: 'Save' }).click()
  await expect(card.getByText('Configured', { exact: true })).toBeVisible()

  /* What the database now holds. */
  const token = await apiToken(page, 'test@salisauto.sa')
  const rows = (await apiGet<{ rows: SettingRow[] }>(page, token, '/org-decisions')).rows
  expect(rows.find((r) => r.key === 'finance.fiscalYearStartMonth')).toMatchObject({ configured: true, value: 4 })

  /* The finance screen now reads a fiscal year starting in April. */
  await page.goto('/cash-flow-statement')
  const year = String(new Date().getUTCFullYear() - 1)
  await page.getByLabel('Reporting period').selectOption(year)
  await expect(page.getByText(/Fiscal year starting in/)).toContainText('April')
  await expect(page.getByText(`${year}-04-01`, { exact: false })).toBeVisible()

  /* Clear it: back to "not configured", never to a guessed default. */
  await page.goto('/advanced-settings')
  await page.locator('[data-setting="finance.fiscalYearStartMonth"]').getByRole('button', { name: /Clear to not configured/ }).click()
  await expect(page.locator('[data-setting="finance.fiscalYearStartMonth"]').getByText('Not configured').first()).toBeVisible()
  /* Polled: getByText('Not configured') is a case-insensitive substring match,
   * so the "Clear to not configured" button satisfies it before the clear
   * request lands. The stored row is the proof. */
  await expect
    .poll(async () => (await apiGet<{ rows: SettingRow[] }>(page, token, '/org-decisions')).rows.find((r) => r.key === 'finance.fiscalYearStartMonth'))
    .toMatchObject({ configured: false, value: null })

  await page.goto('/cash-flow-statement')
  await expect(page.getByText('Calendar years: the fiscal year start month is not configured')).toBeVisible()
})

test('the owner sets a KPI target in SAR and it is stored in halalas', async ({ page }) => {
  await signInLive(page, 'owner@salisauto.sa')
  await page.goto('/advanced-settings')
  const card = page.locator('[data-setting="kpi.monthlyRevenueTargetHalalas"]')
  await card.getByLabel('Monthly revenue target').fill('125000.50')
  await card.getByRole('button', { name: 'Save' }).click()
  await expect(card.getByText('SAR 125,000.5')).toBeVisible()

  const token = await apiToken(page, 'owner@salisauto.sa')
  const rows = (await apiGet<{ rows: SettingRow[] }>(page, token, '/org-decisions')).rows
  expect(rows.find((r) => r.key === 'kpi.monthlyRevenueTargetHalalas')).toMatchObject({ configured: true, value: 12_500_050 })

  /* Owner holds accounting `vax`, not `e`: the fiscal-year key is view-only. */
  await expect(page.locator('[data-setting="finance.fiscalYearStartMonth"]').getByText(/View only/)).toBeVisible()

  await card.getByRole('button', { name: /Clear to not configured/ }).click()
  await expect(card.getByText('Not configured').first()).toBeVisible()
})

test('the owner records the organization’s VAT and CR numbers in Settings', async ({ page }) => {
  await signInLive(page, 'owner@salisauto.sa')
  await page.goto('/settings')
  await expect(page.getByRole('heading', { name: 'Organization profile' })).toBeVisible()

  /* Scoped to the Organization profile card: Settings also renders Business
   * Registration, whose "Legal identity" section carries its own VAT and CR
   * fields for a registration record. Two inputs on one page answer to each
   * name, so an unscoped getByLabel is ambiguous and Playwright refuses it. */
  const profile = page
    .locator('div')
    .filter({ has: page.getByRole('heading', { name: 'Organization profile' }) })
    .last()
  await profile.getByLabel('VAT registration number').fill('310122393500003')
  await profile.getByLabel('Commercial registration number').fill('1010203040')
  await profile.getByRole('button', { name: 'Save profile' }).click()
  await expect(page.getByText('Organization profile saved')).toBeVisible()

  const token = await apiToken(page, 'owner@salisauto.sa')
  const org = await apiGet<{ vatNumber: string | null; crNumber: string | null }>(page, token, '/organization')
  expect(org).toMatchObject({ vatNumber: '310122393500003', crNumber: '1010203040' })
})
