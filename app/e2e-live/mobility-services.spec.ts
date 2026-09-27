import { expect, test, type Locator, type Page } from '@playwright/test'
import { LIVE_API, apiGet, apiToken, signInLive } from './helpers'
import { apiFind, apiPatch, tableRow, unique } from './compliance-helpers'

/** The vehicle & mobility screens against the real API and PostgreSQL
 *  (BLK-013 wave 2, pack AD). One test per writing screen: create through the
 *  screen's own forms, advance one legal lifecycle step with the screen's own
 *  button, confirm the stored state from the API — including what the server
 *  derived (the hand-over time and who recorded it, the dispatch time, the
 *  release date, the reader's name) — and confirm the server refuses a move
 *  its transition table does not list. The two read-only screens (Vehicle
 *  Health Monitoring, VIN Decoder) are exercised against rows written here.
 *
 *  English is pinned per page, as in compliance-registers.spec.ts. */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('salis-lang', 'en'))
})

const TODAY = new Date().toISOString().slice(0, 10)

/** A short suffix unique to this run, safe inside a 16-character plate. */
function suffix(): string {
  return Date.now().toString(36).toUpperCase().slice(-5)
}

async function apiPost<T = Record<string, unknown>>(page: Page, token: string, path: string, body: unknown): Promise<T> {
  const res = await page.request.post(`${LIVE_API}${path}`, {
    headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
    data: body,
  })
  expect(res.status(), `POST ${path}: ${await res.text()}`).toBe(201)
  return (await res.json()) as T
}

/** Waits until a `<select>` has loaded options beyond its placeholder. */
async function optionsLoaded(select: Locator): Promise<void> {
  await expect.poll(async () => select.locator('option').count(), { timeout: 15_000 }).toBeGreaterThan(1)
}

test('Loaner Vehicles: add a loaner, reserve it, hand it over with readings; the server refuses out → cancelled', async ({ page }) => {
  const email = 'advisor@salisauto.sa'
  const plate = `LNR ${suffix()}`
  await signInLive(page, email)
  await page.goto('/loaner-vehicles')

  await page.getByRole('button', { name: /Add Loaner/ }).click()
  let dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Plate/).fill(plate)
  await dialog.getByLabel(/^Make & Model/).fill('Hyundai Accent 2024')
  await dialog.getByRole('button', { name: /Add Loaner/ }).click()
  const fleetRow = await tableRow(page, 'Hyundai Accent 2024')
  await expect(fleetRow.getByText('Available')).toBeVisible()

  await page.getByRole('button', { name: /Issue Loaner/ }).click()
  dialog = page.getByRole('dialog')
  const loaner = dialog.getByLabel(/^Loaner/)
  await optionsLoaded(loaner)
  await loaner.selectOption({ label: `${plate} · Hyundai Accent 2024` })
  const customer = dialog.getByLabel(/^Customer/)
  await optionsLoaded(customer)
  await customer.selectOption({ index: 1 })
  await dialog.getByLabel(/^Due Back/).fill(TODAY)
  await dialog.getByRole('button', { name: /Reserve Loaner/ }).click()

  const loanRow = page.locator('tr', { hasText: plate }).filter({ hasText: 'Reserved' }).last()
  await loanRow.getByRole('button', { name: /Hand Over Loaner/ }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Odometer/).fill('12000')
  await dialog.getByLabel(/^Fuel Level/).selectOption('8')
  await dialog.getByRole('button', { name: /Hand Over Loaner/ }).click()
  await expect(page.getByRole('button', { name: new RegExp(`Record Return`) }).first()).toBeVisible({ timeout: 15_000 })
  /* The fleet table re-derives availability from the loan. */
  await expect((await tableRow(page, 'Hyundai Accent 2024')).getByText('On Loan')).toBeVisible()

  const token = await apiToken(page, email)
  const loan = await apiFind<{ _id: string; status: string; outAt: string | null; outRecordedByName: string | null; outOdometerKm: number }>(
    page,
    token,
    '/loaners/loans',
    'loanerPlate',
    plate,
  )
  expect(loan.status).toBe('out')
  expect(loan.outOdometerKm).toBe(12000)
  expect(loan.outAt).toBeTruthy()
  expect(loan.outRecordedByName).toBeTruthy()

  const illegal = await apiPatch(page, token, `/loaners/loans/${loan._id}`, { status: 'cancelled' })
  expect(illegal.status()).toBe(422)
  const backwards = await apiPatch(page, token, `/loaners/loans/${loan._id}`, {
    status: 'returned',
    returnOdometerKm: 11000,
    returnFuelEighths: 8,
  })
  expect(backwards.status()).toBe(422)
})

test('Towing Services: add an operator, request a tow, dispatch it; the server refuses dispatched → delivered', async ({ page }) => {
  const email = 'manager@salisauto.sa'
  const operator = unique('Najm Recovery')
  const caller = unique('Fahad caller')
  await signInLive(page, email)
  await page.goto('/towing-services')

  await page.getByRole('button', { name: /Add Operator/ }).click()
  let dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Operator/).fill(operator)
  await dialog.getByLabel(/^Phone/).fill('+966 55 000 0000')
  await dialog.getByRole('button', { name: /Add Operator/ }).click()
  await tableRow(page, operator)

  await page.getByRole('button', { name: /Request Tow/ }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Caller Name/).fill(caller)
  await dialog.getByLabel(/^Vehicle Description/).fill('White Toyota Camry')
  await dialog.getByLabel(/^Pickup Location/).fill('King Fahd Rd, exit 7, northbound shoulder')
  const branch = dialog.getByLabel(/^Destination Branch/)
  await optionsLoaded(branch)
  await branch.selectOption({ index: 1 })
  await dialog.getByRole('button', { name: /Record Request/ }).click()

  const row = await tableRow(page, caller)
  await expect(row.getByText('Requested')).toBeVisible()
  await row.getByRole('button', { name: /Dispatch/ }).click()
  dialog = page.getByRole('dialog')
  const provider = dialog.getByLabel(/^Tow Operator/)
  await optionsLoaded(provider)
  await provider.selectOption({ label: `${operator} · +966 55 000 0000` })
  await dialog.getByLabel(/^Operator Reference/).fill('NJ-4471')
  await dialog.getByRole('button', { name: /^Dispatch$/ }).click()
  await expect(row.getByText('Dispatched')).toBeVisible({ timeout: 15_000 })

  const token = await apiToken(page, email)
  const saved = await apiFind<{ _id: string; status: string; dispatchedAt: string | null; providerName: string | null; destinationBranchName: string }>(
    page,
    token,
    '/towing/requests',
    'customerName',
    caller,
  )
  expect(saved.status).toBe('dispatched')
  expect(saved.dispatchedAt).toBeTruthy()
  expect(saved.providerName).toBe(operator)
  expect(saved.destinationBranchName.length).toBeGreaterThan(0)

  const illegal = await apiPatch(page, token, `/towing/requests/${saved._id}`, { status: 'delivered' })
  expect(illegal.status()).toBe(422)
})

test('Towing Assistance: record a request with an operator, dispatch it, mark it en route; the server refuses going back', async ({ page }) => {
  const email = 'advisor@salisauto.sa'
  const caller = unique('Roadside caller')
  const token = await apiToken(page, 'owner@salisauto.sa')
  const operator = unique('Assist Towing')
  await apiPost(page, token, '/towing/providers', { name: operator })

  await signInLive(page, email)
  await page.goto('/towing-assistance')
  await page.getByRole('button', { name: /New Request/ }).click()
  let dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Caller Name/).fill(caller)
  await dialog.getByLabel(/^Vehicle Description/).fill('Grey Nissan Patrol')
  await dialog.getByLabel(/^Pickup Location/).fill('Olaya St by the tower')
  const branch = dialog.getByLabel(/^Destination Branch/)
  await optionsLoaded(branch)
  await branch.selectOption({ index: 1 })
  const provider = dialog.getByLabel(/^Tow Operator/)
  await optionsLoaded(provider)
  await provider.selectOption({ label: operator })
  await dialog.getByRole('button', { name: /Record Request/ }).click()

  const row = await tableRow(page, caller)
  await expect(row.getByText(operator)).toBeVisible()
  await row.getByRole('button', { name: /Dispatch/ }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: /^Dispatch$/ }).click()
  await expect(row.getByText('Dispatched')).toBeVisible({ timeout: 15_000 })
  await row.getByRole('button', { name: /Mark En Route/ }).click()
  await expect(row.getByText('En Route')).toBeVisible({ timeout: 15_000 })

  const mine = await apiToken(page, email)
  const saved = await apiFind<{ _id: string; status: string; enRouteAt: string | null }>(page, mine, '/towing/requests', 'customerName', caller)
  expect(saved.status).toBe('en_route')
  expect(saved.enRouteAt).toBeTruthy()
  expect((await apiPatch(page, mine, `/towing/requests/${saved._id}`, { status: 'dispatched' })).status()).toBe(422)

  const summary = await apiGet<{ counts: { active: number }; etaTracked: boolean }>(page, mine, '/towing/summary')
  expect(summary.counts.active).toBeGreaterThanOrEqual(1)
  expect(summary.etaTracked).toBe(false)
})

test('Vehicle Storage: store a vehicle, release it on the day; the server refuses released → stored', async ({ page }) => {
  const email = 'advisor@salisauto.sa'
  const owner = await apiToken(page, 'owner@salisauto.sa')
  const plate = `STG ${suffix()}`
  await apiPost(page, owner, '/vehicles', { plate, makeModel: 'E2E storage car' })

  await signInLive(page, email)
  await page.goto('/vehicle-storage')
  await page.getByRole('button', { name: /Store Vehicle/ }).click()
  const dialog = page.getByRole('dialog')
  const vehicle = dialog.getByLabel(/^Vehicle/)
  await optionsLoaded(vehicle)
  await vehicle.selectOption({ label: `${plate} · E2E storage car` })
  await dialog.getByLabel(/^Slot/).fill(`Y-${suffix()}`)
  await dialog.getByLabel(/^Reason/).selectOption('awaiting_parts')
  await dialog.getByRole('button', { name: /Store Vehicle/ }).click()

  const row = await tableRow(page, plate)
  await expect(row.getByText('Awaiting Parts')).toBeVisible()
  await row.getByRole('button', { name: /Release/ }).click()
  await expect(page.locator('tr', { hasText: plate })).toHaveCount(0, { timeout: 15_000 })

  const token = await apiToken(page, email)
  const saved = await apiFind<{ _id: string; status: string; releasedOn: string | null; daysStored: number; storedOn: string }>(
    page,
    token,
    '/vehicle-storage/records',
    'plate',
    plate,
  )
  expect(saved.status).toBe('released')
  expect(saved.storedOn).toBe(TODAY)
  expect(saved.releasedOn).toBe(TODAY)
  expect(saved.daysStored).toBe(0)
  expect((await apiPatch(page, token, `/vehicle-storage/records/${saved._id}`, { status: 'stored' })).status()).toBe(422)

  /* Unconfigured organization decisions stay unconfigured: no fee is invented. */
  const summary = await apiGet<{ accruedFeeHalalas: number | null }>(page, token, '/vehicle-storage/summary')
  expect(summary.accruedFeeHalalas).toBeNull()
})

test('Tire Management: add a tire, record a reading, judge it only once D-122 is set; the server refuses a refit after removal', async ({ page }) => {
  const email = 'advisor@salisauto.sa'
  const owner = await apiToken(page, 'owner@salisauto.sa')
  const plate = `TYR ${suffix()}`
  await apiPost(page, owner, '/vehicles', { plate, makeModel: 'E2E tire car' })

  await signInLive(page, email)
  await page.goto('/tire-management')
  await page.getByRole('button', { name: /Add Tire/ }).click()
  let dialog = page.getByRole('dialog')
  const vehicle = dialog.getByLabel(/^Vehicle/)
  await optionsLoaded(vehicle)
  await vehicle.selectOption({ label: `${plate} · E2E tire car` })
  await dialog.getByLabel(/^Position/).selectOption('front_left')
  await dialog.getByLabel(/^Brand/).fill('Bridgestone')
  await dialog.getByLabel(/^Size/).fill('225/45R17')
  await dialog.getByLabel(/^DOT Week-Year/).fill('2423')
  await dialog.getByRole('button', { name: /Add Tire/ }).click()

  const row = await tableRow(page, plate)
  await row.getByRole('button', { name: /Record Reading/ }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Tread Depth/).fill('1.4')
  await dialog.getByRole('button', { name: /Save Reading/ }).click()
  await expect(row.getByText('1.4')).toBeVisible({ timeout: 15_000 })
  /* No legal minimum configured: the depth is shown, not judged. */
  await expect(row.getByText('Not Judged')).toBeVisible()

  const token = await apiToken(page, email)
  const tire = await apiFind<{ _id: string; manufacturedOn: string | null }>(page, token, '/tires/records', 'plate', plate)
  expect(tire.manufacturedOn).toBe('2023-06-12')
  const readings = await apiGet<{ rows: { depthTenthsMm: number; measuredByName: string | null }[] }>(
    page,
    token,
    `/tires/readings?filter[tireId]=${tire._id}`,
  )
  expect(readings.rows[0]?.depthTenthsMm).toBe(14)
  expect(readings.rows[0]?.measuredByName).toBeTruthy()

  const set = await page.request.put(`${LIVE_API}/org-decisions/tires.legalMinTreadTenthsMm`, {
    headers: { authorization: `Bearer ${owner}`, accept: 'application/json' },
    data: { value: 16 },
  })
  expect(set.status()).toBe(200)
  await page.reload()
  await expect((await tableRow(page, plate)).getByText('Below Legal Tread')).toBeVisible({ timeout: 15_000 })

  expect((await apiPatch(page, token, `/tires/records/${tire._id}`, { status: 'removed' })).status()).toBe(200)
  expect((await apiPatch(page, token, `/tires/records/${tire._id}`, { status: 'fitted' })).status()).toBe(422)

  /* Vehicle Health Monitoring shows the recorded signal — here, none left
   * fitted — with no score anywhere. */
  await page.goto('/vehicle-health-monitoring')
  await expect(page.getByText(/No health score is computed/)).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText(/Avg Health Score/)).toHaveCount(0)
})

test('VIN Decoder: decodes offline and finds the organization’s own vehicle by VIN', async ({ page }) => {
  const owner = await apiToken(page, 'owner@salisauto.sa')
  const plate = `VIN ${suffix()}`
  await apiPost(page, owner, '/vehicles', { plate, makeModel: 'E2E VIN car', vin: '1M8GDM9AXKP042788' })

  await signInLive(page, 'advisor@salisauto.sa')
  await page.goto('/vin-decoder')
  await page.getByLabel('Vehicle Identification Number').fill('1M8GDM9A XKP-042788')
  await page.getByRole('button', { name: /Decode VIN/ }).click()
  await expect(page.getByText('1989', { exact: true })).toBeVisible()
  await expect(page.getByText('Valid', { exact: true })).toBeVisible()
  await expect(page.locator('tr', { hasText: plate })).toHaveCount(1, { timeout: 15_000 })
})
