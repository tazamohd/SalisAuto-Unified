import { expect, test } from '@playwright/test'
import { LIVE_API, apiGet, apiToken, signInLive } from './helpers'

/** Pack AJ (BLK-013 wave 2), end to end against the real API. The two writes
 *  these screens lead to — accepting a technician recommendation, and applying
 *  a price suggestion — are a person's ordinary updates, and each is read back
 *  from the API so the assertion is about the database, not the toast. The
 *  read-only screens are checked to mount on their feature-map routes with the
 *  method stated and unset parameters named by decision. */

type Ranking = {
  job: { _id: string; code: string; assignedTechId: string | null }
  candidates: { id: string; name: string; rank: number; current?: boolean }[]
}

test('accepting a recommendation assigns the job through the job-card update', async ({ page }) => {
  const manager = 'manager@salisauto.sa'
  const token = await apiToken(page, manager)
  await signInLive(page, manager)
  await page.goto('/smart-assignment')
  await expect(page.getByRole('heading', { name: 'Smart Assignment' }).first()).toBeVisible()
  await expect(page.getByText(/ranked by a stated sort, not a score/)).toBeVisible()

  /* Unassigned jobs list first; take the first one offered. */
  const recommend = page.getByRole('button', { name: /^Recommend a technician for / }).first()
  await expect(recommend).toBeVisible()
  const code = ((await recommend.getAttribute('aria-label')) ?? '').replace('Recommend a technician for ', '')
  expect(code).not.toBe('')
  await recommend.click()

  const ranked = page.getByRole('table', { name: 'Ranked technicians' })
  await expect(ranked).toBeVisible()
  /* Specialties are not configured on a fresh database: the screen says so. */
  await expect(page.getByText('D-208')).toBeVisible()

  const before = await apiGet<Ranking>(page, token, `/predictive/assignment/${code}`)
  expect(before.job.assignedTechId).toBeNull()
  /* The top-ranked technician other than the demo technician, whose own job
   * list another live spec reads. */
  const chosen = before.candidates.find((c) => c.name !== 'Saeed Al-Zahrani')!
  await ranked.getByRole('button', { name: `Assign ${chosen.name}` }).click()
  await expect(page.getByText('Technician assigned')).toBeVisible()

  const job = await apiGet<{ assignedTechId: string | null }>(page, token, `/jobs/${code}`)
  expect(job.assignedTechId).toBe(chosen.id)
  const after = await apiGet<Ranking>(page, token, `/predictive/assignment/${code}`)
  expect(after.candidates.find((c) => c.current)?.id).toBe(chosen.id)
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
    ['/smart-inventory-forecasting', 'Smart Inventory Forecasting', /D-200/],
    ['/smart-parts-recommendations', 'Smart Parts Recommendations', /D-204/],
    ['/smart-parts-recommender', 'Smart Parts Recommender', /Choose a job card to see suggested parts/],
    ['/predictive-maintenance', 'Predictive Maintenance', /no odometer reading is recorded/],
    ['/predictive-diagnostics', 'Predictive Diagnostics', /no likelihood or failure window is predicted/],
    ['/ai-scheduling', 'AI Scheduling', /D-209/],
    ['/dynamic-pricing', 'Dynamic Pricing', /Gross margin on the sell price/],
    ['/routing-optimizer', 'Routing Optimizer', /no geocoding or maps service is connected/],
  ]
  for (const [route, heading, text] of screens) {
    await page.goto(route)
    await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible()
    await expect(page.getByText(text).first()).toBeVisible()
  }
})
