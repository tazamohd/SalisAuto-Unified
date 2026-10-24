import { expect, test } from '@playwright/test'
import { LIVE_API, apiGet, apiToken, signInLive } from './helpers'

/** The predictive and recommender screens, end to end against the real API.
 *
 *  Two generations met here. Pack AJ (BLK-013 wave 2) built these screens on
 *  decision-coded settings (D-200…D-213); batch 8 (AI2) then rebuilt the six
 *  recommenders on `/ai/recommend/*` and `/ai/predict/*`
 *  (`screens/ai/Recommenders.tsx`), which compute from the workshop's own
 *  records and carry no decision codes — and whose rankings are advice only:
 *  the screen itself says "This ranking does not assign anyone." Dynamic
 *  Pricing and the Intelligent Price Optimizer kept the pack-AJ
 *  `/predictive/pricing` design, where the one write — applying a price
 *  suggestion — is a person's ordinary update, read back from the API so the
 *  assertion is about the database, not the toast. The read-only screens are
 *  checked to mount on their feature-map routes with their method stated. */

test('the assignment ranking is computed advice and writes nothing to the job card', async ({ page }) => {
  const manager = 'manager@salisauto.sa'
  const token = await apiToken(page, manager)
  await signInLive(page, manager)
  await page.goto('/smart-assignment')
  await expect(page.getByRole('heading', { name: 'Smart Assignment' }).first()).toBeVisible()
  /* The screen's stated basis for the ranking — Recommenders.tsx:211. */
  await expect(page.getByText('Technicians ranked by skill match and current load').first()).toBeVisible()
  /* And its stated limit: ranking is not assignment — Recommenders.tsx:233. */
  await expect(page.getByText(/This ranking does not assign anyone/).first()).toBeVisible()

  /* Pick the first job card the picker offers (Recommenders.tsx:112-130; the
   * option value is the job's API id). */
  const picker = page.getByRole('combobox', { name: 'Job card' })
  await expect(picker).toBeVisible()
  const option = picker.locator('option:not([value=""])').first()
  await option.waitFor({ state: 'attached' })
  const jobId = (await option.getAttribute('value')) ?? ''
  expect(jobId).not.toBe('')
  const before = await apiGet<{ assignedTechId: string | null }>(page, token, `/jobs/${jobId}`)
  await picker.selectOption(jobId)

  /* The ranking arrives with its method stated (AiShared.tsx:83) and, per
   * seeded technician, the specialty match and current load that rank them
   * (Recommenders.tsx:221-223). Four technicians are always seeded
   * (TECHS in app/src/data/generated/tables.ts, seeded by server/scripts/seed.ts),
   * so the list is never empty. */
  await expect(
    page.getByText('Computed from your workshop’s own records by a fixed method. No AI model produced these figures.').first(),
  ).toBeVisible()
  await expect(page.getByText(/Specialty matches|No specialty match/).first()).toBeVisible()
  await expect(page.getByText(/Open jobs:/).first()).toBeVisible()
  await expect(page.getByText(/Completed this service:/).first()).toBeVisible()

  /* Showing the ranking wrote nothing: the job card's assignee, read straight
   * from the API, is exactly what it was before the recommendation. */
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
    /* Was /D-200/ (pack AJ): the batch-8 forecaster states its outputs in the
     * subtitle — Recommenders.tsx:393. */
    ['/smart-inventory-forecasting', 'Smart Inventory Forecasting', /Consumption, days of cover and suggested reorder quantities/],
    /* Was /D-204/: the recommender states its basis (past estimates for the
     * same work) in the subtitle — Recommenders.tsx:165. */
    ['/smart-parts-recommendations', 'Smart Parts Recommendations', /Parts your past estimates for the same work used/],
    /* Was /Choose a job card to see suggested parts/: the recommender is the
     * same screen under its second feature-map name (Recommenders.tsx:196-198),
     * so it carries the same method subtitle — Recommenders.tsx:165. */
    ['/smart-parts-recommender', 'Smart Parts Recommender', /Parts your past estimates for the same work used/],
    /* Was /no odometer reading is recorded/: the batch-8 predictor works from
     * visit intervals, and before a vehicle is chosen the screen states its
     * question in the subtitle — Recommenders.tsx:300. */
    ['/predictive-maintenance', 'Predictive Maintenance', /When a vehicle is next likely to need service/],
    /* Was /no likelihood or failure window is predicted/: the method basis
     * (this vehicle and its peers) is the subtitle — Recommenders.tsx:342. */
    ['/predictive-diagnostics', 'Predictive Diagnostics', /Fault codes this vehicle and its peers tend to show/],
    /* Was /D-209/: the scheduler's method (free bay windows) is the
     * subtitle — Recommenders.tsx:255. */
    ['/ai-scheduling', 'AI Scheduling', /The earliest free bay windows for a booking/],
    /* Unchanged: the MethodNote still opens with this — DynamicPricing.tsx:110. */
    ['/dynamic-pricing', 'Dynamic Pricing', /Gross margin on the sell price/],
    /* Was /no geocoding or maps service is connected/: the screen now states
     * its actual method, rendered whether or not any pickups exist —
     * RoutingOptimizer.tsx:86. */
    ['/routing-optimizer', 'Routing Optimizer', /great-circle distance between two pickups/],
  ]
  for (const [route, heading, text] of screens) {
    await page.goto(route)
    await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible()
    await expect(page.getByText(text).first()).toBeVisible()
  }
})
