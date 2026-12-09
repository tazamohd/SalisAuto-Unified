import type { APIRequestContext, Browser, Page } from '@playwright/test'
import { DEMO_PASSWORD } from '../../../packages/contract/src/demo'
import { apiToken, expect, freshEnglishPage, test, uniq } from './fixtures'

/** Live lane: GP-MVP-03, garage to supplier, against the real API and
 *  PostgreSQL (`salis_app`, so FORCE RLS applies).
 *
 *  Each step goes through the screen of the role that takes it, and the
 *  server is read back after every write. Where no screen performs a step in
 *  a live build, the step is taken over the API and the spec says so; those
 *  are the gaps recorded in `project-control/mvp/SPRINT_7_GP_MVP_03_CERTIFICATION.md`.
 *
 *    SUP-02  the storekeeper sends a parts request to the network (screen)
 *    SUP-03  the supplier quotes on it (API: the supplier portal has no live
 *            quotation form)
 *    SUP-04  procurement compares the quotations and accepts one (screen)
 *    SUP-05  procurement raises a purchase order (API; the raise screen is
 *            walked by `e2e-live/supplier-journey.spec.ts`), the manager
 *            approves it (screen)
 *    SUP-08  the storekeeper receives it into stock (screen)
 *    SUP-09  on hand moves by the quantity received, and only through a
 *            ledger movement that names the order
 *    SUP-10  the accountant records the supplier bill against the order and
 *            the owner posts it (screen)
 *    SUP-11  the accountant pays it in full (screen); balance 0, status paid
 *
 *  Then the two-tenant proof: a supplier business registered as its own
 *  organization sees none of the garage's orders, bills, stock or requests,
 *  in its own browser session and through the API, and the garage's ids
 *  answer 404 to it. */

const PARTS = 'parts@salisauto.sa'
const PROCUREMENT = 'procurement@salisauto.sa'
const MANAGER = 'manager@salisauto.sa'
const SUPPLIER = 'supplier@aljazira.sa'
const ACCOUNTANT = 'finance@salisauto.sa'
const OWNER = 'owner@salisauto.sa'

interface Session {
  page: Page
  close: () => Promise<void>
}

async function signedInAs(browser: Browser, baseURL: string, email: string, password = DEMO_PASSWORD): Promise<Session> {
  const { context, page } = await freshEnglishPage(browser, baseURL)
  /* A missing control fails in seconds, not at the end of the test budget. */
  page.setDefaultTimeout(30_000)
  await page.goto('/login')
  await page.locator('#email').fill(email)
  await page.locator('#pw').fill(password)
  await page.getByRole('button', { name: 'Sign In', exact: true }).click()
  await expect(page).not.toHaveURL(/\/login/)
  return { page, close: () => context.close() }
}

async function apiGet<T>(request: APIRequestContext, token: string, path: string): Promise<T> {
  const res = await request.get(`/api/v1${path}`, { headers: { authorization: `Bearer ${token}` } })
  expect(res.status(), `GET ${path}: ${await res.text()}`).toBe(200)
  return (await res.json()) as T
}

async function apiPost<T>(request: APIRequestContext, token: string, path: string, data: unknown, status = 201): Promise<T> {
  const res = await request.post(`/api/v1${path}`, { headers: { authorization: `Bearer ${token}` }, data })
  expect(res.status(), `POST ${path}: ${await res.text()}`).toBe(status)
  return (await res.json()) as T
}

interface Row {
  _id: string
  code?: string
  [key: string]: unknown
}

interface Part extends Row {
  sku: string
  name: string
  /** On hand, as the inventory collection presents it. */
  stock: number
}

/** A stock ledger row (`GET /inventory/:id/movements`): `ref` names the
 *  document that moved the stock, `delta` the signed quantity. */
interface Movement {
  id: string
  type: string
  qty: number
  delta: number
  ref: string | null
}

test.describe('Live API — GP-MVP-03 garage to supplier', () => {
  test('request, quote, accept, order, receive, bill and pay; a second tenant sees none of it', async ({
    page,
    browser,
    baseURL,
  }, testInfo) => {
    test.setTimeout(8 * 60_000)
    const stamp = uniq(testInfo)
    const partName = `Gasket kit ${stamp}`

    const tokens = {
      parts: await apiToken(page.request, PARTS),
      procurement: await apiToken(page.request, PROCUREMENT),
      supplier: await apiToken(page.request, SUPPLIER),
      accountant: await apiToken(page.request, ACCOUNTANT),
    }

    /* The seeded supplier the supplier login is, and a stocked part. */
    const suppliers = await apiGet<{ rows: (Row & { name: string; vatNumber?: string | null })[] }>(
      page.request,
      tokens.procurement,
      '/procurement/suppliers?pageSize=50',
    )
    const aljazira = suppliers.rows.find((s) => /al jazira/i.test(s.name))
    expect(aljazira, 'the seeded Al Jazira supplier').toBeTruthy()
    const inventory = await apiGet<{ rows: Part[] }>(page.request, tokens.parts, '/inventory?pageSize=50')
    const part = inventory.rows.find((p) => p.sku && typeof p.stock === 'number')
    expect(part, 'a stocked part').toBeTruthy()

    /* A network member for the supplier: the directory entry a request and a
     * quotation name. Directory upkeep is not a GP-MVP-03 step. */
    const member = await apiPost<Row & { name: string }>(page.request, tokens.parts, '/parts-network/members', {
      name: `${aljazira!.name} ${stamp}`,
      kind: 'supplier',
      supplierId: aljazira!._id,
      status: 'active',
    })

    /* ---- SUP-02: the storekeeper sends the request from the screen. */
    const parts = await signedInAs(browser, baseURL!, PARTS)
    await parts.page.goto('/parts-network/send-request')
    const line = parts.page.getByTestId('parts-request-line').first()
    await line.getByLabel('Part Name').fill(partName)
    await line.getByLabel('Quantity').fill('4')
    await parts.page.getByRole('button', { name: 'Confirm request' }).click()
    await expect(parts.page.getByText('Parts request recorded').first()).toBeVisible({ timeout: 15_000 })
    await expect(parts.page).toHaveURL(/\/parts-network\/requests/)

    const requests = await apiGet<{ rows: (Row & { partName: string; direction: string; qty: number })[] }>(
      page.request,
      tokens.parts,
      `/parts-network/requests?q=${encodeURIComponent(partName)}`,
    )
    const rfq = requests.rows.find((r) => r.partName === partName)
    expect(rfq, 'the request the storekeeper sent').toBeTruthy()
    expect(rfq!.direction).toBe('outgoing')
    expect(rfq!.qty).toBe(4)

    /* ---- SUP-03: the supplier quotes. No live screen takes a supplier's
     *      quotation, so this is the supplier login over the API. */
    const quotation = await apiPost<Row & { status: string }>(page.request, tokens.supplier, '/parts-network/quotations', {
      requestId: rfq!._id,
      memberId: member._id,
      memberName: member.name,
      unitPriceHalalas: 12_000,
      qtyAvailable: 4,
      leadTimeDays: 2,
      condition: 'new',
    })
    /* The supplier may quote but not commit the garage's money. */
    const selfAccept = await page.request.post(`/api/v1/parts-network/quotations/${quotation._id}/accept`, {
      headers: { authorization: `Bearer ${tokens.supplier}` },
      data: {},
    })
    expect(selfAccept.status(), 'the supplier accepting its own quotation').toBe(403)

    /* ---- SUP-04: procurement compares and accepts on the screen. */
    const procurement = await signedInAs(browser, baseURL!, PROCUREMENT)
    await procurement.page.goto(`/parts-quotes/${rfq!.code ?? rfq!._id}`)
    await procurement.page.getByRole('radio', { name: new RegExp(`Choose quotation ${quotation.code}`) }).check()
    await procurement.page.getByRole('button', { name: 'Accept & Order' }).first().click()
    const acceptDialog = procurement.page.getByRole('dialog')
    await acceptDialog.getByRole('button', { name: 'Accept & Order' }).click()
    await expect(procurement.page.getByText('Order placed').first()).toBeVisible({ timeout: 15_000 })

    const accepted = await apiGet<Row & { status: string }>(page.request, tokens.parts, `/parts-network/quotations/${quotation._id}`)
    expect(accepted.status).toBe('accepted')
    const networkOrders = await apiGet<{ rows: (Row & { quotationId?: string; requestId?: string })[] }>(
      page.request,
      tokens.parts,
      '/parts-network/orders?pageSize=200',
    )
    expect(
      networkOrders.rows.some((o) => o.quotationId === quotation._id || o.requestId === rfq!._id),
      'a network order placed from the accepted quotation',
    ).toBe(true)

    /* ---- SUP-05: the purchase order. Raised over the API (its raise screen
     *      has its own live spec); the manager approves it on the screen. */
    const qty = 4
    const unitPriceHalalas = 12_000
    const po = await apiPost<Row & { code: string; status: string; subtotalHalalas: number }>(
      page.request,
      tokens.procurement,
      '/procurement/purchase-orders',
      {
        supplierId: aljazira!._id,
        lines: [{ partSku: part!.sku, description: `${part!.name} — GP-MVP-03 ${stamp}`, qty, unitPriceHalalas }],
      },
    )
    expect(po.status).toBe('draft')

    const manager = await signedInAs(browser, baseURL!, MANAGER)
    await manager.page.goto('/purchase-order')
    /* The order's header row on the "Approval & Receiving" board carries its
     * code and, while it is a draft, its Approve button. */
    const orderRow = manager.page.getByText(po.code, { exact: true }).locator('xpath=..')
    await orderRow.getByRole('button', { name: 'Approve' }).click()
    await manager.page.getByRole('dialog').getByRole('button', { name: 'Approve' }).click()
    await expect(manager.page.getByText('Purchase order approved').first()).toBeVisible({ timeout: 15_000 })
    const approved = await apiGet<Row & { status: string; approvedBy: string | null; submittedBy: string | null }>(
      page.request,
      tokens.procurement,
      `/procurement/purchase-orders/${po._id}`,
    )
    expect(approved.status).toBe('approved')
    expect(approved.approvedBy).not.toBe(approved.submittedBy)
    await manager.close()

    /* ---- SUP-08: the storekeeper receives the order into stock. */
    const onHandBefore = (await apiGet<Part>(page.request, tokens.parts, `/inventory/${part!._id}`)).stock
    await parts.page.goto(`/goods-receipt/${po.code}`)
    await parts.page.getByRole('button', { name: 'Confirm receipt and update stock' }).click()
    await expect(parts.page.getByText('Receipt recorded').first()).toBeVisible({ timeout: 15_000 })

    const poLines = await apiGet<{ rows: { qty: number; receivedQty: number }[] }>(
      page.request,
      tokens.procurement,
      `/procurement/purchase-orders/${po._id}/lines`,
    )
    expect(poLines.rows).toHaveLength(1)
    expect(poLines.rows[0]!.receivedQty).toBe(qty)
    const received = await apiGet<Row & { status: string }>(page.request, tokens.procurement, `/procurement/purchase-orders/${po._id}`)
    expect(received.status).toBe('received')

    /* ---- SUP-09: on hand moved by exactly the quantity, through the ledger. */
    const onHandAfter = (await apiGet<Part>(page.request, tokens.parts, `/inventory/${part!._id}`)).stock
    expect(onHandAfter - onHandBefore).toBe(qty)
    const movements = await apiGet<{ rows: Movement[] }>(page.request, tokens.parts, `/inventory/${part!._id}/movements?pageSize=200`)
    const receipt = movements.rows.filter((m) => m.ref === po.code)
    expect(receipt.length, 'one receipt movement naming the order').toBe(1)
    expect(receipt[0]!.type).toBe('in')
    expect(receipt[0]!.delta).toBe(qty)
    await parts.close()

    /* ---- SUP-10: the accountant records the bill; the owner posts it. */
    const netHalalas = qty * unitPriceHalalas
    const vatHalalas = Math.round(netHalalas * 0.15)
    const supplierBillNumber = `AJ-${stamp}`
    const accountant = await signedInAs(browser, baseURL!, ACCOUNTANT)
    await accountant.page.goto('/accounts-payable')
    await accountant.page.getByRole('button', { name: 'New bill' }).click()
    const billForm = accountant.page.getByRole('dialog')
    await billForm.getByLabel('Supplier', { exact: true }).selectOption({ label: aljazira!.name })
    await billForm.getByLabel('Supplier bill no.').fill(supplierBillNumber)
    await billForm.getByLabel('Net (SAR)').fill(String(netHalalas / 100))
    await billForm.getByLabel('VAT (SAR)').fill(String(vatHalalas / 100))
    const vatField = billForm.getByLabel('Supplier VAT number')
    if (!(await vatField.inputValue())) await vatField.fill(aljazira!.vatNumber ?? '300000000000003')
    /* The order lists by its code (with its total), once it has receipts. */
    const poSelect = billForm.getByLabel('Purchase order (optional)')
    const poValue = await poSelect.locator('option', { hasText: po.code }).getAttribute('value')
    expect(poValue, 'the received order is offered on the bill').toBeTruthy()
    await poSelect.selectOption(poValue!)
    await billForm.getByRole('button', { name: 'Record bill' }).click()
    await expect(accountant.page.getByText('Bill recorded').first()).toBeVisible({ timeout: 15_000 })

    const bills = await apiGet<{ rows: (Row & { code: string; status: string; supplierBillNumber: string; purchaseOrderId: string | null })[] }>(
      page.request,
      tokens.accountant,
      `/accounting/supplier-bills?q=${encodeURIComponent(supplierBillNumber)}`,
    )
    const bill = bills.rows.find((b) => b.supplierBillNumber === supplierBillNumber)
    expect(bill, 'the bill the accountant recorded').toBeTruthy()
    expect(bill!.status).toBe('draft')
    expect(bill!.purchaseOrderId).toBe(po._id)

    /* The recorder may not post their own bill: segregation of duties holds
     * on the server whatever a screen offers. */
    const ownPost = await page.request.post(`/api/v1/accounting/supplier-bills/${bill!._id}/post`, {
      headers: { authorization: `Bearer ${tokens.accountant}` },
      data: {},
    })
    expect(ownPost.status(), `the recorder posting their own bill: ${await ownPost.text()}`).toBe(403)

    const owner = await signedInAs(browser, baseURL!, OWNER)
    await owner.page.goto('/accounts-payable')
    await owner.page.getByRole('button', { name: `Post ${bill!.code}` }).click()
    await owner.page.getByRole('dialog').getByRole('button', { name: 'Post bill' }).click()
    await expect(owner.page.getByText('Bill posted').first()).toBeVisible({ timeout: 15_000 })
    await owner.close()
    const posted = await apiGet<Row & { status: string }>(page.request, tokens.accountant, `/accounting/supplier-bills/${bill!._id}`)
    expect(posted.status).toBe('posted')

    /* ---- SUP-11: the accountant pays it in full from the screen. */
    await accountant.page.reload()
    await accountant.page.getByRole('button', { name: `Record payment ${bill!.code}` }).click()
    await accountant.page.getByRole('dialog').getByRole('button', { name: 'Record payment' }).click()
    await expect(accountant.page.getByText('Payment recorded').first()).toBeVisible({ timeout: 15_000 })
    const paid = await apiGet<Row & { status: string; balanceHalalas: number; paidHalalas: number; grossHalalas: number }>(
      page.request,
      tokens.accountant,
      `/accounting/supplier-bills/${bill!._id}`,
    )
    expect(paid.status).toBe('paid')
    expect(paid.balanceHalalas).toBe(0)
    expect(paid.paidHalalas).toBe(netHalalas + vatHalalas)
    expect(paid.grossHalalas).toBe(netHalalas + vatHalalas)
    const payments = await apiGet<{ rows: { amountHalalas: number }[] }>(
      page.request,
      tokens.accountant,
      `/accounting/supplier-bills/${bill!._id}/payments`,
    )
    expect(payments.rows.map((p) => p.amountHalalas)).toEqual([netHalalas + vatHalalas])
    await accountant.close()

    /* ---- Two tenants: a supplier business registered as its own
     *      organization. Its owner signs in to its own workspace. */
    const sellerEmail = `seller-${stamp}@supplier.example`
    const sellerPassword = `Seller-${stamp}-Pw!`
    const registered = await page.request.post('/api/v1/auth/register', {
      data: {
        name: 'Seller Owner',
        email: sellerEmail,
        password: sellerPassword,
        organizationName: `Seller Parts ${stamp}`,
        organizationKind: 'supplier',
      },
    })
    expect(registered.status(), `register the seller: ${await registered.text()}`).toBe(201)
    const sellerToken = ((await registered.json()) as { accessToken: string }).accessToken

    /* Every garage record of this run answers 404 to the seller… */
    for (const path of [
      `/procurement/purchase-orders/${po._id}`,
      `/accounting/supplier-bills/${bill!._id}`,
      `/inventory/${part!._id}`,
      `/parts-network/requests/${rfq!._id}`,
      `/parts-network/quotations/${quotation._id}`,
    ]) {
      const res = await page.request.get(`/api/v1${path}`, { headers: { authorization: `Bearer ${sellerToken}` } })
      expect(res.status(), `the seller reading ${path}`).toBe(404)
    }
    /* …a well-formed stock movement against the garage's part answers not
     * found (the manifest's SUP-09 failure state), not a permission error… */
    const foreignMove = await page.request.post(`/api/v1/inventory/${part!._id}/movement`, {
      headers: { authorization: `Bearer ${sellerToken}`, 'idempotency-key': `gp03-foreign-${stamp}` },
      data: { type: 'in', qty: 1, reason: 'cross-tenant probe' },
    })
    expect(foreignMove.status(), `a movement against the garage's part: ${await foreignMove.text()}`).toBe(404)
    /* …and its lists hold none of the garage's rows. */
    for (const path of ['/procurement/purchase-orders', '/accounting/supplier-bills', '/parts-network/requests', '/inventory']) {
      const res = await page.request.get(`/api/v1${path}?pageSize=200`, { headers: { authorization: `Bearer ${sellerToken}` } })
      expect(res.status(), `the seller listing ${path}`).toBe(200)
      const ids = ((await res.json()) as { rows: Row[] }).rows.map((r) => r._id)
      for (const garageId of [po._id, bill!._id, part!._id, rfq!._id]) expect(ids).not.toContain(garageId)
    }

    /* In its own browser session, the seller's workspace shows none of it. */
    const seller = await signedInAs(browser, baseURL!, sellerEmail, sellerPassword)
    await seller.page.goto('/purchase-order')
    await expect(seller.page.getByRole('heading', { level: 1, name: 'Purchase order' })).toBeVisible()
    await expect(seller.page.getByText('No purchase orders yet')).toBeVisible()
    await expect(seller.page.getByText(po.code)).toHaveCount(0)
    await seller.page.goto('/accounts-payable')
    await expect(seller.page.getByRole('heading', { level: 1, name: 'Accounts Payable' })).toBeVisible()
    await expect(seller.page.getByText(bill!.code)).toHaveCount(0)
    await seller.close()

    /* And the reverse: the garage cannot read the seller's records. */
    const sellerRequest = await apiPost<Row>(page.request, sellerToken, '/parts-network/requests', {
      direction: 'outgoing',
      partName: `Seller probe ${stamp}`,
      qty: 1,
    })
    const reverse = await page.request.get(`/api/v1/parts-network/requests/${sellerRequest._id}`, {
      headers: { authorization: `Bearer ${tokens.parts}` },
    })
    expect(reverse.status(), "the garage reading the seller's request").toBe(404)
    await procurement.close()
  })
})
