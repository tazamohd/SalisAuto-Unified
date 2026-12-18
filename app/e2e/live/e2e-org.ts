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
import { expect } from './fixtures'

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

/** Moves a job card to a target stage through `POST /jobs/:id/transition`,
 *  one legal edge at a time. The stage gates count facts from the card's own
 *  records, and a card with no findings and no estimates passes them. */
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
      data: { to: next },
    })
    expect(res.status(), `transition ${stage} → ${next}: ${await res.text()}`).toBe(200)
    stage = next
  }
}
