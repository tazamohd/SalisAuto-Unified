import { expect, test } from '@playwright/test'
import { LIVE_API, apiGet, apiToken, signInLive } from './helpers'

/** Pack AJ pricing (BLK-013 wave 2), end to end against the real API. The
 *  write the Price Optimizer leads to — applying a price suggestion — is a
 *  person's ordinary part update, read back from the API so the assertion is
 *  about the database, not the toast. Dynamic Pricing is checked to mount on
 *  its feature-map route with the method stated. (Forecasting,
 *  recommendation, assignment, scheduling and routing are main's batch-8 and
 *  workshop screens, covered by main's own live lane.) */

test('a price suggestion changes nothing until a person saves it', async ({ page }) => {
  /* The owner: the band is a `settings` decision (owner, manager), and the
   * price change needs `inventory:e`. */
  const owner = 'owner@salisauto.sa'
  const token = await apiToken(page, owner)
  await signInLive(page, owner)
  await page.goto('/intelligent-price-optimizer')
  await expect(page.getByRole('heading', { name: 'Intelligent Price Optimizer' }).first()).toBeVisible()
  await expect(page.getByText('No suggestions until the target margin band is configured')).toBeVisible()

  /* Configure the band through the screen: 40 %–50 % gross margin. */
  await page.getByRole('button', { name: 'Edit parameters' }).click()
  const minField = page.getByRole('textbox', { name: 'Lowest target margin (basis points, 2500 = 25%)', exact: true })
  await minField.fill('4000')
  await page.getByRole('button', { name: 'Save Setting · Lowest target margin (basis points, 2500 = 25%)' }).click()
  await expect(page.getByText('Setting saved').first()).toBeVisible()
  const maxField = page.getByRole('textbox', { name: 'Highest target margin (basis points, 3500 = 35%)', exact: true })
  await maxField.fill('5000')
  await page.getByRole('button', { name: 'Save Setting · Highest target margin (basis points, 3500 = 35%)' }).click()

  const table = page.getByRole('table', { name: 'Price suggestions' })
  await expect(table).toBeVisible()
  const update = table.getByRole('button', { name: /^Update price · / }).first()
  const sku = ((await update.getAttribute('aria-label')) ?? '').replace('Update price · ', '')
  const report = await apiGet<{ rows: { _id: string; priceHalalas: number; suggestedPriceHalalas: number; position: string }[] }>(
    page,
    token,
    `/predictive/pricing?q=${encodeURIComponent(sku)}&position=below`,
  )
  const row = report.rows[0]!
  expect(row.position).toBe('below')
  /* Showing a suggestion wrote nothing. */
  expect((await apiGet<{ priceHalalas: number }>(page, token, `/inventory/${row._id}`)).priceHalalas).toBe(row.priceHalalas)

  await update.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('New sell price (SAR)')).toHaveValue(
    row.suggestedPriceHalalas % 100 === 0
      ? String(row.suggestedPriceHalalas / 100)
      : `${Math.floor(row.suggestedPriceHalalas / 100)}.${String(row.suggestedPriceHalalas % 100).padStart(2, '0')}`,
  )
  await dialog.getByRole('button', { name: 'Save price' }).click()
  await expect(page.getByText('Price updated')).toBeVisible()

  const part = await apiGet<{ priceHalalas: number; _version: number }>(page, token, `/inventory/${row._id}`)
  expect(part.priceHalalas).toBe(row.suggestedPriceHalalas)

  /* Put the seeded price back so no later spec sees this one's change. */
  const restore = await page.request.patch(`${LIVE_API}/inventory/${row._id}`, {
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    data: { priceHalalas: row.priceHalalas },
  })
  expect(restore.status()).toBe(200)
})

test('Dynamic Pricing mounts on its feature-map route and states its method', async ({ page }) => {
  await signInLive(page, 'owner@salisauto.sa')
  await page.goto('/dynamic-pricing')
  await expect(page.getByRole('heading', { name: 'Dynamic Pricing' }).first()).toBeVisible()
  await expect(page.getByText(/Gross margin on the sell price/).first()).toBeVisible()
})
