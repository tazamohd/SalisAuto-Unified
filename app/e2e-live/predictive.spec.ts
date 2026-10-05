import { expect, test } from '@playwright/test'
import { LIVE_API, apiGet, apiToken, signInLive } from './helpers'

/** The AI and pricing screens, end to end against the real API. Smart
 *  Assignment ranks technicians for a job card and writes nothing, so the job
 *  is read back unchanged; a price suggestion changes nothing until a person
 *  saves it, and the saved price is read back from the API. The read-only
 *  screens are checked to mount on their feature-map routes and say what they
 *  compute. */

type Ranking = { ranking: { techId: string; name: string }[] }

test('Smart Assignment ranks technicians for a job card and assigns no one', async ({ page }) => {
  const manager = 'manager@salisauto.sa'
  const token = await apiToken(page, manager)
  await signInLive(page, manager)
  await page.goto('/smart-assignment')
  await expect(page.getByRole('heading', { name: 'Smart Assignment' }).first()).toBeVisible()
  await expect(page.getByText('Technicians ranked by skill match and current load').first()).toBeVisible()

  /* The picker lists the tenant's job cards; take the first one offered. */
  const picker = page.getByRole('combobox', { name: 'Job card' })
  await expect(picker.locator('option')).not.toHaveCount(1)
  const jobId = (await picker.locator('option').nth(1).getAttribute('value')) ?? ''
  expect(jobId).not.toBe('')
  const before = await apiGet<{ assignedTechId: string | null }>(page, token, `/jobs/${jobId}`)
  await picker.selectOption(jobId)

  /* The screen shows the API's ranking, top first. */
  const ranked = await apiGet<Ranking>(page, token, `/ai/recommend/assignment?jobCardId=${encodeURIComponent(jobId)}`)
  expect(ranked.ranking.length).toBeGreaterThan(0)
  await expect(page.getByText(`1. ${ranked.ranking[0].name}`)).toBeVisible()
  await expect(page.getByText(/This ranking does not assign anyone/)).toBeVisible()

  /* Reading a ranking writes nothing: the job's technician is unchanged. */
  const after = await apiGet<{ assignedTechId: string | null }>(page, token, `/jobs/${jobId}`)
  expect(after.assignedTechId).toBe(before.assignedTechId)
})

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

test('the read-only screens mount on their feature-map routes and state their method', async ({ page }) => {
  await signInLive(page, 'owner@salisauto.sa')
  const screens: [string, string, RegExp][] = [
    ['/smart-inventory-forecasting', 'Smart Inventory Forecasting', /Consumption, days of cover and suggested reorder quantities/],
    ['/smart-parts-recommendations', 'Smart Parts Recommendations', /Parts your past estimates for the same work used/],
    ['/smart-parts-recommender', 'Smart Parts Recommender', /Parts your past estimates for the same work used/],
    ['/predictive-maintenance', 'Predictive Maintenance', /When a vehicle is next likely to need service/],
    ['/predictive-diagnostics', 'Predictive Diagnostics', /Fault codes this vehicle and its peers tend to show/],
    ['/ai-scheduling', 'AI Scheduling', /The earliest free bay windows for a booking/],
    ['/dynamic-pricing', 'Dynamic Pricing', /Gross margin on the sell price/],
    ['/routing-optimizer', 'Routing Optimizer', /Shortest straight-line order for open tow pickups/],
  ]
  for (const [route, heading, text] of screens) {
    await page.goto(route)
    await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible()
    await expect(page.getByText(text).first()).toBeVisible()
  }
})
