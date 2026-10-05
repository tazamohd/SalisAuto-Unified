import { expect, test } from '@playwright/test'
import { apiToken, signInLive } from './helpers'
import { apiFind, apiPatch, tableRow, unique } from './compliance-helpers'

/** The six compliance screens against the real API and PostgreSQL (BLK-013
 *  wave 2, pack AF). One test per writing screen: create through the screen's
 *  form, advance one legal lifecycle step with the screen's own button, confirm
 *  the new state from the API, and confirm the server refuses a move its
 *  transition table does not list.
 *
 *  English is pinned per page: `e2e/default-storage-state.json` sets
 *  `salis-lang` for origin `localhost:4173` only, so on any other
 *  `E2E_APP_PORT` the app would open in Arabic and the English labels below
 *  would not match. */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('salis-lang', 'en'))
})

test('Compliance Management: record an obligation, start it, and the server refuses met → waived', async ({ page }) => {
  const email = 'owner@salisauto.sa'
  const title = unique('Civil Defense certificate')
  await signInLive(page, email)
  await page.goto('/compliance-management')

  await page.getByRole('button', { name: /New Obligation/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Obligation/).fill(title)
  await dialog.getByLabel(/Regulator or Standard/).fill('Civil Defense')
  await dialog.getByLabel(/Due Date/).fill('2020-01-01')
  await dialog.getByRole('button', { name: /Record Obligation/ }).click()

  const row = await tableRow(page, title)
  /* Due in 2020 and still open: the server derives it overdue. */
  await expect(row.getByText('Overdue')).toBeVisible()
  await row.getByRole('button', { name: /Start Work/ }).click()
  await expect(row.getByText('In Progress')).toBeVisible()

  const token = await apiToken(page, email)
  const saved = await apiFind<{ _id: string; status: string; overdue: boolean }>(page, token, '/compliance/obligations', 'title', title)
  expect(saved.status).toBe('in_progress')
  expect(saved.overdue).toBe(true)

  expect((await apiPatch(page, token, `/compliance/obligations/${saved._id}`, { status: 'met' })).status()).toBe(200)
  const illegal = await apiPatch(page, token, `/compliance/obligations/${saved._id}`, { status: 'waived' })
  expect(illegal.status()).toBe(422)
})

test('ISO Quality: raise a nonconformity, investigate it, and the server refuses investigating → verified', async ({ page }) => {
  const email = 'qc@salisauto.sa'
  const title = unique('Wheel nuts under-torqued')
  await signInLive(page, email)
  await page.goto('/iso-quality-management')

  await page.getByRole('button', { name: /Report Non-Conformance/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Nonconformity/).fill(title)
  await dialog.getByRole('button', { name: /Raise Nonconformity/ }).click()

  const row = await tableRow(page, title)
  await row.getByRole('button', { name: /Investigate/ }).click()
  await expect(row.getByText('Investigating')).toBeVisible()

  const token = await apiToken(page, email)
  const saved = await apiFind<{ _id: string; status: string; raisedByName: string | null }>(
    page,
    token,
    '/quality/nonconformities',
    'title',
    title,
  )
  expect(saved.status).toBe('investigating')
  expect(saved.raisedByName).toBeTruthy()

  const illegal = await apiPatch(page, token, `/quality/nonconformities/${saved._id}`, { status: 'verified' })
  expect(illegal.status()).toBe(422)
})

test('Environmental: add a consignment, mark it collected, and the server refuses confirming without a manifest', async ({ page }) => {
  const email = 'owner@salisauto.sa'
  const carrier = unique('Gulf Oil Recovery')
  const today = new Date().toISOString().slice(0, 10)
  await signInLive(page, email)
  await page.goto('/environmental-compliance')

  await page.getByRole('button', { name: /Add Disposal Record/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Quantity/).fill('240')
  await dialog.getByLabel(/^Carrier\s*\*?$/).fill(carrier)
  await dialog.getByLabel(/Collected On/).fill(today)
  await dialog.getByLabel(/Disposal Cost/).fill('350')
  await dialog.getByRole('button', { name: /Add Disposal Record/ }).click()

  const row = await tableRow(page, carrier)
  await row.getByRole('button', { name: /Mark Collected/ }).click()
  await expect(row.getByText('Collected', { exact: true })).toBeVisible()

  const token = await apiToken(page, email)
  const saved = await apiFind<{ _id: string; status: string; costHalalas: number }>(
    page,
    token,
    '/environment/waste-disposals',
    'carrierName',
    carrier,
  )
  expect(saved.status).toBe('collected')
  expect(saved.costHalalas).toBe(35_000)

  const noManifest = await apiPatch(page, token, `/environment/waste-disposals/${saved._id}`, { status: 'confirmed' })
  expect(noManifest.status()).toBe(422)
  const backwards = await apiPatch(page, token, `/environment/waste-disposals/${saved._id}`, { status: 'pending_collection' })
  expect(backwards.status()).toBe(422)
})

test('Safety: report an incident, investigate it, and the server refuses investigating → closed', async ({ page }) => {
  const email = 'manager@salisauto.sa'
  const description = unique('Coolant spill beside the lift')
  await signInLive(page, email)
  await page.goto('/safety-incidents')

  await page.getByRole('button', { name: /Report Incident/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Date/).fill('2026-01-15')
  await dialog.getByLabel(/^Time/).fill('09:30')
  await dialog.getByLabel(/What Happened/).fill(description)
  await dialog.getByRole('button', { name: /Report Incident/ }).click()

  const row = await tableRow(page, description)
  await row.getByRole('button', { name: /Investigate/ }).click()
  await expect(row.getByText('Investigating')).toBeVisible()

  const token = await apiToken(page, email)
  const saved = await apiFind<{ _id: string; status: string; branchId: string | null }>(
    page,
    token,
    '/safety/incidents',
    'description',
    description,
  )
  expect(saved.status).toBe('investigating')
  expect(saved.branchId).toBeTruthy()

  const illegal = await apiPatch(page, token, `/safety/incidents/${saved._id}`, { status: 'closed' })
  expect(illegal.status()).toBe(422)
})

test('Calibration: add equipment, record a calibration, take it out of service; the server refuses retired → active', async ({ page }) => {
  const email = 'qc@salisauto.sa'
  const name = unique('Torque wrench')
  await signInLive(page, email)
  await page.goto('/equipment-calibration')

  await page.getByRole('button', { name: /Add Equipment/ }).click()
  let dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Equipment/).fill(name)
  await dialog.getByLabel(/Calibration Interval/).fill('365')
  await dialog.getByRole('button', { name: /Add Equipment/ }).click()

  const row = await tableRow(page, name)
  await expect(row.getByText('Never Calibrated')).toBeVisible()

  await row.getByRole('button', { name: /Record Calibration/ }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel(/Calibrated On/).fill('2025-01-01')
  await dialog.getByLabel(/Calibrated By/).fill('Accredited Lab')
  await dialog.getByRole('button', { name: /Save Calibration/ }).click()
  /* 2025-01-01 + 365 days is behind today: derived overdue, with its date. */
  await expect(row.getByText('Overdue')).toBeVisible({ timeout: 15_000 })
  await expect(row.getByText('2026-01-01')).toBeVisible()

  await row.getByRole('button', { name: /Take Out of Service/ }).click()
  await expect(row.getByRole('button', { name: /Return to Service/ })).toBeVisible()

  const token = await apiToken(page, email)
  const saved = await apiFind<{ _id: string; status: string; intervalDays: number }>(
    page,
    token,
    '/quality/calibration/equipment',
    'name',
    name,
  )
  expect(saved.status).toBe('out_of_service')
  expect(saved.intervalDays).toBe(365)

  expect((await apiPatch(page, token, `/quality/calibration/equipment/${saved._id}`, { status: 'retired' })).status()).toBe(200)
  const illegal = await apiPatch(page, token, `/quality/calibration/equipment/${saved._id}`, { status: 'active' })
  expect(illegal.status()).toBe(422)
})

test('Contracts: draft a contract, activate it, and the server refuses active → draft', async ({ page }) => {
  const email = 'finance@salisauto.sa'
  const title = unique('Workshop lease')
  await signInLive(page, email)
  await page.goto('/contract-management')

  await page.getByRole('button', { name: /New Contract/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Contract\s*\*?$/).fill(title)
  await dialog.getByLabel(/^Counterparty\s*$/).selectOption('other')
  await dialog.getByLabel(/Counterparty Name/).fill('Al-Rashid Properties')
  await dialog.getByLabel(/Start Date/).fill('2026-01-01')
  await dialog.getByLabel(/Contract Value/).fill('18400')
  await dialog.getByRole('button', { name: /Draft Contract/ }).click()

  const row = await tableRow(page, title)
  await row.getByRole('button', { name: /Activate/ }).click()
  await expect(row.getByText('Active', { exact: true })).toBeVisible()

  const token = await apiToken(page, email)
  const saved = await apiFind<{ _id: string; status: string; valueHalalas: number; activatedAt: string | null }>(
    page,
    token,
    '/contracts',
    'title',
    title,
  )
  expect(saved.status).toBe('active')
  expect(saved.valueHalalas).toBe(1_840_000)
  expect(saved.activatedAt).toBeTruthy()

  const illegal = await apiPatch(page, token, `/contracts/${saved._id}`, { status: 'draft' })
  expect(illegal.status()).toBe(422)
})
