/** RA6 (8.2.10) — an estimate is created and sent to the customer.
 *
 *  The advisor (the role that holds `estimates:c` and `e`) drives the
 *  workshop's own estimate stage: the job card is moved to the estimate
 *  stage through the API as the e2e owner, then the advisor types the first
 *  line of work on `/workshop-estimate`, creates the estimate, and sends it
 *  to the customer from the same screen's Customer approval panel.
 *
 *  "Sent" in this product is two server round trips — the draft is marked
 *  `sent` (a quote is priced first, put forward second, SAL-11) and a
 *  single-use approval link is issued for the customer. The spec proves
 *  both: the link the screen shows, and the estimate's own status and
 *  server-summed money on the API. No messaging provider is configured in this
 *  lane, so nothing is texted; the spec also proves the screen says so, and
 *  does not claim the link went out. The customer's signing of that link is
 *  the lane's `estimate-approval.spec.ts`; it is not restated here.
 */
import { apiToken, expect, test } from './fixtures'
import { e2eAdvanceJob, e2eCreateJob, E2E_LOGIN, E2E_SEED } from './e2e-org'

test.describe('RA6 — an estimate is created and sent to the customer', () => {
  test('type the first line, create the estimate, send the approval link', async ({ page, request, signIn }) => {
    test.setTimeout(150_000)

    const token = await apiToken(request, E2E_LOGIN.owner)

    /* ── Setup: a card at the estimate stage on the seeded customer. */
    const customers = await request.get('/api/v1/customers?pageSize=100', {
      headers: { authorization: `Bearer ${token}` },
    })
    expect(customers.status(), 'read customers').toBe(200)
    const salim = ((await customers.json()) as { rows: { name: string; _id: string }[] }).rows.find(
      (row) => row.name === E2E_SEED.customerSalim,
    )
    expect(salim, 'the seeded customer exists').toBeTruthy()

    const job = await e2eCreateJob(request, 'owner', {
      customerName: E2E_SEED.customerSalim,
      customerId: salim!._id,
      vehicleLabel: E2E_SEED.vehicleSalim,
    })
    await e2eAdvanceJob(request, 'owner', job._id, 'estimate')

    /* ── Create the estimate as the advisor. */
    await signIn(page, E2E_LOGIN.advisor)
    await page.goto(`/workshop-estimate?id=${encodeURIComponent(job.id)}`)
    await expect(page.getByRole('heading', { name: 'Cost Estimate' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Create the estimate' })).toBeVisible()

    await page.getByLabel('Description').fill('Front brake pads replacement')
    // The panel's Package label mentions "type the first line", so the Type
    // field is matched by its accessible name with a case-sensitive regex
    // (the package label carries only lowercase "type").
    await page.getByRole('combobox', { name: /Type/ }).selectOption('part')
    await page.getByLabel('Quantity').fill('1')
    await page.getByLabel('Unit price (SAR, before VAT)').fill('400')
    await page.getByRole('button', { name: 'Create estimate' }).click()
    await expect(page.getByText('Estimate created')).toBeVisible()

    // The panel is gone once the estimate exists, and the approval panel the
    // same screen draws for it is waiting.
    await expect(page.getByRole('heading', { name: 'Create the estimate' })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Customer approval' })).toBeVisible()
    await expect(page.getByText('Waiting', { exact: true }).first()).toBeVisible()

    /* ── Send it to the customer: the approval link. */
    await page.getByRole('radio', { name: 'SMS' }).click()
    const issueResponse = page.waitForResponse((response) => response.url().endsWith('/issue-approval-link'))
    await page.getByRole('button', { name: 'Send approval link' }).click()
    // The server's own word on the message: no provider, so none was sent.
    const issued = await issueResponse
    expect(issued.status(), 'issue the approval link').toBe(201)
    expect(((await issued.json()) as { delivery: unknown }).delivery).toEqual({ channel: 'sms', outcome: 'unavailable' })

    // The single-use link the server issued, shown once in the panel.
    const linkField = page.getByLabel('Approval link')
    await expect(linkField).toHaveValue(/token=/)
    // The panel says what happened to the message, and what to do instead.
    await expect(
      page.getByText('Messaging is not set up for this garage. Copy the link and send it yourself.', { exact: true }),
    ).toBeVisible()
    // This lane connects no messaging provider, so no text left the server:
    // the customer-signature row says the link was created (W1) and that the
    // signature still waits, and nothing claims "Link sent".
    await expect(page.getByText('Link created', { exact: true })).toBeVisible()
    await expect(
      page.getByRole('listitem').filter({ hasText: 'Customer signature' }).getByText('Waiting', { exact: true }),
    ).toBeVisible()
    await expect(page.getByText('Link sent')).toHaveCount(0)

    /* ── The server's own record: sent, with the server-summed money. */
    const byJob = await request.get(`/api/v1/estimates?filter[jobCardId]=${encodeURIComponent(job._id)}&pageSize=10`, {
      headers: { authorization: `Bearer ${token}` },
    })
    expect(byJob.status(), 'read estimates by job').toBe(200)
    const estimate = ((await byJob.json()) as {
      rows: { status: string; subtotalHalalas: number; taxHalalas: number; totalHalalas: number; jobCardId: string }[]
    }).rows[0]
    expect(estimate, 'the created estimate is on the API').toBeTruthy()
    expect(estimate!.status).toBe('sent')
    expect(estimate!.jobCardId).toBe(job._id)
    // 1 × SAR 400 net = 40000 halalas; VAT 15% = 6000; total 46000.
    expect(estimate!.subtotalHalalas).toBe(40_000)
    expect(estimate!.taxHalalas).toBe(6_000)
    expect(estimate!.totalHalalas).toBe(46_000)
  })
})
