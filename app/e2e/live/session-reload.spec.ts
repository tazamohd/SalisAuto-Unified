/** Live lane: reloading never signs a user out (DEF-003).
 *
 *  Every full page load spends the rotating refresh token on mount. Before the
 *  fix, two loads racing on one token — a double F5, or a reload that lands
 *  after the server rotated the token but before the page received the answer
 *  — presented a spent token, the server's reuse detection revoked the whole
 *  family, and the user landed on "Session Expired".
 *
 *  The first test forces the worst case deterministically: the server
 *  rotates, the response is held back so the page never stores the new token,
 *  and the page is reloaded. The next load presents the spent token, which is
 *  exactly the case no client can fix alone — only the server's reuse grace
 *  window (idempotent rotation) keeps the session. The second test is the
 *  plain, unforced version: reloads fired back to back.
 *
 *  The lane script also greps the API log for `reuse_detected`, which must
 *  stay at zero across the whole run.
 */
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const REFRESH = '**/api/v1/auth/refresh'

async function expectStillSignedIn(page: Page) {
  await expect(page).toHaveURL(/\/dashboard/)
  await expect(page.getByText('Session Expired')).toHaveCount(0)
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('salis-refresh') ?? localStorage.getItem('salis-refresh-mode')))
    .not.toBeNull()
}

test.describe('Live API — reloads keep the session (DEF-003)', () => {
  test('a reload that loses the refresh response does not sign the user out', async ({ page, signIn }) => {
    await signIn(page)

    let intercept = true
    let spent!: () => void
    const serverRotated = new Promise<void>((resolve) => {
      spent = resolve
    })
    let release!: () => void
    const hold = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.route(REFRESH, async (route) => {
      if (!intercept) return route.continue()
      // Let the request reach the server, so the token really is rotated…
      const response = await route.fetch()
      spent()
      // …and keep the answer from the page until it has been reloaded away.
      await hold
      await route.fulfill({ response }).catch(() => {})
    })

    await page.reload({ waitUntil: 'commit' })
    await serverRotated
    intercept = false

    // The second load presents the token the server already rotated out.
    const restored = page.waitForResponse((r) => r.url().endsWith('/api/v1/auth/refresh'))
    await page.reload()
    release()
    const response = await restored
    expect(response.status(), 'the replayed refresh inside the grace window').toBe(200)

    await expectStillSignedIn(page)
    await page.unroute(REFRESH)

    // And the session is still a normal one afterwards: one more reload works.
    const next = page.waitForResponse((r) => r.url().endsWith('/api/v1/auth/refresh'))
    await page.reload()
    expect((await next).status()).toBe(200)
    await expectStillSignedIn(page)
  })

  test('back-to-back reloads keep the session', async ({ page, signIn }) => {
    await signIn(page)
    /* `domcontentloaded`, not `commit`: at commit the new document can still be
     * swapping in, and reloading then fails with "Not attached to an active
     * page". The session refresh is still in flight at this point, so the
     * reloads still land on top of it. */
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.reload({ waitUntil: 'domcontentloaded' })
    const settled = page.waitForResponse((r) => r.url().endsWith('/api/v1/auth/refresh'))
    await page.reload()
    expect((await settled).status()).toBe(200)
    await expectStillSignedIn(page)
  })
})
