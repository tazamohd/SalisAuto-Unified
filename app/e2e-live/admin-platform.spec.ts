import { expect, test } from '@playwright/test'
import { LIVE_API, apiGet, apiToken, signInLive } from './helpers'

/** The platform console against the real API and database (BLK-013 wave 2,
 *  pack AH): a tenant owner files a plan change, the owner is kept out of the
 *  platform screens even though the owner role holds the Super Admin module,
 *  and the platform administrator approves the request — after which the
 *  organization's own plan has moved, as read back from the tenant's API. */

test('the platform administrator approves a tenant’s plan request; a tenant owner cannot reach the console', async ({ page, browser }) => {
  const owner = await apiToken(page, 'owner@salisauto.sa')
  const before = await apiGet<{ plan: string }>(page, owner, '/subscription')
  const toPlan = before.plan === 'enterprise' ? 'pro' : 'enterprise'
  const filed = await page.request.post(`${LIVE_API}/subscription/requests`, {
    headers: { authorization: `Bearer ${owner}` },
    data: { toPlan, direction: 'upgrade', reason: 'e2e platform review' },
  })
  expect(filed.status()).toBe(201)
  const requestId = ((await filed.json()) as { id: string }).id

  /* The tenant owner: the console explains itself instead of listing tenants. */
  await signInLive(page, 'owner@salisauto.sa')
  await page.goto('/organizations')
  await expect(page.getByText('Platform accounts only')).toBeVisible()

  /* The platform administrator. */
  const adminContext = await browser.newContext({ storageState: './e2e/default-storage-state.json' })
  const admin = await adminContext.newPage()
  await signInLive(admin, 'admin@salisauto.com')
  await admin.goto('/super-admin')
  await expect(admin.getByRole('heading', { name: 'Super Admin' })).toBeVisible()
  const card = admin.locator(`[data-request="${requestId}"]`)
  await expect(card).toContainText(`${before.plan} → ${toPlan}`)
  await card.getByRole('button', { name: 'Approve' }).click()
  await expect(admin.getByText('Request approved')).toBeVisible()

  const after = await apiGet<{ plan: string; requests: { id: string; status: string; reviewedAt: string | null }[] }>(page, owner, '/subscription')
  expect(after.plan).toBe(toPlan)
  expect(after.requests.find((r) => r.id === requestId)).toMatchObject({ status: 'approved' })
  expect(after.requests.find((r) => r.id === requestId)?.reviewedAt).toBeTruthy()

  /* The organization directory, with the plan it is now on. */
  await admin.goto('/organizations')
  await expect(admin.getByRole('heading', { name: 'Organizations' })).toBeVisible()
  await expect(admin.locator('[data-org]').first()).toBeVisible()
  await adminContext.close()
})
