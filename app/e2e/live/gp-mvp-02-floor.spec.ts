import type { APIRequestContext, Browser, Page } from '@playwright/test'
import { DEMO_PASSWORD } from '../../../packages/contract/src/demo'
import { apiCreateCustomer, apiToken, expect, freshEnglishPage, test, uniq, uniquePhone } from './fixtures'

/** Live lane: GP-MVP-02 on the shop floor — the steps the two long walks
 *  (`journey.full`, `workshop-full-flow`) start after.
 *
 *  Those walks open the job card through the API and begin at check-in, and
 *  neither runs a technician's clock or a parts request. This spec covers the
 *  steps of `project-control/mvp/MVP_JOURNEY_MANIFEST.md` they leave out, each
 *  through the screen the role that takes it actually uses, with the server
 *  read back after every one:
 *
 *    CYC-01  the receptionist books the car on the Appointments list
 *    CYC-02  and, when the car arrives, opens the job card from that booking —
 *            the card carries the booking's customer, car and technician, and
 *            the booking is marked kept
 *    CYC-10  the technician clocks on, starts the job timer on that card and
 *            stops it — the time is on the server against the card
 *    CYC-09  the technician asks for a part on the card; the storekeeper
 *            approves it and issues it from stock — stock on hand drops by
 *            the quantity issued
 *
 *  Set up through the API: the customer and their registered car (the
 *  persistence of those forms is `customer-persistence` and
 *  `sal-write-integrity`), and one shop setting — who may approve part
 *  requests (D-096). The seed leaves that decision open on purpose, and with
 *  it open no role may approve; the owner records it here the way a shop does
 *  in Settings, before anyone asks for a part. */

const FRONTDESK = 'frontdesk@salisauto.sa'
const TECHNICIAN = 'tech@salisauto.sa'
const PARTS = 'parts@salisauto.sa'
/** The seeded technician row the demo technician login maps to (`scripts/seed.ts`). */
const TECHNICIAN_NAME = 'Saeed Al-Zahrani'
/** A part the seed stocks, so it can be issued from the shelf. */
const STOCKED_PART = 'Brake Pads (Front)'

interface Session {
  page: Page
  close: () => Promise<void>
}

/** One browser context per role: no token or cache crosses between them.
 *  `landing` is where the role's sign-in lands (the technician lands on the
 *  portal, every other role here on the dashboard). */
async function signedInAs(browser: Browser, baseURL: string, email: string, landing: RegExp = /\/dashboard/): Promise<Session> {
  const { context, page } = await freshEnglishPage(browser, baseURL)
  await page.goto('/login')
  await page.locator('#email').fill(email)
  await page.locator('#pw').fill(DEMO_PASSWORD)
  await page.getByRole('button', { name: 'Sign In', exact: true }).click()
  await expect(page).toHaveURL(landing)
  return { page, close: () => context.close() }
}

async function apiGet<T>(request: APIRequestContext, token: string, path: string): Promise<T> {
  const res = await request.get(`/api/v1${path}`, { headers: { authorization: `Bearer ${token}` } })
  expect(res.status(), `GET ${path}: ${await res.text()}`).toBe(200)
  return (await res.json()) as T
}

interface Row {
  _id: string
  [key: string]: unknown
}

test.describe('Live API — GP-MVP-02 on the floor: booking to job card, clock, parts', () => {
  test('book, open the card from the booking, time the work and issue a part', async ({ page, browser, baseURL }, testInfo) => {
    test.setTimeout(6 * 60_000)
    const stamp = uniq(testInfo)
    const customerName = `Floor Walk ${stamp}`
    const plate = `FW ${stamp.slice(-6)}`
    /* Bay names are free text until a shop sets its bays up. A bay of its own
     * keeps this run clear of every earlier run's booking: the bay-and-slot
     * clash rule is org-wide, and the latest slot of today is the same slot
     * every run picks. */
    const bay = `Bay ${stamp.slice(-5)}`

    /* ---- Setup through the API. */
    const ownerToken = await apiToken(page.request)
    const frontdeskToken = await apiToken(page.request, FRONTDESK)
    const techToken = await apiToken(page.request, TECHNICIAN)
    const customer = await apiCreateCustomer(page.request, frontdeskToken, { name: customerName, phone: uniquePhone(stamp) })
    const vehicle = await page.request.post('/api/v1/vehicles', {
      headers: { authorization: `Bearer ${frontdeskToken}` },
      data: { plate, makeModel: 'Toyota Camry 2024', customerId: customer._id },
    })
    expect(vehicle.status(), `setup vehicle: ${await vehicle.text()}`).toBe(201)
    const decided = await page.request.put('/api/v1/org-decisions/inventory.partRequestApproverRoles', {
      headers: { authorization: `Bearer ${ownerToken}` },
      data: { value: ['parts', 'manager'] },
    })
    expect(decided.status(), `setup D-096: ${await decided.text()}`).toBe(200)

    const sessions: Session[] = []
    const as = async (email: string, landing?: RegExp) => {
      const session = await signedInAs(browser, baseURL!, email, landing)
      sessions.push(session)
      return session.page
    }

    try {
      /* ---- CYC-01: the receptionist books the car on the Appointments list. */
      const desk = await as(FRONTDESK)
      await desk.goto('/appointments')
      await desk.getByRole('button', { name: 'New Appointment' }).click()
      const booking = desk.getByRole('dialog', { name: 'New Appointment' })
      await booking.getByRole('combobox', { name: 'Customer' }).fill(customerName)
      await desk.getByRole('listbox', { name: 'Suggestions' }).getByRole('option', { name: new RegExp(customerName) }).click()
      await booking.getByRole('combobox', { name: 'Registered vehicle' }).selectOption({ label: `${plate} · Toyota Camry 2024` })
      await booking.getByRole('combobox', { name: 'Service' }).selectOption({ label: 'Maintenance' })
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date())
      await booking.getByRole('textbox', { name: 'Date' }).fill(today)
      const times = await booking.getByRole('combobox', { name: 'Time' }).locator('option').allTextContents()
      await booking.getByRole('combobox', { name: 'Time' }).selectOption({ label: times[times.length - 1]! })
      await booking.getByRole('combobox', { name: 'Bay' }).fill(bay)
      await booking.getByRole('combobox', { name: 'Technician' }).selectOption({ label: TECHNICIAN_NAME })
      await booking.getByRole('button', { name: 'Book Appointment' }).last().click()
      await expect(booking).toBeHidden()
      /* The front desk finds the booking by searching for it. The list is
       * searched and paged on the server: the shared database holds more
       * than one page of bookings, and the last slot of the day sorts past
       * page 1 — where the list used to stop, showing no more than 25. */
      await desk.getByRole('searchbox', { name: 'Search appointments' }).fill(customerName)
      const row = desk.getByRole('row', { name: new RegExp(customerName) })
      await expect(row).toBeVisible()

      /* On the server: one booking, unconfirmed, for this car, bay and technician. */
      const booked = await apiGet<{ rows: Row[] }>(
        desk.request,
        frontdeskToken,
        `/appointments?q=${encodeURIComponent(customerName)}&pageSize=200`,
      )
      const mine = booked.rows.filter((r) => r.cust === customerName)
      expect(mine, 'exactly one booking for the walk').toHaveLength(1)
      expect(mine[0]).toMatchObject({ plate, bay, tech: TECHNICIAN_NAME, status: 'awaiting' })

      /* ---- CYC-02: the car arrives; the booking opens the job card. A row of
       *      the list opens the same editor the calendar does. */
      await row.click()
      const editor = desk.getByRole('dialog')
      const openCard = editor.getByRole('region', { name: 'Open Job Card' })
      await expect(openCard).toBeVisible()
      await openCard.getByRole('button', { name: 'Open Job Card' }).click()
      await expect(desk).toHaveURL(/\/job-card-detail\?id=/)
      const code = new URL(desk.url()).searchParams.get('id')!
      await expect(desk.getByRole('heading', { level: 1, name: code })).toBeVisible()
      await expect(desk.getByText(customerName).first()).toBeVisible()

      const card = await apiGet<Row>(desk.request, frontdeskToken, `/jobs/${encodeURIComponent(code)}`)
      expect(card).toMatchObject({ stage: 'checkin', customerId: customer._id })
      /* The booking's words travel with it: the service booked is the card's
       * reason for the visit, and the card shows it to whoever works it. */
      expect(card.complaint, 'the booked service on the card').toBe('Maintenance')
      await expect(desk.getByText('Reason for visit')).toBeVisible()
      const kept = await apiGet<{ rows: Row[] }>(
        desk.request,
        frontdeskToken,
        `/appointments?q=${encodeURIComponent(customerName)}&pageSize=200`,
      )
      expect(kept.rows.find((r) => r.cust === customerName)?.status, 'the booking is marked kept').toBe('completed')

      /* ---- CYC-10: the technician clocks on, then times the work on the card
       *      the booking handed to them. */
      const tech = await as(TECHNICIAN, /\/technician-portal/)
      await expect(tech.getByRole('link', { name: new RegExp(code) })).toBeVisible()
      await tech.goto('/technician-portal-time-clock')
      const clockIn = tech.getByRole('button', { name: 'Clock In' })
      const clockOut = tech.getByRole('button', { name: 'Clock Out' })
      await expect(clockIn.or(clockOut)).toBeVisible()
      if (await clockIn.isVisible()) await clockIn.click()
      await expect(clockOut).toBeVisible()

      await tech.goto('/technician-portal-job-timer')
      const job = tech.getByRole('combobox', { name: 'Job' })
      const option = job.locator('option', { hasText: code })
      await expect(option).toHaveCount(1)
      await job.selectOption((await option.getAttribute('value'))!)
      await tech.getByRole('button', { name: 'Start' }).click()
      await expect(tech.getByText('Running')).toBeVisible()
      /* `current` answers the technician's state; `entry` is the running timer. */
      const running = await apiGet<{ entry: Row | null }>(tech.request, techToken, '/job-timer/current')
      expect(running.entry, 'the running timer is on the server').not.toBeNull()
      expect(JSON.stringify(running.entry)).toContain(code)

      /* Stopping answers the stopped entry as the server recorded it. */
      const stopped = tech.waitForResponse((r) => r.url().endsWith('/job-timer/stop') && r.request().method() === 'POST')
      await tech.getByRole('button', { name: 'Stop' }).click()
      const stoppedRes = await stopped
      expect(stoppedRes.status(), 'stop the job timer').toBe(200)
      const stoppedEntry = ((await stoppedRes.json()) as { entry: Row }).entry
      expect(stoppedEntry.status).toBe('stopped')
      expect(JSON.stringify(stoppedEntry)).toContain(code)
      await expect(tech.getByRole('button', { name: 'Start' })).toBeVisible()
      await expect
        .poll(async () => (await apiGet<{ entry: Row | null }>(tech.request, techToken, '/job-timer/current')).entry)
        .toBeNull()

      /* ---- CYC-09: the technician asks for a stocked part on the card. */
      const stock = await apiGet<{ rows: Row[] }>(
        tech.request,
        ownerToken,
        `/inventory?q=${encodeURIComponent(STOCKED_PART)}&pageSize=50`,
      )
      const part = stock.rows.find((r) => r.name === STOCKED_PART)
      expect(part, `the seed stocks ${STOCKED_PART}`).toBeTruthy()
      const sku = String(part!.sku)
      const onHandBefore = Number(part!.stock)
      expect(onHandBefore, 'there is stock to issue').toBeGreaterThan(0)

      const reason = `Pads worn to the indicator · ${code}`
      await tech.goto('/technician-portal-parts')
      const jobPick = tech.getByRole('combobox', { name: 'Job' })
      const jobOption = jobPick.locator('option', { hasText: code })
      await expect(jobOption).toHaveCount(1)
      await jobPick.selectOption((await jobOption.getAttribute('value'))!)
      await tech.getByRole('textbox', { name: 'Part needed' }).fill(STOCKED_PART)
      await tech.getByRole('textbox', { name: 'SKU (if known)' }).fill(sku)
      await tech.getByRole('spinbutton', { name: 'Qty' }).fill('1')
      await tech.getByRole('textbox', { name: 'Reason' }).fill(reason)
      await tech.getByRole('button', { name: 'Send request' }).click()
      await expect(tech.getByRole('cell', { name: reason })).toBeVisible()
      const requestOn = async (): Promise<Row | undefined> => {
        const queue = await apiGet<{ rows: Row[] }>(tech.request, ownerToken, '/part-requests')
        return queue.rows.find((r) => JSON.stringify(r).includes(code))
      }
      expect((await requestOn())?.status, 'the request is on the server, awaiting a decision').toBe('requested')

      /* ---- The storekeeper approves the request and issues it from stock. */
      const store = await as(PARTS)
      await store.goto('/inventory-management')
      const requestRow = store.getByRole('row', { name: new RegExp(code) })
      await expect(requestRow).toBeVisible()
      await requestRow.getByRole('button', { name: 'Approve' }).click()
      await requestRow.getByRole('button', { name: 'Issue from stock' }).click()
      const issue = store.getByRole('dialog', { name: 'Issue part from stock' })
      await expect(issue.getByRole('textbox', { name: 'Part SKU' })).toHaveValue(sku)
      await issue.getByRole('button', { name: 'Issue from stock' }).click()
      await expect(issue).toBeHidden()

      /* On the server: the request is issued, and the shelf holds one fewer. */
      await expect
        .poll(async () => {
          const after = await apiGet<{ rows: Row[] }>(
            store.request,
            ownerToken,
            `/inventory?q=${encodeURIComponent(STOCKED_PART)}&pageSize=50`,
          )
          return Number(after.rows.find((r) => r.sku === sku)?.stock)
        }, { message: `${STOCKED_PART} on hand after the issue` })
        .toBe(onHandBefore - 1)
      expect((await requestOn())?.status, 'the request is issued').toBe('issued')

      /* The technician's shift ends: a rerun starts from a closed clock. */
      await tech.goto('/technician-portal-time-clock')
      await tech.getByRole('button', { name: 'Clock Out' }).click()
      await expect(tech.getByRole('button', { name: 'Clock In' })).toBeVisible()

      /* ---- The card on a phone, in Arabic: the front desk reads the same
       *      card right to left, its reason for the visit included. Its own
       *      context with no English init script (that one re-seeds English
       *      on every load): signed in in English, then switched. */
      const phoneContext = await browser.newContext({
        baseURL,
        storageState: { cookies: [], origins: [] },
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      })
      sessions.push({ page: await phoneContext.newPage(), close: () => phoneContext.close() })
      const phone = sessions.at(-1)!.page
      await phone.goto('/login')
      await phone.evaluate(() => localStorage.setItem('salis-lang', 'en'))
      /* The language is read when the page loads: reload so the form is in
       *  English before its English button is looked up. */
      await phone.goto('/login')
      await phone.locator('#email').fill(FRONTDESK)
      await phone.locator('#pw').fill(DEMO_PASSWORD)
      await phone.getByRole('button', { name: 'Sign In', exact: true }).click()
      await expect(phone).toHaveURL(/\/dashboard/)
      await phone.evaluate(() => localStorage.setItem('salis-lang', 'ar'))
      await phone.goto(`/job-card-detail?id=${encodeURIComponent(code)}`)
      await expect(phone.locator('html')).toHaveAttribute('dir', 'rtl')
      await expect(phone.getByRole('heading', { level: 1, name: code })).toBeVisible()
      await expect(phone.getByText('سبب الزيارة')).toBeVisible()
    } finally {
      for (const session of sessions) await session.close()
    }
  })
})
