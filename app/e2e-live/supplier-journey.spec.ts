import { expect, test } from '@playwright/test'
import { apiGet, apiToken, signInLive, LIVE_API, DEMO_PASSWORD } from './helpers'

/** MVP-13 — the garage-to-supplier journey through a real browser, against the
 *  real API and a real PostgreSQL.
 *
 *  `server/scripts/mvp13-supplier-journey.ts` drives the whole of GP-MVP-03
 *  over HTTP and reconciles it against the database. What that cannot show is
 *  that a person at a keyboard produces the same rows: the screen's own form,
 *  its client, its error handling. So this raises a purchase order through
 *  `/purchase-order` exactly as a procurement agent does, then asks the API
 *  what was written — the assertion is about the database, not about the toast
 *  — and checks the two boundaries a browser can get wrong: the raiser may not
 *  approve their own order, and the supplier's own portal shows its orders and
 *  no one else's.
 */

type PurchaseOrder = {
  _id: string
  code: string
  supplierId: string | null
  supplierName: string
  status: string
  subtotalHalalas: number
  taxHalalas: number
  totalHalalas: number
  submittedBy: string | null
  approvedBy: string | null
}

type Supplier = { _id: string; code: string; name: string }

const PROCUREMENT = 'procurement@salisauto.sa'
const MANAGER = 'manager@salisauto.sa'
const SUPPLIER = 'supplier@aljazira.sa'

test('a procurement agent raises a purchase order in the browser and it persists', async ({ page }) => {
  /* The shared storage state pins English for port 4173 only; a run on another
   * E2E_APP_PORT would otherwise start in Arabic, the app's default. */
  await page.addInitScript(() => window.localStorage.setItem('salis-lang', 'en'))
  const token = await apiToken(page, PROCUREMENT)
  const before = await apiGet<{ page: { total: number } }>(page, token, '/procurement/purchase-orders?pageSize=1')
  const suppliers = await apiGet<{ rows: Supplier[] }>(page, token, '/procurement/suppliers?pageSize=50')
  const aljazira = suppliers.rows.find((s) => /al jazira/i.test(s.name))
  expect(aljazira, 'the seeded Al Jazira supplier').toBeTruthy()

  await signInLive(page, PROCUREMENT)
  await page.goto('/purchase-order')
  /* The screen's own heading, not the supplier field's label: the Purchasing
   * design boards (#271) turned the former «Supplier» h2 into the plain label
   * this test still selects by, further down, with getByLabel. */
  await expect(page.getByRole('heading', { name: 'Purchase order' }).first()).toBeVisible()
  await expect(page.getByLabel('Supplier', { exact: true })).toBeVisible()

  /* The seeded front brake pads are genuinely below their reorder point (18
   * on hand against 25), so the Stock Alert offers them. Ordering from the
   * alert is the path the screen is built around. */
  const alertRow = page.getByRole('listitem').filter({ hasText: 'BP-FR-220' })
  await expect(alertRow).toBeVisible()
  await alertRow.getByRole('button', { name: 'Order' }).click()

  /* The line is on the order, with the part the alert named. */
  const lines = page.getByRole('table')
  await expect(lines.getByText('BP-FR-220')).toBeVisible()

  /* exact: the stage strip's «Step 2 of 4: Supplier quotes» link also carries the word. */
  await page.getByLabel('Supplier', { exact: true }).selectOption(aljazira!._id)
  const expected = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10)
  await page.getByLabel('Expected Delivery').fill(expected)

  await page.getByRole('button', { name: 'Raise Order' }).click()
  await expect(page.getByText('Order raised')).toBeVisible({ timeout: 15_000 })

  /* What the database holds, asked of the API rather than read off the screen. */
  const after = await apiGet<{ rows: PurchaseOrder[]; page: { total: number } }>(
    page,
    token,
    '/procurement/purchase-orders?pageSize=200',
  )
  expect(after.page.total).toBe(before.page.total + 1)
  const raised = after.rows.find((o) => o.supplierId === aljazira!._id && o.approvedBy === null && o.status === 'draft')
  expect(raised, 'the order the browser just raised').toBeTruthy()
  expect(raised!.supplierName).toBe(aljazira!.name)
  /* The server owns every money figure: subtotal + 15% VAT, integer halalas. */
  expect(raised!.taxHalalas).toBe(Math.round(raised!.subtotalHalalas * 0.15))
  expect(raised!.totalHalalas).toBe(raised!.subtotalHalalas + raised!.taxHalalas)
  expect(raised!.subtotalHalalas).toBeGreaterThan(0)

  const orderLines = await apiGet<{ rows: { partSku: string; qty: number; receivedQty: number }[] }>(
    page,
    token,
    `/procurement/purchase-orders/${raised!._id}/lines`,
  )
  expect(orderLines.rows).toHaveLength(1)
  expect(orderLines.rows[0]!.partSku).toBe('BP-FR-220')
  expect(orderLines.rows[0]!.receivedQty).toBe(0)

  /* Segregation of duties survives the browser: the agent who raised it may
   * not approve it, and a manager may. */
  const selfApprove = await page.request.post(`${LIVE_API}/procurement/purchase-orders/${raised!._id}/approve`, {
    headers: { authorization: `Bearer ${token}` },
    data: {},
  })
  expect(selfApprove.status(), 'the raiser approving their own order').toBe(403)

  const managerToken = await apiToken(page, MANAGER)
  const approved = await page.request.post(`${LIVE_API}/procurement/purchase-orders/${raised!._id}/approve`, {
    headers: { authorization: `Bearer ${managerToken}` },
    data: { reason: 'MVP-13 browser run' },
  })
  expect(approved.status(), 'a different approver').toBe(200)
  expect(((await approved.json()) as PurchaseOrder).status).toBe('approved')
})

test("the supplier's own portal shows its orders and no one else's", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('salis-lang', 'en'))

  /* A purchase order for the OTHER seeded supplier, raised over the API, is
   * the row that must not appear in Al Jazira's portal. */
  const procurementToken = await apiToken(page, PROCUREMENT)
  const suppliers = await apiGet<{ rows: Supplier[] }>(page, procurementToken, '/procurement/suppliers?pageSize=50')
  const other = suppliers.rows.find((s) => !/al jazira/i.test(s.name))
  expect(other, 'a second seeded supplier').toBeTruthy()
  const foreign = await page.request.post(`${LIVE_API}/procurement/purchase-orders`, {
    headers: { authorization: `Bearer ${procurementToken}` },
    data: {
      supplierId: other!._id,
      lines: [{ partSku: 'BP-FR-220', description: 'MVP-13 cross-party probe', qty: 2, unitPriceHalalas: 1000 }],
    },
  })
  expect(foreign.status()).toBe(201)
  const foreignCode = ((await foreign.json()) as PurchaseOrder).code

  await signInLive(page, SUPPLIER)
  await page.goto('/vendor-supplier-portal')
  await expect(page.getByRole('heading', { name: 'Vendor Portal' }).first()).toBeVisible()

  /* The supplier's own directory row resolved, so the portal is showing it its
   * own business rather than the "not linked" empty state. */
  await expect(page.getByText('This login is not linked to a supplier')).toBeHidden()

  /* The other supplier's order is nowhere on the page — `r_external` never
   * returned it, so the screen cannot render it. */
  await expect(page.getByText(foreignCode, { exact: false })).toHaveCount(0)

  /* And the API the screen reads agrees, which is where the rule is enforced. */
  const supplierToken = await apiToken(page, SUPPLIER)
  const overview = await apiGet<{
    supplier: { code: string; name: string } | null
    purchaseOrders: { code: string; status: string }[]
  }>(page, supplierToken, '/portal/supplier/overview')
  expect(overview.supplier?.name).toMatch(/Al Jazira/i)
  expect(overview.purchaseOrders.map((o) => o.code)).not.toContain(foreignCode)
  /* Every order it can see is its own and has actually been sent to it:
   * `drizzle/0069_portal_scopes.sql` keeps drafts and merely-approved orders
   * as the workshop's internal paperwork. */
  for (const order of overview.purchaseOrders) {
    expect(['sent', 'receiving', 'received', 'closed']).toContain(order.status)
  }
})
