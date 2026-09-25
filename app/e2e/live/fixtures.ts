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
