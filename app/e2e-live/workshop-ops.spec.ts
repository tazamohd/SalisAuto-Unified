import { expect, test } from '@playwright/test'
import { LIVE_API, apiGet, apiToken, signInLive } from './helpers'
import { apiFind, apiPatch, tableRow, unique } from './compliance-helpers'

/** The pack AC workshop-operation screens that write, against the real API
 *  and PostgreSQL (BLK-013 wave 2). Each test writes through the screen's own
 *  form or button, reads the result back from the API, and — where the record
 *  has a lifecycle — proves the server refuses a move its transition table
 *  does not list. Appointment Reminders proves the other honesty rule: with
 *  no messaging provider configured, "Send" reports that nothing was sent and
 *  nothing is recorded as sent. */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('salis-lang', 'en'))
})

function apiPost(page: import('@playwright/test').Page, token: string, path: string, body: unknown) {
  return page.request.post(`${LIVE_API}${path}`, {
    headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
    data: body,
  })
}

test('Service Bay Dashboard: register a bay, take it out of service, and the server refuses retired → active', async ({ page }) => {
  const email = 'manager@salisauto.sa'
  const code = unique('Bay')
  await signInLive(page, email)
  await page.goto('/service-bay-dashboard')

  await page.getByRole('button', { name: /Register Bay/ }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Bay Label/).fill(code)
  await dialog.getByLabel(/^Name/).fill('Lift E2E')
  await dialog.getByRole('button', { name: /Register Bay/ }).click()

  /* The bay shows twice — on the board and in the register below it; the
   * register row is the one with the edit button. */
  const row = page.locator('tr', { hasText: code }).filter({ has: page.getByRole('button', { name: /^Edit/ }) })
  await expect(row).toHaveCount(1, { timeout: 15_000 })
  await row.getByRole('button', { name: /Take Out of Service/ }).click()
  await expect(row.getByText('Out of Service')).toBeVisible()

  const token = await apiToken(page, email)
  const findBay = () => apiFind<{ _id: string; status: string; code: string }>(page, token, '/workshop/bays', 'code', code)
  /* The pill updates optimistically; wait for the PATCH to land. */
  await expect.poll(async () => (await findBay()).status, { timeout: 10_000 }).toBe('out_of_service')
  const saved = await findBay()
  const board = await apiGet<{ bays: { code: string; state: string }[] }>(page, token, '/workshop/bays/board')
  expect(board.bays.find((b) => b.code === code)?.state).toBe('blocked')

  expect((await apiPatch(page, token, `/workshop/bays/${saved._id}`, { status: 'retired' })).status()).toBe(200)
  expect((await apiPatch(page, token, `/workshop/bays/${saved._id}`, { status: 'active' })).status()).toBe(422)
})

test('Staff Scheduling: add a shift, publish it, and the server refuses an overlap and published → planned', async ({ page }) => {
  const email = 'hr@salisauto.sa'
  const assignment = unique('Reception')
  const date = '2031-03-10'
  await signInLive(page, email)
  await page.goto('/staff-scheduling')
  await page.getByLabel('Rota date').fill(date)

  await page.getByRole('button', { name: /Add Shift/ }).first().click()
  const dialog = page.getByRole('dialog')
  const employee = dialog.getByLabel(/^Employee/)
  await expect(employee.locator('option')).not.toHaveCount(1)
  await employee.selectOption({ index: 1 })
  await dialog.getByLabel(/^Starts/).fill('08:00')
  await dialog.getByLabel(/^Ends/).fill('16:00')
  await dialog.getByLabel(/^Assignment/).fill(assignment)
  await dialog.getByRole('button', { name: /Add Shift/ }).click()

  const row = await tableRow(page, assignment)
  await row.getByRole('button', { name: /Publish/ }).click()
  await expect(row.getByText('Published')).toBeVisible()

  const token = await apiToken(page, email)
  const findShift = () =>
    apiFind<{ _id: string; status: string; publishedAt: string | null; employeeId: string; employeeName: string }>(
      page,
      token,
      '/hr/shifts',
      'assignment',
      assignment,
    )
  await expect.poll(async () => (await findShift()).status, { timeout: 10_000 }).toBe('published')
  const saved = await findShift()
  expect(saved.publishedAt).toBeTruthy()
  expect(saved.employeeName).toBeTruthy()

  const overlap = await apiPost(page, token, '/hr/shifts', { employeeId: saved.employeeId, shiftDate: date, startMinute: 600, endMinute: 700 })
  expect(overlap.status()).toBe(422)
  expect((await apiPatch(page, token, `/hr/shifts/${saved._id}`, { status: 'planned' })).status()).toBe(422)
})

test('Staff Performance Review: draft a review, submit it, and the server refuses edits once submitted', async ({ page }) => {
  const email = 'hr@salisauto.sa'
  const strengths = unique('Clear diagnostic notes')
  await signInLive(page, email)
  await page.goto('/staff-performance-review')

  await page.getByRole('button', { name: /New Review/ }).first().click()
  const dialog = page.getByRole('dialog')
  const employee = dialog.getByLabel(/^Employee/)
  await expect(employee.locator('option')).not.toHaveCount(1)
  await employee.selectOption({ index: 1 })
  await dialog.getByLabel(/^Period Start/).fill('2026-01-01')
  await dialog.getByLabel(/^Period End/).fill('2026-06-30')
  await dialog.getByLabel(/^Strengths/).fill(strengths)
  await dialog.getByRole('button', { name: /Save Draft/ }).click()
  await expect(dialog).toBeHidden()

  const token = await apiToken(page, email)
  const draft = await apiFind<{ _id: string; code: string; status: string; rating: number | null }>(
    page,
    token,
    '/hr/performance-reviews',
    'strengths',
    strengths,
  )
  expect(draft.status).toBe('draft')
  /* The rating scale (D-102) is not configured on a fresh database, so no
   * rating is offered or stored. */
  expect(draft.rating).toBeNull()

  const row = await tableRow(page, draft.code)
  await row.getByRole('button', { name: /^Submit/ }).click()
  await expect(row.getByText('Submitted')).toBeVisible()

  /* The badge updates optimistically; the database is what is asserted, once
   * the PATCH has landed. */
  const readBack = () =>
    apiGet<{ status: string; submittedAt: string | null }>(page, token, `/hr/performance-reviews/${draft._id}`)
  await expect.poll(async () => (await readBack()).status, { timeout: 10_000 }).toBe('submitted')
  const submitted = await readBack()
  expect(submitted.submittedAt).toBeTruthy()
  expect((await apiPatch(page, token, `/hr/performance-reviews/${draft._id}`, { goals: 'Late edit' })).status()).toBe(422)
})

test('OEM Software Subscriptions: record seats and annual cost on a licence, summed by the server', async ({ page }) => {
  const email = 'owner@salisauto.sa'
  await signInLive(page, email)
  await page.goto('/oem-software-subscriptions')

  const row = await tableRow(page, 'CONSULT-III+')
  await row.getByRole('button', { name: /Edit/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Seats$/).fill('4')
  await dialog.getByLabel(/^Seats In Use/).fill('3')
  await dialog.getByLabel(/^Annual Cost/).fill('18400.50')
  await dialog.getByRole('button', { name: /Save Changes/ }).click()
  await expect(row.getByText('3 / 4')).toBeVisible()

  const token = await apiToken(page, email)
  const saved = await apiFind<{ seats: number; seatsInUse: number; annualCostHalalas: number }>(
    page,
    token,
    '/integrations/oem-tools',
    'tool',
    'CONSULT-III+',
  )
  expect(saved).toMatchObject({ seats: 4, seatsInUse: 3, annualCostHalalas: 1_840_050 })
  const summary = await apiGet<{ totals: { annualCostHalalas: number; subscriptionsWithCost: number } }>(
    page,
    token,
    '/integrations/oem-tools/summary',
  )
  expect(summary.totals.annualCostHalalas).toBeGreaterThanOrEqual(1_840_050)
  expect(summary.totals.subscriptionsWithCost).toBeGreaterThanOrEqual(1)
})

test('Tools: add a tool to the equipment register, and it appears under its type', async ({ page }) => {
  const email = 'owner@salisauto.sa'
  const name = unique('Torque wrench 40–200 Nm')
  await signInLive(page, email)
  await page.goto('/tools')

  await page.getByRole('button', { name: /Add Tool/ }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Equipment/).fill(name)
  await dialog.getByLabel(/^Category/).selectOption('torque_tool')
  await dialog.getByRole('button', { name: /Add Equipment/ }).click()
  await expect(dialog).toBeHidden()

  await page.getByLabel('Tool type').selectOption('torque_tool')
  await tableRow(page, name)

  const token = await apiToken(page, email)
  const saved = await apiFind<{ category: string; status: string }>(page, token, '/quality/calibration/equipment', 'name', name)
  expect(saved).toMatchObject({ category: 'torque_tool', status: 'active' })
})

test('Appointment Reminders: sending with no provider says nothing was sent and records nothing', async ({ page }) => {
  const email = 'frontdesk@salisauto.sa'
  const token = await apiToken(page, 'owner@salisauto.sa')
  const customers = await apiGet<{ rows: { _id: string; name: string }[] }>(page, token, '/customers?pageSize=1')
  const customer = customers.rows[0]!
  const created = await apiPost(page, token, '/appointments', {
    scheduledDate: '2031-04-02',
    timeLabel: '10:00 AM',
    startMinute: 600,
    durationMins: 30,
    customerId: customer._id,
    customerName: customer.name,
    vehicleLabel: 'Toyota Camry 2021',
    plate: 'E2E 7788',
    serviceLabel: 'Oil change',
    bay: 'Bay E2E',
  })
  expect(created.status()).toBe(201)
  const appointmentId = ((await created.json()) as { _id: string })._id

  await signInLive(page, email)
  await page.goto('/appointment-reminders')
  const row = await tableRow(page, 'E2E 7788')
  await row.getByRole('button', { name: /Send SMS/ }).click()
  await expect(page.getByText('Not sent: no messaging provider is configured')).toBeVisible()
  await expect(row.getByText('None sent')).toBeVisible()

  const frontdesk = await apiToken(page, email)
  const list = await apiGet<{ rows: { appointmentId: string; reminders: number }[] }>(
    page,
    frontdesk,
    '/appointments/reminders?today=2031-04-01',
  )
  expect(list.rows.find((r) => r.appointmentId === appointmentId)?.reminders).toBe(0)
})

test('Barcode Scanner: a typed job card code resolves to the recorded job', async ({ page }) => {
  const email = 'parts@salisauto.sa'
  await signInLive(page, email)
  await page.goto('/barcode-scanner')
  await page.getByLabel('Code to look up').fill('a3f8b2c1')
  await page.getByRole('button', { name: /Look Up/ }).click()
  await expect(page.getByRole('cell', { name: 'A3F8B2C1' })).toBeVisible()
})

test('the read-only pack AC screens render their live aggregates', async ({ page }) => {
  await signInLive(page, 'owner@salisauto.sa')
  const screens: [string, string][] = [
    ['/live-service-tracking', 'Tracked Jobs'],
    ['/quality-control', 'Checks This Month'],
    ['/video-estimates', 'With a video walkthrough'],
    ['/vehicle-checklist', 'Checklists Today'],
    ['/digital-vehicle-walkaround', 'Walkarounds Today'],
    ['/diagnostics-obd-hub', 'OBD bridge not configured'],
    ['/service-templates', 'Canned Jobs'],
  ]
  for (const [route, text] of screens) {
    await page.goto(route)
    await expect(page.getByText(text).first(), route).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText(/Connect the API to read/), route).toHaveCount(0)
  }
})
