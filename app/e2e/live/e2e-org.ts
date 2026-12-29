/** Shared facts and setup helpers for the MVP scenario specs (8.2.2–8.2.20).
 *
 *  The scenarios sign in as the seven logins `server/scripts/seed-e2e.ts`
 *  writes, so the data every spec sees is exactly that seed plus what the
 *  spec itself creates — never the demo tenant's design fixtures, never
 *  another spec's leftovers. Emails live here rather than being retyped in
 *  nine files; the seed and this file name each other in their headers.
 *
 *  Dates: "today" in this product is the organization's time zone, which for
 *  the seeded e2e org is the hard default — Asia/Riyadh — so specs book and
 *  close "today" using `riyadhToday()`, never the runner's local date.
 */
import type { APIRequestContext, Page } from '@playwright/test'
import { DEMO_PASSWORD } from '../../../packages/contract/src/demo'
import { INSPECTION_CHECKLIST } from '../../../packages/contract/src/entities/inspection-points'
import { expect, newCardPlate } from './fixtures'

/** The seven e2e logins, by role. Mirrors `E2E_USERS` in the seed script. */
export const E2E_LOGIN = {
  owner: 'e2e-owner@salisauto.sa',
  frontdesk: 'e2e-frontdesk@salisauto.sa',
  advisor: 'e2e-advisor@salisauto.sa',
  technician: 'e2e-tech@salisauto.sa',
  parts: 'e2e-parts@salisauto.sa',
  accountant: 'e2e-finance@salisauto.sa',
  hr: 'e2e-hr@salisauto.sa',
} as const

/** Sign in through the real login form, waiting for the landing page the
 *  role actually gets. The shared fixture's `signIn` waits for /dashboard,
 *  which is where staff land — but the technician lands on their portal, so
 *  specs that sign in as the technician use this instead. Same proof of a
 *  live session: a refresh token (or the cookie-session hint) that demo mode
 *  never writes. */
export async function signInTo(page: Page, email: string, landing: RegExp): Promise<void> {
  await page.goto('/login')
  await page.locator('#email').fill(email)
  await page.locator('#pw').fill(DEMO_PASSWORD)
  await page.getByRole('button', { name: 'Sign In', exact: true }).click()
  await expect(page).toHaveURL(landing)
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          localStorage.getItem('salis-refresh') ??
          (localStorage.getItem('salis-refresh-mode') === 'cookie' ? 'cookie' : null),
      ),
    )
    .not.toBeNull()
}

/** The seeded facts the specs address by name. */
export const E2E_SEED = {
  customerSalim: 'E2E Customer Salim',
  customerHoda: 'E2E Customer Hoda',
  plateSalim: 'RNG 1001',
  vehicleSalim: 'Toyota Camry 2023',
  bays: ['Bay 1', 'Bay 2', 'Bay 3'] as const,
  services: ['E2E Maintenance', 'E2E Diagnostics', 'E2E Tire Service'] as const,
  /** The one open job card the seed assigns to the technician login. */
  jobCardCode: 'E2E0A001',
  /** The employee rows the HR leave spec files requests against. */
  employees: { technician: 'E2E Technician', advisor: 'E2E Service Advisor' } as const,
} as const

/** `YYYY-MM-DD` for today in the org's time zone (Asia/Riyadh, the hard
 *  default when no org setting overrides it — the seed writes none). The
 *  `en-CA` locale formats as ISO; the day-close service does exactly this. */
export function riyadhToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date())
}

/** `YYYY-MM-DD` for `days` after today in Riyadh. Used to book appointments
 *  on a date no other row occupies. */
export function riyadhDateOffset(days: number): string {
  const today = new Date(`${riyadhToday()}T12:00:00Z`)
  today.setUTCDate(today.getUTCDate() + days)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(today)
}

/** A 30-minute slot label (`7:00 AM` … `9:00 PM`) chosen from the attempt
 *  stamp, so a retried run books a *different* slot instead of colliding with
 *  its own first attempt on the bay-overlap rule. Same format as
 *  `labelOfMinute` in the app's `schedule.ts`. `offset` moves a fixed number
 *  of slots on, for a spec's "moved" booking. */
export function uniqueSlot(stamp: string, offset = 0): string {
  const slots = 28 // 07:00–21:00 in half-hours
  const index = (Number(stamp.slice(-3)) + offset) % slots
  const minute = 7 * 60 + index * 30
  const h24 = Math.floor(minute / 60)
  const m = minute % 60
  const meridiem = h24 < 12 ? 'AM' : 'PM'
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return `${h12}:${String(m).padStart(2, '0')} ${meridiem}`
}

/** One row of `GET /appointments`, as the collection presenter serves it. */
export interface AppointmentListRow {
  _id: string
  status: string
  scheduledDate: string
  time: string
  startMinute: number
  mins: number
  bay: string
  plate: string | null
  cust: string
}

/** Every appointment the organization holds, read page by page from the
 *  collection the screens list. */
export async function listAppointments(request: APIRequestContext, token: string): Promise<AppointmentListRow[]> {
  const rows: AppointmentListRow[] = []
  for (let page = 1; page <= 20; page += 1) {
    const res = await request.get(`/api/v1/appointments?pageSize=200&page=${page}`, {
      headers: { authorization: `Bearer ${token}` },
    })
    expect(res.status(), 'read appointments').toBe(200)
    const body = (await res.json()) as { rows: AppointmentListRow[] }
    rows.push(...body.rows)
    if (body.rows.length < 200) break
  }
  return rows
}

/** The 28 half-hour starts the booking form's Time select offers (07:00–20:30),
 *  labelled the way it labels them. */
const SLOT_STARTS = Array.from({ length: 28 }, (_, index) => 7 * 60 + index * 30)
const slotLabel = (minute: number): string => {
  const h24 = Math.floor(minute / 60)
  const m = minute % 60
  const meridiem = h24 < 12 ? 'AM' : 'PM'
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return `${h12}:${String(m).padStart(2, '0')} ${meridiem}`
}

/** Picks appointment start labels on `date` that the bay-overlap rule will
 *  accept and that the calendar can show unambiguously.
 *
 *  The live lane's database outlives a run: an earlier attempt (or an earlier
 *  run of this spec) can still hold a slot. The server's bay rule then refuses
 *  the booking or the reschedule, which is the product behaving correctly —
 *  so the spec asks the collection what is already taken instead of deriving
 *  a "unique" slot from the clock (28 possible slots collide often).
 *
 *  A candidate is skipped when another appointment on the day already starts
 *  at that minute (whatever its bay or status — the calendar block is looked
 *  up by customer · time, and two blocks at one time make that ambiguous),
 *  when a live booking in `bay` overlaps it, or when it overlaps a slot this
 *  call has already chosen. */
export async function freeSlots(
  request: APIRequestContext,
  token: string,
  options: { date: string; bay: string; count: number; durationMins?: number },
): Promise<string[]> {
  const duration = options.durationMins ?? 60
  const day = (await listAppointments(request, token)).filter((row) => row.scheduledDate === options.date)
  const takenStarts = new Set(day.map((row) => row.startMinute))
  const blocking = day.filter((row) => row.bay === options.bay && row.status !== 'cancelled' && row.status !== 'no-show')
  const chosen: number[] = []
  for (const start of SLOT_STARTS) {
    if (chosen.length === options.count) break
    if (takenStarts.has(start)) continue
    const end = start + duration
    const overlaps = (otherStart: number, otherEnd: number) => start < otherEnd && otherStart < end
    if (blocking.some((row) => overlaps(row.startMinute, row.startMinute + row.mins))) continue
    if (chosen.some((picked) => overlaps(picked, picked + duration))) continue
    chosen.push(start)
  }
  if (chosen.length < options.count) {
    throw new Error(`only ${chosen.length} free ${options.bay} slot(s) on ${options.date}; needed ${options.count}`)
  }
  return chosen.map(slotLabel)
}

/** Steps the appointment calendar from the browser's today to `date`.
 *
 *  The board opens on the browser's own date and moves one day per click.
 *  Hopping until a matching block appears is not the same thing: a booking
 *  an earlier run left on an earlier day with the same customer and time
 *  would stop the search before the day under test. */
export async function stepCalendarTo(page: Page, date: string): Promise<void> {
  const today = await page.evaluate(() => {
    const d = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  })
  const dayNumber = (iso: string): number => {
    const [year, month, dayOfMonth] = iso.split('-').map(Number) as [number, number, number]
    return Date.UTC(year, month - 1, dayOfMonth) / 86_400_000
  }
  const hops = Math.round(dayNumber(date) - dayNumber(today))
  if (hops < 0) throw new Error(`calendar cannot step back from browser today ${today} to ${date}`)
  for (let i = 0; i < hops; i += 1) {
    await page.getByRole('button', { name: 'Next day' }).click()
  }
}

/* ---- Setup-only API helpers for the e2e org (assertions stay in the UI). */

/** A bearer token for one of the e2e logins. */
export async function e2eToken(request: APIRequestContext, role: keyof typeof E2E_LOGIN): Promise<string> {
  const { apiToken } = await import('./fixtures')
  return apiToken(request, E2E_LOGIN[role])
}

/** A job card created through the API. Returns the ULID (`_id`), the
 *  server-issued code (`id`) and the customer name, exactly the way
 *  `apiCreateJob` in fixtures.ts does. `assignedTechId` is the technician
 *  *row* id (not the login's user id) — a technician's own-scope policies
 *  only ever show them the cards assigned to their row. */
export async function e2eCreateJob(
  request: APIRequestContext,
  role: keyof typeof E2E_LOGIN,
  job: {
    customerName: string
    customerId?: string
    vehicleLabel: string
    service?: string
    assignedTechId?: string
  },
): Promise<{ _id: string; id: string; cust: string }> {
  const token = await e2eToken(request, role)
  const res = await request.post('/api/v1/jobs', {
    headers: { authorization: `Bearer ${token}` },
    data: {
      customerName: job.customerName,
      customerId: job.customerId,
      vehicleLabel: job.vehicleLabel,
      ...newCardPlate(),
      service: job.service ?? 'maintenance',
      assignedTechId: job.assignedTechId,
    },
  })
  expect(res.status(), `create job card: ${await res.text()}`).toBe(201)
  return (await res.json()) as { _id: string; id: string; cust: string }
}

/** The id of the e2e technician row (the login's own row, F-015), for
 *  assigning cards the technician login should be able to see. */
export async function e2eTechnicianRowId(request: APIRequestContext): Promise<string> {
  const token = await e2eToken(request, 'owner')
  const res = await request.get('/api/v1/technicians?pageSize=100', {
    headers: { authorization: `Bearer ${token}` },
  })
  expect(res.status(), 'read technicians').toBe(200)
  const row = ((await res.json()) as { rows: { _id: string; name: string }[] }).rows.find(
    (candidate) => candidate.name === 'E2E Technician',
  )
  expect(row, 'the seeded technician row exists').toBeTruthy()
  return row!._id
}

/** What a card needs recorded before it moves to `to`: a complete intake to
 *  send with the move to inspection, or a result for every inspection point
 *  before the estimate. The gates stay on; these are the real records. */
export async function recordBeforeStage(
  request: APIRequestContext,
  token: string,
  jobId: string,
  to: string,
): Promise<Record<string, unknown>> {
  const headers = { authorization: `Bearer ${token}` }
  if (to === 'inspection') {
    const job = (await (await request.get(`/api/v1/jobs/${jobId}`, { headers })).json()) as { vehicleId?: string | null }
    const vehicle = job.vehicleId
      ? ((await (await request.get(`/api/v1/vehicles/${job.vehicleId}`, { headers })).json()) as { mileageKm?: number | null })
      : null
    return { intake: { odometerKm: vehicle?.mileageKm ?? 54_000, fuelLevel: 'half', reportedIssues: 'Periodic service' } }
  }
  if (to === 'estimate') {
    for (const { label, items } of INSPECTION_CHECKLIST) {
      for (const item of items) {
        const res = await request.post(`/api/v1/job-cards/${jobId}/inspection-findings`, {
          headers,
          data: { category: label, item, severity: 'ok' },
        })
        expect(res.status(), `record ${item}: ${await res.text()}`).toBe(201)
      }
    }
  }
  return {}
}

/** Moves a job card to a target stage through `POST /jobs/:id/transition`,
 *  one legal edge at a time, recording what each stage gate asks for. */
export async function e2eAdvanceJob(
  request: APIRequestContext,
  role: keyof typeof E2E_LOGIN,
  jobId: string,
  target: 'inspection' | 'estimate' | 'repair' | 'qc' | 'delivery',
): Promise<void> {
  const token = await e2eToken(request, role)
  const job = await request.get(`/api/v1/jobs/${jobId}`, { headers: { authorization: `Bearer ${token}` } })
  expect(job.status()).toBe(200)
  let stage = ((await job.json()) as { stage: string }).stage
  const order = ['checkin', 'inspection', 'estimate', 'repair', 'qc', 'delivery', 'closed']
  while (stage !== target) {
    const next = order[order.indexOf(stage) + 1]!
    const res = await request.post(`/api/v1/jobs/${jobId}/transition`, {
      headers: { authorization: `Bearer ${token}` },
      data: { to: next, ...(await recordBeforeStage(request, token, jobId, next)) },
    })
    expect(res.status(), `transition ${stage} → ${next}: ${await res.text()}`).toBe(200)
    stage = next
  }
}
