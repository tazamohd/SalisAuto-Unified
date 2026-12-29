/** Shared fixtures for the live e2e lane (e2e/live/, `npm run e2e:live`).
 *
 *  - Login goes through the real UI with a real seeded account: the lane is
 *    meant to prove the sign-in round trip too, not start from a forged token.
 *    The password comes from packages/contract/src/demo.ts — the one place it
 *    is defined — so the seed, the login screen and this lane cannot drift.
 *
 *  - A successful login is NOT proof of a live build. In demo mode Login.tsx
 *    recognises the demo email and "signs in" with no network call at all, and
 *    lands on the same dashboard. SessionProvider writes `salis-refresh` (or,
 *    under the server's cookie transport, `salis-refresh-mode`) only after a
 *    real /auth/login, so `signIn` asserts it — a lane that silently fell
 *    back to fixtures fails here, on its first step.
 *
 *  - Every record a spec creates is unique per attempt (timestamp + retry
 *    index), because the database outlives the test: a retry reusing a phone
 *    or a plate would hit customers_org_phone_idx / vehicles_org_plate_idx and
 *    fail for a reason that has nothing to do with what is under test.
 *
 *  - English is seeded per origin with an init script. The mock lane's
 *    default-storage-state.json only covers :4173, and the product default is
 *    Arabic. The role is deliberately NOT seeded: in live mode it comes from
 *    the server's session, and a stale `salis-role` would mask that. */
import { readFileSync, statSync } from 'node:fs'
import { expect, test as base, type APIRequestContext, type Page, type TestInfo } from '@playwright/test'
import { DEMO_PASSWORD } from '../../../packages/contract/src/demo'

export { expect }

export const OWNER = 'owner@salisauto.sa'

export const test = base.extend<{ signIn: (page: Page, email?: string) => Promise<void> }>({
  context: async ({ context }, use) => {
    await context.addInitScript(() => localStorage.setItem('salis-lang', 'en'))
    await use(context)
  },
  signIn: async ({}, use) => {
    await use(async (page, email = OWNER) => {
      await page.goto('/login')
      await page.locator('#email').fill(email)
      await page.locator('#pw').fill(DEMO_PASSWORD)
      await page.getByRole('button', { name: 'Sign In', exact: true }).click()
      await expect(page).toHaveURL(/\/dashboard/)
      /* Body transport stores the refresh token; cookie transport
       * (AUTH_REFRESH_TRANSPORT=cookie) stores only the `salis-refresh-mode`
       * hint, the token itself being an httpOnly cookie. Demo mode writes
       * neither, so this still fails a lane that fell back to fixtures. */
      await expect
        .poll(
          () =>
            page.evaluate(
              () =>
                localStorage.getItem('salis-refresh') ??
                (localStorage.getItem('salis-refresh-mode') === 'cookie' ? 'cookie' : null),
            ),
          { message: 'a live sign-in stores a refresh token or the cookie-session hint; demo mode never does' },
        )
        .not.toBeNull()
    })
  },
})

/** A context that shares English with the fixture above, for fresh-session
 *  proofs: nothing from the first session (react-query cache, tokens) carries. */
export async function freshEnglishPage(browser: import('@playwright/test').Browser, baseURL: string) {
  const context = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } })
  await context.addInitScript(() => localStorage.setItem('salis-lang', 'en'))
  return { context, page: await context.newPage() }
}

/** Unique per test attempt: a retry never collides with its own first run. */
export function uniq(testInfo: TestInfo): string {
  return `${Date.now()}${testInfo.retry}`
}

/** A Saudi-shaped mobile number, unique per attempt. */
export function uniquePhone(stamp: string): string {
  return `+966 5${stamp.slice(-8)}`
}

/** A new job card says which car it is for. For a spec about something else, a
 *  plate no other card has, sent as «Other plate»: its digits are too many for
 *  a Saudi one. */
export function newCardPlate(): { vehiclePlate: string; plateOther: true } {
  return { vehiclePlate: `T${Date.now()}${Math.floor(Math.random() * 90) + 10}`, plateOther: true }
}

/* ---- Setup-only API helpers. Assertions go through the UI; these exist so a
 *      spec about job cards or invoices does not re-test customer creation
 *      through the UI first. They go through the preview proxy (relative to
 *      baseURL), the same path the browser uses. */

export async function apiToken(request: APIRequestContext, email = OWNER): Promise<string> {
  const res = await request.post('/api/v1/auth/login', { data: { email, password: DEMO_PASSWORD } })
  expect(res.status(), 'setup login').toBe(200)
  const body = (await res.json()) as { accessToken: string }
  return body.accessToken
}

export async function apiCreateCustomer(
  request: APIRequestContext,
  token: string,
  customer: { name: string; phone: string },
): Promise<{ _id: string; name: string }> {
  const res = await request.post('/api/v1/customers', {
    headers: { authorization: `Bearer ${token}` },
    data: customer,
  })
  expect(res.status(), `setup customer: ${await res.text()}`).toBe(201)
  return (await res.json()) as { _id: string; name: string }
}

/** A job card, created through the API for setup. `service` is a contract
 *  enum; `maintenance` is the plainest. Returns the ULID and the server-issued
 *  code the detail routes take. */
export async function apiCreateJob(
  request: APIRequestContext,
  token: string,
  /** `customerId` is optional, but a spec that goes on to send an approval
   *  link has to pass it: the one-time code goes to the phone on the
   *  `customers` row, so a card carrying only a name reaches the approval
   *  screen with "no customer phone on record" and no code can be sent.
   *  Same reason `apiCreateEstimate` below requires it. */
  job: { customerName: string; vehicleLabel: string; customerId?: string },
): Promise<{ _id: string; id: string }> {
  const res = await request.post('/api/v1/jobs', {
    headers: { authorization: `Bearer ${token}` },
    data: { ...newCardPlate(), ...job, service: 'maintenance' },
  })
  expect(res.status(), `setup job card: ${await res.text()}`).toBe(201)
  return (await res.json()) as { _id: string; id: string }
}

/** An estimate against a customer, created through the API for setup. The
 *  customer id is required rather than optional here: the approval link's
 *  one-time code goes to the phone on the `customers` row, and an estimate
 *  carrying only a name has no phone to send it to. */
export async function apiCreateEstimate(
  request: APIRequestContext,
  token: string,
  estimate: { customerId: string; customerName: string; vehicleLabel: string },
): Promise<{ _id: string; id: string; totalHalalas: number }> {
  const res = await request.post('/api/v1/estimates', {
    headers: { authorization: `Bearer ${token}` },
    data: {
      ...estimate,
      lines: [
        { description: 'Front brake pads', kind: 'part', qty: 1, unitPriceHalalas: 20_000 },
        { description: 'Fitting', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 },
      ],
    },
  })
  expect(res.status(), `setup estimate: ${await res.text()}`).toBe(201)
  return (await res.json()) as { _id: string; id: string; totalHalalas: number }
}

/** Puts an estimate forward to the customer, who decides on a sent quote.
 *  (Staff may also decide a draft directly, SAL-D2.) */
export async function apiSendEstimate(request: APIRequestContext, token: string, estimateId: string): Promise<void> {
  const res = await request.patch(`/api/v1/estimates/${estimateId}`, {
    headers: { authorization: `Bearer ${token}` },
    data: { status: 'sent' },
  })
  expect(res.status(), `setup send estimate: ${await res.text()}`).toBe(200)
}

/** The one-time approval link an advisor sends the customer. The plaintext
 *  token comes back exactly once, here; only its hash is stored. */
export async function apiIssueApprovalLink(
  request: APIRequestContext,
  token: string,
  estimateId: string,
): Promise<{ token: string }> {
  const res = await request.post(`/api/v1/estimates/${estimateId}/issue-approval-link`, {
    headers: { authorization: `Bearer ${token}` },
    data: {},
  })
  expect(res.status(), `setup approval link: ${await res.text()}`).toBe(201)
  return (await res.json()) as { token: string }
}

/** Where the API writes its log, which is the only place a one-time code can
 *  be read from in this lane.
 *
 *  No messaging provider is configured and none may be: the repository's rules
 *  forbid calling a real provider, and the server's default transport refuses
 *  to pretend. `OTP_TRANSPORT=log` is the honest middle — the development
 *  transport writes the code to the server log and says on the same line that
 *  it was sent nowhere else. Reading it here is the test standing in for the
 *  customer's phone, and nothing about delivery is thereby claimed. */
export function apiLogPath(): string {
  const path = process.env.API_LOG_PATH
  if (!path) {
    throw new Error(
      'API_LOG_PATH is not set. The customer-approval spec reads the one-time code from the API log, ' +
        'so start the API with OTP_TRANSPORT=log and point API_LOG_PATH at the file it logs to.',
    )
  }
  return path
}

/** How long the log already is, so a code can be read from the lines this
 *  test provokes rather than from an earlier test's (or an earlier run's). */
export function apiLogOffset(): number {
  return statSync(apiLogPath()).size
}

/** The newest one-time code the development transport wrote after `offset`.
 *  Polled, because the write that logs it races the response that reports it. */
export async function otpCodeSince(offset: number): Promise<string> {
  let code: string | undefined
  await expect
    .poll(
      () => {
        const tail = readFileSync(apiLogPath(), 'utf8').slice(offset)
        code = [...tail.matchAll(/code (\d{4,8}) for sms(?:\/\w+)?:/g)].map((match) => match[1]).pop()
        return code
      },
      { message: 'the development OTP transport writes the code to the API log' },
    )
    .toBeDefined()
  return code as string
}

/** Page 1 of a collection as the API serves it with no paging parameters —
 *  what `useCollection(key)` used to resolve detail pages from. Specs use it to
 *  prove a record really is past page 1 before asserting it can be opened, so
 *  a passing run cannot be a vacuous one. */
export async function apiFirstPage(
  request: APIRequestContext,
  token: string,
  collection: string,
): Promise<{ ids: Set<string>; total: number; pageSize: number }> {
  const res = await request.get(`/api/v1/${collection}`, { headers: { authorization: `Bearer ${token}` } })
  expect(res.status(), `read ${collection} page 1`).toBe(200)
  const body = (await res.json()) as { rows: { _id: string }[]; page: { total: number; pageSize: number } }
  return { ids: new Set(body.rows.map((row) => row._id)), total: body.page.total, pageSize: body.page.pageSize }
}

/** How many points the multi-point inspection checklist asks about.
 *
 *  The list itself is `CATEGORIES` in `src/screens/workshop/WorkshopInspection.tsx`,
 *  and the screen derives every count it renders from it — the per-category
 *  tallies, the "n/m checks recorded" line and the progress badge. So this is
 *  the one number a spec that walks the whole checklist has to know, and
 *  naming it here keeps the two live specs that do from each re-typing it.
 *
 *  It is 21, not 22: «Coolant» was on the checklist twice, as item 2 under
 *  Engine & Transmission and again under Fluids & Filters, so the same point
 *  was asked and answered twice and the board counted it twice. The duplicate
 *  was removed and the screen followed at once — it reads the list — but these
 *  specs kept asserting the old total and have failed on it ever since.
 *  `tests/component/workshop-inspection.test.tsx` pins the composition
 *  ("0/21 checks recorded"), so a checklist that really does gain or lose a
 *  point fails there, where the list is the subject. */
export const INSPECTION_CHECK_COUNT = 21
