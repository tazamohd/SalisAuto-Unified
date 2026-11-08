import { expect, test } from '@playwright/test'
import { apiGet, apiToken, signInLive } from './helpers'

/** Automated Reordering, end to end against the real API (BLK-013 wave 2,
 *  pack AB): a procurement agent records a reorder rule for a part that is
 *  genuinely low (the seeded front brake pads: 18 on hand against the 25 the
 *  rule sets), runs the check, and the screen reports a drafted requisition.
 *  The API is then asked directly what was written — a draft, unapproved,
 *  priced from the last purchase order — and a second run is shown to create
 *  nothing, so the guarantee is about the database and not about the toast. */

type Requisition = {
  _id: string
  code: string
  status: string
  approvedBy: string | null
  requester: string
  estimatedTotalHalalas: number
}

test('a rule for a low part drafts one unapproved requisition, and only once', async ({ page }) => {
  /* The shared storage state pins English for port 4173 only; a run on another
   * E2E_APP_PORT would otherwise start in Arabic, the app's default. */
  await page.addInitScript(() => window.localStorage.setItem('salis-lang', 'en'))
  const procurement = 'procurement@salisauto.sa'
  const token = await apiToken(page, procurement)
  const before = await apiGet<{ page: { total: number } }>(page, token, '/procurement/requisitions?pageSize=1')

  await signInLive(page, procurement)
  await page.goto('/automated-reordering')
  await expect(page.getByRole('heading', { name: 'Automated Reordering' }).first()).toBeVisible()
  /* D-030 is unset on a fresh database: the screen says so rather than
   * assuming a lead time. */
  await expect(page.getByText(/Lead time not configured/)).toBeVisible()

  await page.getByRole('button', { name: 'Add Rule' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Select' }).click()
  await dialog.getByRole('listbox').getByRole('option', { name: /BP-FR-220/ }).click()
  await dialog.getByLabel('Reorder point').fill('25')
  await dialog.getByLabel('Reorder quantity').fill('40')
  await dialog.getByRole('button', { name: 'Add Rule' }).click()
  await expect(dialog).toBeHidden()

  const table = page.getByRole('table')
  await expect(table.getByText('Brake Pads (Front)')).toBeVisible()
  await expect(table.getByText('Due now')).toBeVisible()

  await page.getByRole('button', { name: /Draft requisitions for due parts/ }).click()
  await expect(page.getByText(/Draft requisitions created/)).toBeVisible()
  /* Now covered by the draft it just made. */
  await expect(table.getByText('Covered')).toBeVisible()

  /* What the database holds, asked of the API. */
  const all = await apiGet<{ rows: Requisition[]; page: { total: number } }>(
    page,
    token,
    '/procurement/requisitions?pageSize=200',
  )
  expect(all.page.total).toBe(before.page.total + 1)
  const drafted = all.rows.filter((r) => r.requester.startsWith('Auto-reorder'))
  expect(drafted).toHaveLength(1)
  const [draft] = drafted
  expect(draft!.status).toBe('draft')
  expect(draft!.approvedBy).toBeNull()
  /* 40 × 85 SAR, the price PO-0001 recorded for the pads. */
  expect(draft!.estimatedTotalHalalas).toBe(40 * 8500)

  const lines = await apiGet<{ rows: { partSku: string; qty: number }[] }>(
    page,
    token,
    `/procurement/requisitions/${draft!.code}/lines`,
  )
  expect(lines.rows).toEqual([expect.objectContaining({ partSku: 'BP-FR-220', qty: 40 })])

  /* No purchase order was raised from it. */
  const orders = await apiGet<{ rows: { requisitionId: string | null }[] }>(
    page,
    token,
    '/procurement/purchase-orders?pageSize=200',
  )
  expect(orders.rows.filter((o) => o.requisitionId === draft!._id)).toHaveLength(0)

  /* A second run creates nothing. */
  await page.getByRole('button', { name: /Draft requisitions for due parts/ }).click()
  await expect(page.getByText('No new requisitions drafted')).toBeVisible()
  const after = await apiGet<{ page: { total: number } }>(page, token, '/procurement/requisitions?pageSize=1')
  expect(after.page.total).toBe(before.page.total + 1)
})

/** The two feature-map routes this pack graduated mount the wired screens,
 *  not the kit's all-zero placeholder tiles. */
test('the feature-map routes mount the wired reorder and availability screens', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('salis-lang', 'en'))
  await signInLive(page, 'parts@salisauto.sa')

  await page.goto('/parts-auto-reorder')
  await expect(page.getByRole('button', { name: /Draft requisitions for due parts/ })).toBeVisible()

  await page.goto('/parts-availability')
  const row = page.getByRole('row', { name: /BP-FR-220/ })
  await expect(row).toBeVisible()
  await expect(row.getByText('Low stock')).toBeVisible()
})
