/** The booking page books a customer on record for their own car, inside the
 *  workshop's hours, with its reminders (`BookAppointment.dc.html`).
 *  What it saves is read back from the API: the car on file, the services with
 *  their total, the note, the booking's number, the suggested bay, and the reminders on the reminder list. */
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './fixtures'
import type { APIRequestContext } from '@playwright/test'
import { E2E_LOGIN, E2E_SEED, e2eToken, freeSlots, listAppointments, riyadhDateOffset } from './e2e-org'

type Hours = { day: number; closed: boolean; opensAt: string | null; closesAt: string | null }[] | null

/** Save the organization's hours over the version on file, and return the
 *  hours that were there. */
async function swapHours(request: APIRequestContext, businessHours: Hours): Promise<Hours> {
  const headers = { authorization: `Bearer ${await e2eToken(request, 'owner')}` }
  const { org } = (await (await request.get('/api/v1/org-settings', { headers })).json()) as {
    org: { _version: number; businessHours: Hours } | null
  }
  const data = { businessHours, ...(org ? { _version: org._version } : {}) }
  const res = await request.patch('/api/v1/org-settings/org', { headers, data })
  expect(res.ok(), await res.text()).toBe(true)
  return org?.businessHours ?? null
}

/** The hours before the test, put back whatever happens. */
let before: { hours: Hours } | null = null
test.afterEach(async ({ request }) => {
  if (before) await swapHours(request, before.hours)
  before = null
})

const CLOSED_IN = 5
const BOOK_IN = 3

test('the front desk books a customer on record, with the suggested bay and reminders', async ({ page, request, signIn }) => {
  test.setTimeout(120_000)
  const token = await e2eToken(request, 'frontdesk')
  const desk = { authorization: `Bearer ${token}` }
  const date = riyadhDateOffset(BOOK_IN)
  const closedDay = new Date(`${riyadhDateOffset(CLOSED_IN)}T12:00:00Z`).getUTCDay()

  before = {
    hours: await swapHours(
      request,
      [0, 1, 2, 3, 4, 5, 6].map((day) =>
        day === closedDay
          ? { day, closed: true, opensAt: null, closesAt: null }
          : { day, closed: false, opensAt: '07:00', closesAt: '21:00' },
      ),
    ),
  }

  const [slot] = await freeSlots(request, token, { date, bay: 'Bay 1', count: 1, durationMins: 90 })
  await signIn(page, E2E_LOGIN.frontdesk)
  await page.goto('/book-appointment')
  const main = page.getByRole('main')

  await main.getByLabel('Customer').fill(E2E_SEED.customerSalim)
  await main.getByRole('option', { name: E2E_SEED.customerSalim }).click()
  await expect(main.getByText(E2E_SEED.plateSalim)).toBeVisible()

  /* Two services: 60 + 30 minutes, 450.00 + 180.50. */
  await main.getByRole('checkbox', { name: /^E2E Maintenance/ }).click()
  await main.getByRole('checkbox', { name: /^E2E Diagnostics/ }).click()
  await expect(main.getByLabel(/^Duration/)).toHaveValue('90')
  const summary = main.getByRole('complementary', { name: 'Summary' })
  await expect(summary).toContainText('from 630.50 SAR')
  await summary.getByLabel(/^Notes/).fill('Noise from the front')
  const days = main.getByRole('radiogroup', { name: 'Day' }).getByRole('radio')
  await expect(days.nth(CLOSED_IN)).toHaveAttribute('aria-disabled', 'true')
  await expect(days.nth(CLOSED_IN)).toContainText('Closed')
  await days.nth(BOOK_IN).click()
  const times = main.getByRole('radiogroup', { name: 'Time' })
  await expect(times.getByRole('radio')).toHaveCount(28)
  await expect(times.getByRole('radio').last()).toHaveAccessibleName('8:30 PM · Ends after closing')
  await times.getByRole('radio', { name: new RegExp(`^${slot}`) }).click()

  /* The page as filled in: the demo build has no customer, bay or hours, so
   * this is the one place these cards are scanned. */
  const suggestion = main.getByRole('region', { name: 'Suggestion only' })
  await expect(suggestion).toContainText('free for the whole visit')
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  await suggestion.getByRole('button', { name: 'Use this suggestion' }).click()
  /* The bay picker is a select whose option value is the bay's row id and
   * whose label carries its names; the saved booking carries its English name. */
  const bayId = await main.getByLabel(/^Bay/).inputValue()
  expect(bayId, 'the suggestion picked a bay').not.toBe('')
  const bays = (await (
    await request.get('/api/v1/service-bays?pageSize=200', { headers: desk })
  ).json()) as { rows: { _id: string; name: string }[] }
  const bay = bays.rows.find((row) => row._id === bayId)?.name
  expect(bay, 'the picked bay is one of the organization bays').toBeTruthy()

  await expect(main.getByRole('checkbox', { name: /WhatsApp 1 day before/ })).toBeChecked()
  await expect(main.getByRole('checkbox', { name: /SMS 2 hours before/ })).toBeChecked()
  const sent = page.waitForRequest((req) => req.method() === 'POST' && req.url().endsWith('/api/v1/appointments'))
  await main.getByRole('button', { name: 'Confirm booking' }).click()
  /* The list does not serve the links, so they are read from what was sent. */
  expect((await sent).postDataJSON()).toMatchObject({ customerId: expect.any(String), vehicleId: expect.any(String) })
  await expect(main.getByText('Booking made')).toBeVisible()
  await expect(main.getByText('Reminders added to the list. Staff send them when they fall due.')).toBeVisible()

  const saved = (await listAppointments(request, token)).find(
    (row) => row.scheduledDate === date && row.time === slot && row.bay === bay && row.plate === E2E_SEED.plateSalim,
  )
  expect(saved, 'the booking is on the list').toBeTruthy()
  const row = (await (await request.get(`/api/v1/appointments/${saved!._id}`, { headers: desk })).json()) as {
    svc: string
    mins: number
    notes: string
    number: string
    estimateHalalas: number
    services: { label: string }[]
  }
  expect(row).toMatchObject({ svc: 'E2E Maintenance + E2E Diagnostics', mins: 90, notes: 'Noise from the front', estimateHalalas: 63050 })
  expect(row.services.map((service) => service.label)).toEqual(['E2E Maintenance', 'E2E Diagnostics'])
  expect(row.number).toMatch(/^APT-\d{2}-\d{5,}$/)
  await expect(main.getByText(row.number)).toBeVisible()
  const { rows } = (await (await request.get('/api/v1/appointment-reminders?status=queued', { headers: desk })).json()) as {
    rows: { appointmentId: string; channel: string; offsetMinutes: number }[]
  }
  expect(
    rows
      .filter((row) => row.appointmentId === saved!._id)
      .map((row) => `${row.channel} ${row.offsetMinutes}`)
      .sort(),
  ).toEqual(['sms 120', 'whatsapp 1440'])
})
