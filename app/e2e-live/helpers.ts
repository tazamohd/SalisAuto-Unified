import { expect, type Page } from '@playwright/test'
import { LIVE_API } from '../playwright.live.config'

export { LIVE_API }

/** The shared demo password (`@salis/contract` DEMO_PASSWORD), which
 *  `server/scripts/e2e-live-server.ts` sets on every seeded demo account. */
export const DEMO_PASSWORD = 'Salis-Demo-2026'

/** Signs in through the real login form — the same `POST /auth/login` a person
 *  makes — and waits until the app has left the login page. */
export async function signInLive(page: Page, email: string): Promise<void> {
  /* English whatever port the preview runs on: default-storage-state.json
   * pins the language per origin, and a parallel run on another port would
   * otherwise open in Arabic (the product default) while specs assert English.
   * A spec that wants Arabic seeds 'ar' after this. */
  await page.context().addInitScript(() => window.localStorage.setItem('salis-lang', 'en'))
  await page.goto('/login')
  await page.locator('input[type="email"]').fill(email)
  await page.locator('input[autocomplete="current-password"]').fill(DEMO_PASSWORD)
  await page.locator('button[type="submit"]').click()
  await expect(page).not.toHaveURL(/\/login$/, { timeout: 15_000 })
}

/** A bearer token for reading back what a screen wrote, straight from the API,
 *  so an assertion is about the database and not about what the screen chose
 *  to render. */
export async function apiToken(page: Page, email: string): Promise<string> {
  const res = await page.request.post(`${LIVE_API}/auth/login`, {
    data: { email, password: DEMO_PASSWORD },
  })
  expect(res.status(), 'API sign-in').toBe(200)
  return ((await res.json()) as { accessToken: string }).accessToken
}

export async function apiGet<T = unknown>(page: Page, token: string, path: string): Promise<T> {
  const res = await page.request.get(`${LIVE_API}${path}`, {
    headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
  })
  expect(res.status(), `GET ${path}`).toBe(200)
  return (await res.json()) as T
}
