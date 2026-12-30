/** BOARD-066 — Today's arrivals (`Arrivals.dc.html`) over the real API. A
 *  customer books from their own account with a note; the front desk finds it
 *  under Online requests and accepts it. A booking whose time has passed shows
 *  late, and is marked a no-show. A demo build has no board to read, so the
 *  lists are scanned here: both themes and directions, on a phone and a desk. */
import AxeBuilder from '@axe-core/playwright'
import { minuteOfDay, type CustomerBookingMade, type CustomerBookingOptions, type CustomerBookingSlots } from '../../../packages/contract/src'
import { apiToken, expect, test, uniq } from './fixtures'
import { riyadhToday } from './e2e-org'

const DESK = 'frontdesk@salisauto.sa'
const CUSTOMER = 'ahmed@example.sa'

test('the desk accepts a customer’s request and marks a late booking a no-show', async ({ page, request, signIn }, info) => {
  test.setTimeout(150_000)
  const stamp = uniq(info)
  const desk = { authorization: `Bearer ${await apiToken(request, DESK)}` }
  const customer = { authorization: `Bearer ${await apiToken(request, CUSTOMER)}` }
  const book = async (data: { timeLabel: string } & Record<string, unknown>) => {
    const res = await request.post('/api/v1/appointments', {
      headers: desk,
      data: { startMinute: minuteOfDay(data.timeLabel), durationMins: 5, vehicleLabel: 'Toyota Camry 2022', plate: 'RUH 4821', bay: `Arrivals ${stamp}`, ...data },
    })
    expect(res.status(), await res.text()).toBe(201)
    return ((await res.json()) as { _id: string })._id
  }
  const read = async (id: string) =>
    (await (await request.get(`/api/v1/appointments/${id}`, { headers: desk })).json()) as { status: string }

  /* The customer's own booking page decides the bay, so the time is one it offers. */
  const customerReads = async <T,>(path: string) => {
    const res = await request.get(`/api/v1${path}`, { headers: customer })
    expect(res.status(), await res.text()).toBe(200)
    return (await res.json()) as T
  }
  const options = await customerReads<CustomerBookingOptions>('/customer-app/booking')
  const serviceId = options.services[0]!.id
  const scheduledDate = options.days.filter((day) => !day.closed).at(-1)!.date
  const { slots } = await customerReads<CustomerBookingSlots>(`/customer-app/booking/slots?date=${scheduledDate}&serviceIds=${serviceId}`)
  const cars = await customerReads<{ rows: { _id: string }[] }>('/vehicles?pageSize=1')
  const note = `Noise over speed bumps ${stamp}`
  const requested = await request.post('/api/v1/customer-app/bookings', {
    headers: customer,
    data: {
      vehicleId: cars.rows[0]!._id,
      serviceIds: [serviceId],
      scheduledDate,
      startMinute: slots.find((slot) => slot.state === 'open')!.startMinute,
      notes: note,
    },
  })
  expect(requested.status(), await requested.text()).toBe(201)
  const asked = ((await requested.json()) as CustomerBookingMade).id
  const lateName = `Late ${stamp}`
  const late = await book({
    scheduledDate: riyadhToday(),
    timeLabel: '12:00 AM',
    customerName: lateName,
    serviceLabel: 'Brake inspection',
    status: 'confirmed',
  })

  await signIn(page, DESK)
  await page.goto('/reception-queue')
  const row = page.getByRole('row').filter({ hasText: lateName })
  await expect(row).toContainText('Late ·')

  for (const [language, theme, width] of [
    ['ar', 'dark', 390],
    ['en', 'light', 390],
    ['en', 'dark', 1280],
    ['ar', 'light', 1280],
    ['en', 'light', 1280],
  ] as const) {
    await page.setViewportSize({ width, height: 900 })
    /* An init script, since the lane's own one pins English on every load. */
    await page.addInitScript(
      ([l, m]) => {
        localStorage.setItem('salis-lang', l)
        localStorage.setItem('salis-theme', m)
      },
      [language, theme] as const,
    )
    for (const view of ['arrivals', 'requests'] as const) {
      await page.goto(view === 'requests' ? '/reception-queue?view=requests' : '/reception-queue')
      await expect(page.locator('html')).toHaveAttribute('dir', language === 'ar' ? 'rtl' : 'ltr')
      await expect(page.getByText(view === 'requests' ? `“${note}”` : lateName)).toBeVisible()
      const where = `${language} ${theme} ${width} ${view}`
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), where).toEqual([])
      const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(sideways, where).toBeLessThanOrEqual(1)
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/ar-${where.replaceAll(' ', '-')}.png`, fullPage: true })
    }
  }

  /* Accept: the booking is confirmed and leaves the list. */
  await page.goto('/reception-queue?view=requests')
  const card = page.getByRole('listitem').filter({ hasText: note })
  await card.getByRole('button', { name: 'Accept' }).click()
  await expect(card).toHaveCount(0)
  await expect.poll(async () => (await read(asked)).status).toBe('confirmed')

  /* No-show: asked first, then final. */
  await page.getByRole('tab', { name: 'Arrivals', exact: true }).click()
  await row.getByRole('button', { name: 'Reschedule' }).click()
  const form = page.getByRole('dialog')
  await expect(form.getByText(lateName).or(form.locator(`input[value="${lateName}"]`)).first()).toBeVisible()
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/ar-reschedule.png` })
  await page.keyboard.press('Escape')
  await expect(form).toHaveCount(0)
  await row.getByRole('button', { name: 'No-show' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Mark no-show' }).click()
  await expect(row.getByRole('button', { name: 'Book again' })).toBeVisible()
  expect((await read(late)).status).toBe('no-show')

  /* A customer may hold only a few visits to come; leave them for the next spec. */
  const cancelled = await request.patch(`/api/v1/appointments/${asked}`, { headers: desk, data: { status: 'cancelled' } })
  expect(cancelled.status(), await cancelled.text()).toBe(200)
})
