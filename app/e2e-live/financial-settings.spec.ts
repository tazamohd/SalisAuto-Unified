import { expect, test } from '@playwright/test'
import { apiGet, apiToken, signInLive } from './helpers'

/** The accountant sets the fiscal year where they work.
 *
 *  `finance.fiscalYearStartMonth` (D-001) needs `accounting:e`, which the
 *  accountant holds, but the only editor was Advanced Settings — a `settings`
 *  screen the accountant cannot open. Financial Settings now mounts the
 *  accounting-governed keys with the same editor. This signs in as the
 *  accountant, sets the month there, reads it back from the API, and clears it
 *  so later specs start from "not configured". */

interface SettingRow {
  key: string
  configured: boolean
  value: unknown
}

test('the accountant sets and clears the fiscal-year start month on Financial Settings', async ({ page }) => {
  await signInLive(page, 'finance@salisauto.sa')
  await page.goto('/financial-settings')
  await expect(page.getByRole('heading', { name: 'Accounting decisions' })).toBeVisible()

  const card = page.locator('[data-setting="finance.fiscalYearStartMonth"]')
  await expect(card.getByText('D-001')).toBeVisible()
  await card.getByLabel('Financial year start month').selectOption('7')
  await card.getByRole('button', { name: 'Save' }).click()
  await expect(card.getByText('Configured', { exact: true })).toBeVisible()

  const token = await apiToken(page, 'finance@salisauto.sa')
  const rows = (await apiGet<{ rows: SettingRow[] }>(page, token, '/org-decisions')).rows
  expect(rows.find((r) => r.key === 'finance.fiscalYearStartMonth')).toMatchObject({ configured: true, value: 7 })

  await card.getByRole('button', { name: /Clear to not configured/ }).click()
  await expect(card.getByText('Not configured').first()).toBeVisible()
  /* Polled: the "Clear to not configured" button already satisfies the text
   * match above, so only the stored row proves the clear landed. */
  await expect
    .poll(async () => (await apiGet<{ rows: SettingRow[] }>(page, token, '/org-decisions')).rows.find((r) => r.key === 'finance.fiscalYearStartMonth'))
    .toMatchObject({ configured: false, value: null })
})
