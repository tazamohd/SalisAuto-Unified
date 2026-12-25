/** WF2 (8.2.14) — an appointment is checked in and becomes a job card.
 *
 *  How the app actually runs this (a wording difference recorded in the PR):
 *  the *booking* is what becomes the job card — its edit modal's "Open Job
 *  Card" (`POST /appointments/:id/job-card`) copies the customer, vehicle and
 *  plate onto a new card at the Check-In stage and marks the booking kept —
 *  and the check-in screen then *completes* that card (`POST
 *  /jobs/:id/transition` to inspection, carrying the odometer and fuel). So
 *  this spec drives both halves: open the card from the booking, then
 *  complete the check-in, and proves each state change through the API.
 *
 *  Setup books the appointment through the API as the seeded front desk, two
 *  Riyadh days out at a slot the appointments collection says is free in Bay 2
 *  that day (freeSlots), against the seeded customer so the card carries a
 *  real customer id.
 */
import type { APIRequestContext } from '@playwright/test'
import { apiToken, expect, test, uniq } from './fixtures'
import { E2E_LOGIN, E2E_SEED, freeSlots, riyadhDateOffset, stepCalendarTo } from './e2e-org'

test.describe('WF2 — an appointment is checked in and becomes a job card', () => {
  test('open the job card from the booking, then complete its check-in', async ({ page, request, signIn }, testInfo) => {
    test.setTimeout(150_000)

    const stamp = uniq(testInfo)
    const plate = `RNG ${stamp.slice(-4)}`
    const date = riyadhDateOffset(2)
    const token = await apiToken(request, E2E_LOGIN.frontdesk)
    const slot = (await freeSlots(request, token, { date, bay: 'Bay 2', count: 1 }))[0]!

    /* ── Setup: the booking, on the seeded customer, through the API. */
    const customers = await request.get('/api/v1/customers?pageSize=100', {
      headers: { authorization: `Bearer ${token}` },
    })
    expect(customers.status(), 'read customers').toBe(200)
    const salim = ((await customers.json()) as { rows: { name: string; _id: string }[] }).rows.find(
      (row) => row.name === E2E_SEED.customerSalim,
    )
    expect(salim, 'the seeded customer exists in the e2e organization').toBeTruthy()

    const slotMinute =
      (Number(slot.split(':')[0]) % 12) * 60 + Number(slot.split(':')[1].slice(0, 2)) + (slot.endsWith('PM') ? 12 * 60 : 0)
    const created = await request.post('/api/v1/appointments', {
      headers: { authorization: `Bearer ${token}` },
      data: {
        customerId: salim!._id,
        customerName: E2E_SEED.customerSalim,
        vehicleLabel: E2E_SEED.vehicleSalim,
        plate,
        serviceLabel: 'E2E Maintenance',
        scheduledDate: date,
        timeLabel: slot,
        startMinute: slotMinute,
        durationMins: 60,
        bay: 'Bay 2',
      },
    })
    expect(created.status(), `create appointment: ${await created.text()}`).toBe(201)
    const appointment = (await created.json()) as { _id: string }

    /* ── The booking becomes a job card: Open Job Card from its edit modal. */
    await signIn(page, E2E_LOGIN.frontdesk)
    await page.goto('/appointment-calendar')
    await expect(page.getByRole('heading', { name: 'Appointment Schedule' })).toBeVisible()
    // The board has answered for today before the day-hop starts:
    // "Bookings · N" is its own data-loaded signal. Each hop reads that day
    // alone (`filter[scheduledDate]`), so the block assertion after the hops
    // waits for the booking's day to load.
    await expect(page.getByText(/^Bookings · \d+$/)).toBeVisible()

    const esc = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const block = page.getByRole('button', {
      name: new RegExp(`^${esc(E2E_SEED.customerSalim)} · ${esc(slot)}($| · )`),
    })
    await stepCalendarTo(page, date)
    await expect(block.first()).toBeVisible()
    await block.first().click()

    // The booking is awaiting and live, so the panel offers Confirm booking;
    // Reschedule opens the same edit modal without changing anything.
    await page.getByRole('button', { name: 'Reschedule' }).click()
    const dialog = page.getByRole('dialog', { name: 'Edit Appointment' })
    await expect(dialog).toBeVisible()

    // The Open Job Card hand-off section, prefilled from the booking. Its
    // Service select is a different control from the booking form's Service
    // field, so scope to the section (a named region) before touching either.
    const handoff = dialog.getByRole('region', { name: 'Open Job Card' })
    await expect(handoff.getByLabel('Service')).toHaveValue('maintenance')
    await handoff.getByRole('button', { name: 'Open Job Card' }).click()

    // The toast names the new card and the app lands on its detail page.
    await expect(page.getByText('New Job Card')).toBeVisible()
    await page.waitForURL(/\/job-card-detail\?id=/)
    const code = new URL(page.url()).searchParams.get('id')!
    expect(code.length).toBeGreaterThan(0)

    // The server's own records: the card exists at check-in carrying the
    // booking's customer, and the booking is completed (kept).
    const job = await readJob(request, token, code)
    expect(job.stage).toBe('checkin')
    expect(job.st).toBe('pending')
    expect(job.cust).toBe(E2E_SEED.customerSalim)
    expect(job.customerId).toBe(salim!._id)
    const appointmentAfter = await readAppointment(request, token, appointment._id)
    expect(appointmentAfter.status).toBe('completed')

    /* ── The check-in completes the card and moves it to inspection. */
    await page.getByRole('button', { name: 'Continue check-in' }).click()
    await page.waitForURL(/\/workshop-check-in\?id=/)
    await expect(page.getByRole('heading', { name: 'Vehicle Check-In' })).toBeVisible()

    await page.locator('#odometer').fill('52000')
    await page.getByRole('radio', { name: 'Empty' }).click()
    await page.getByLabel('Reported Issues').fill('Grinding noise when braking.')

    // The button's accessible name carries both languages (a Bilingual), so
    // match on the English half only.
    const transition = page.waitForResponse(
      (response) => response.url().includes('/transition') && response.request().method() === 'POST',
    )
    await page.getByRole('button', { name: /Complete Check-In/ }).click()
    expect((await transition).status(), 'the check-in transition').toBe(200)

    await page.waitForURL(/\/workshop-inspection\?id=/)
    const jobAfter = await readJob(request, token, code)
    expect(jobAfter.stage).toBe('inspection')
    expect(jobAfter.st).toBe('in_progress')
  })

  async function readJob(request: APIRequestContext, token: string, code: string): Promise<{ stage: string; st: string; cust: string; customerId: string | null }> {
    const res = await request.get(`/api/v1/jobs/${encodeURIComponent(code)}`, {
      headers: { authorization: `Bearer ${token}` },
    })
    expect(res.status(), `read job ${code}`).toBe(200)
    return (await res.json()) as { stage: string; st: string; cust: string; customerId: string | null }
  }

  async function readAppointment(request: APIRequestContext, token: string, id: string): Promise<{ status: string }> {
    const res = await request.get(`/api/v1/appointments/${encodeURIComponent(id)}`, {
      headers: { authorization: `Bearer ${token}` },
    })
    expect(res.status(), `read appointment ${id}`).toBe(200)
    return (await res.json()) as { status: string }
  }
})
