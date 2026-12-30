/** WF9 (8.2.16) — an approval that waits too long is escalated to the next
 *  person.
 *
 *  Wording difference recorded in the PR: the product has **no time-based
 *  approval escalation** — nothing moves an approval to anyone after N hours
 *  (the only approval timers are the *customer* link's reminders and expiry).
 *  "Escalate" here is the **authority ladder**: an amount above a role's SAR
 *  ceiling stays in the queue flagged for that role ("Above your approval
 *  limit … — escalate to Branch Manager", with a disabled Escalate button), and
 *  segregation of duties routes a document away from whoever raised it to a
 *  different approver. With exactly the seven seeded roles, this spec proves
 *  both halves on two requisitions raised by the storekeeper and submitted by
 *  the owner (the only role holding `procurement:e`):
 *
 *  - the over-ceiling requisition waits in the queue, flagged for the
 *    accountant and refused for the owner (its submitter) — an approval
 *    genuinely waiting for a more senior approver this organization has not
 *    hired;
 *  - the within-ceiling requisition is refused for the owner the same way and
 *    is decided by the next person who may decide it — the accountant.
 */
import { expect, test, uniq } from './fixtures'
import { E2E_LOGIN, e2eToken, signInTo } from './e2e-org'

test.describe('WF9 — an approval that waits is escalated to the next person', () => {
  test('the over-ceiling row waits flagged; the within-ceiling row is decided by the next approver', async ({ page, request, browser, baseURL, signIn }, testInfo) => {
    test.setTimeout(150_000)

    const stamp = uniq(testInfo)
    // Unique requester names so this run's rows are findable however many
    // rows earlier runs left in the queue.
    const waitingName = `E2E Storekeeper A ${stamp}`
    const decidedName = `E2E Storekeeper B ${stamp}`
    const partsToken = await e2eToken(request, 'parts')
    const ownerToken = await e2eToken(request, 'owner')

    /* ── Setup: two requisitions, one above and one below the accountant's
     *    SAR 25,000 ceiling, both raised by the storekeeper and submitted by
     *    the owner. */
    const raised: { _id: string }[] = []
    for (const requisition of [
      { requesterName: waitingName, qty: 6, note: 'E2E over-ceiling stock order' }, // SAR 30,000
      { requesterName: decidedName, qty: 4, note: 'E2E within-ceiling stock order' }, // SAR 20,000
    ]) {
      const res = await request.post('/api/v1/procurement/requisitions', {
        headers: { authorization: `Bearer ${partsToken}` },
        data: {
          requesterName: requisition.requesterName,
          department: 'Parts & Inventory',
          lines: [{ description: requisition.note, qty: requisition.qty, estUnitPriceHalalas: 500_000 }],
        },
      })
      expect(res.status(), `raise requisition: ${await res.text()}`).toBe(201)
      const row = (await res.json()) as { _id: string }
      raised.push(row)
      const submitted = await request.post(`/api/v1/procurement/requisitions/${row._id}/submit`, {
        headers: { authorization: `Bearer ${ownerToken}` },
        data: {},
      })
      expect(submitted.status(), `submit requisition: ${await submitted.text()}`).toBe(200)
    }

    /* ── The accountant's inbox: the over-ceiling row is flagged and cannot
     *    be decided; the within-ceiling row is theirs to decide. */
    await signIn(page, E2E_LOGIN.accountant)
    await page.goto('/approval-inbox')
    await expect(page.getByRole('heading', { name: 'Waiting on you' })).toBeVisible()

    const waiting = page.getByRole('listitem').filter({ hasText: waitingName })
    await expect(waiting).toBeVisible()
    await expect(waiting.getByText('Requisition', { exact: true })).toBeVisible()
    await expect(waiting.getByText('Above limit')).toBeVisible()
    await expect(waiting.getByText(/Above your approval limit \(25,000\.00 SAR\)/)).toBeVisible()
    await expect(waiting.getByText('escalate to Branch Manager')).toBeVisible()
    // The row's only action is the disabled Escalate button — the queue never
    // offers a button the server would refuse.
    await expect(waiting.getByRole('button', { name: 'Escalate' })).toBeDisabled()

    const decidable = page.getByRole('listitem').filter({ hasText: decidedName })
    await expect(decidable).toBeVisible()
    await decidable.getByRole('button', { name: 'Approve', exact: true }).click()
    await expect(page.getByText('Approved', { exact: true }).first()).toBeVisible()
    // The row stays and says what was decided; it can no longer be decided.
    await expect(decidable.getByRole('status')).toHaveText('Approved')
    await expect(decidable.getByRole('button')).toHaveCount(0)
    // The over-ceiling row is still waiting.
    await expect(waiting).toBeVisible()

    /* ── The owner's inbox: both rows are refused for their submitter, which
     *    is what routed the decided one to the accountant. */
    const ownerContext = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } })
    try {
      await ownerContext.addInitScript(() => localStorage.setItem('salis-lang', 'en'))
      const ownerPage = await ownerContext.newPage()
      await signInTo(ownerPage, E2E_LOGIN.owner, /\/dashboard/)
      await ownerPage.goto('/approval-inbox')

      const ownerWaiting = ownerPage.getByRole('listitem').filter({ hasText: waitingName })
      await expect(ownerWaiting).toBeVisible()
      await expect(ownerWaiting.getByText('You raised this', { exact: true })).toBeVisible()
      await expect(ownerWaiting.getByText('needs a different approver')).toBeVisible()
      await expect(ownerWaiting.getByRole('button', { name: 'Approve', exact: true })).toBeDisabled()
    } finally {
      await ownerContext.close()
    }

    /* ── The server's own records: the over-ceiling row still waits; the
     *    within-ceiling row was decided by the accountant. */
    const stillWaiting = await request.get(`/api/v1/procurement/requisitions/${raised[0]!._id}`, {
      headers: { authorization: `Bearer ${ownerToken}` },
    })
    expect(stillWaiting.status(), 'read waiting requisition').toBe(200)
    const waitingRow = (await stillWaiting.json()) as { status: string }
    expect(waitingRow.status, 'the over-ceiling approval is still waiting').toBe('submitted')

    const decided = await request.get(`/api/v1/procurement/requisitions/${raised[1]!._id}`, {
      headers: { authorization: `Bearer ${ownerToken}` },
    })
    expect(decided.status(), 'read decided requisition').toBe(200)
    const decidedRow = (await decided.json()) as { status: string; approvedBy: string | null }
    expect(decidedRow.status).toBe('approved')
    expect(decidedRow.approvedBy, 'the decision records who decided').not.toBeNull()
  })
})
