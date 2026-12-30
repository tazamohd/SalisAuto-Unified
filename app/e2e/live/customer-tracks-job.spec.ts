/** CustomerJob on a real server: a customer follows their own job.
 *
 *  Staff put work found during the repair in front of the customer — an
 *  inspection finding with a real photo, checked, released onto an estimate and
 *  sent. The customer signs in with their own login and sees the stage times
 *  the server recorded, the released photo's own bytes, the item waiting for
 *  them and who sent it, and opens it from the pinned action. The finding staff
 *  did not release, and what staff wrote among themselves, are nowhere on it.
 */
import type { Page } from '@playwright/test'
import { apiCreateJob, apiIssueApprovalLink, apiSendEstimate, apiToken, expect, test, uniq } from './fixtures'
import { axe } from './axe'
import { recordBeforeStage, signInTo } from './e2e-org'

const CUSTOMER = { email: 'ahmed@example.sa', name: 'Ahmed Al-Rashid' }
const ADVISOR = { email: 'advisor@salisauto.sa', name: 'Service Advisor' }

const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

/** What the signed-in customer's own inbox says is new, asked by the page. */
async function apiInbox(page: Page): Promise<number> {
  const answer = page.waitForResponse((res) => res.url().includes('/api/v1/customer-app/notifications') && res.ok())
  await page.goto('/customer-app/notifications')
  return ((await (await answer).json()) as { unread: number }).unread
}

test('a customer follows their job, sees what was released to them, and opens the added item', async ({
  page,
  request,
}, testInfo) => {
  test.setTimeout(120_000)
  const stamp = uniq(testInfo)
  const owner = await apiToken(request)
  const manager = await apiToken(request, 'manager@salisauto.sa')
  const advisor = await apiToken(request, ADVISOR.email)

  async function post<T>(token: string, path: string, data: unknown, status: number): Promise<T> {
    const res = await request.post(`/api/v1/${path}`, { headers: { authorization: `Bearer ${token}` }, data })
    expect(res.status(), `${path}: ${await res.text()}`).toBe(status)
    return (await res.json()) as T
  }

  /* ---- Setup: the customer's car, under repair. */
  const customers = await request.get('/api/v1/customers?pageSize=100', { headers: { authorization: `Bearer ${owner}` } })
  const ahmed = ((await customers.json()) as { rows: { name: string; _id: string }[] }).rows.find(
    (row) => row.name === CUSTOMER.name,
  )!
  const job = await apiCreateJob(request, owner, {
    customerName: CUSTOMER.name,
    customerId: ahmed._id,
    vehicleLabel: 'Toyota Camry 2022',
  })
  const finding = async (item: string, internalNote: string) => {
    const row = await post<{ _id: string }>(owner, `job-cards/${job._id}/inspection-findings`, {
      category: 'Brakes',
      item,
      severity: 'urgent',
      internalNote,
    }, 201)
    const upload = await request.post(`/api/v1/inspection-findings/${row._id}/media?stage=before`, {
      headers: { authorization: `Bearer ${owner}` },
      multipart: { file: { name: 'photo.png', mimeType: 'image/png', buffer: PHOTO } },
    })
    expect(upload.status(), await upload.text()).toBe(201)
    return row._id
  }
  for (const to of ['inspection', 'estimate']) {
    await post(owner, `jobs/${job._id}/transition`, {
      to,
      reason: `internal reason ${stamp}`,
      ...(await recordBeforeStage(request, owner, job._id, to)),
    }, 200)
  }
  const draft = (description: string) =>
    post<{ _id: string; id: string }>(advisor, 'estimates', {
      customerId: ahmed._id,
      customerName: CUSTOMER.name,
      vehicleLabel: 'Toyota Camry 2022',
      jobCardId: job._id,
      lines: [{ description, kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
    }, 201)
  // The first estimate, signed and approved: that alone starts the repair.
  const agreed = await draft('Periodic service')
  await apiSendEstimate(request, advisor, agreed._id)
  await post(advisor, `estimates/${agreed._id}/sign-on-behalf`, { note: `internal signing note ${stamp}` }, 200)
  await post(owner, `estimates/${agreed._id}/approve`, {}, 200)

  /* ---- Work found during the repair: one finding released, one kept back. */
  const released = await finding(`Rear brake pads ${stamp}`, `internal note ${stamp}`)
  await finding(`Not released ${stamp}`, `internal note ${stamp}`)
  const estimate = await draft('Fitting')
  await post(owner, `inspection-findings/${released}/request-check`, {}, 200)
  await post(manager, `inspection-findings/${released}/supervisor-decision`, { decision: 'approve' }, 200)
  await post(advisor, `inspection-findings/${released}/advisor-release`, {
    estimateId: estimate._id,
    customerNote: 'The pads are nearly worn through.',
    lineDescription: 'Rear brake pads',
    lineKind: 'part',
    priceHalalas: 24_783,
  }, 200)
  await apiIssueApprovalLink(request, advisor, estimate._id)

  /* ---- The customer, on a phone, with their own login. */
  await page.setViewportSize({ width: 390, height: 844 })
  await signInTo(page, CUSTOMER.email, /customer/)

  /* ---- Home names what waits for an answer and lists the car as here, then
   *      opens the approval. The number of new notifications is the server's. */
  const inbox = await apiInbox(page)
  const home = page.getByRole('main')
  await page.goto('/customer-app/home')
  await expect(home.getByRole('heading', { level: 1, name: new RegExp(`^Good \\w+, ${CUSTOMER.name}$`) })).toBeVisible()
  const waiting = home.getByRole('region', { name: '2 items need your approval' }).filter({ hasText: 'Fitting, Rear brake pads' })
  await expect(waiting).toHaveCount(1)
  await expect(home.getByRole('region', { name: /My Vehicles/ })).toContainText('In the workshop')
  await expect(
    page.getByRole('link', { name: inbox > 0 ? `Notifications, ${inbox} new` : 'Notifications', exact: true }),
  ).toBeVisible()
  expect(await axe(page)).toEqual([])
  await waiting.getByRole('button', { name: 'Review and respond' }).click()
  await expect(page).toHaveURL(/\/estimate-approval\?token=/)

  await page.goto(`/customer-app/service-tracking?job=${encodeURIComponent(job.id)}`)

  const timeline = page.getByRole('list', { name: 'Progress' })
  await expect(timeline.getByRole('listitem')).toHaveCount(7)
  // The time the server recorded for leaving check-in, on the workshop's clock.
  await expect(timeline.getByRole('listitem').filter({ hasText: 'Checked in' })).toHaveText(/\d{1,2}:\d{2} [AP]M/)
  await expect(timeline.locator('[aria-current="step"]')).toContainText('Repair in progress')
  await expect(timeline.getByRole('listitem').filter({ hasText: 'Estimate approval' })).toContainText('115.00 SAR')
  await expect(timeline.getByRole('listitem').filter({ hasText: 'Needs your approval' })).toContainText('Rear brake pads')
  await expect(timeline.getByRole('listitem').filter({ hasText: 'Multi-point check' })).toContainText('Photos: 1 · Findings: 1 · Urgent: 1')

  const photo = page.getByRole('link', { name: /Open the inspection report/ }).getByRole('img')
  await expect(photo).toHaveCount(1)
  await expect
    .poll(() => photo.evaluate((img) => (img as HTMLImageElement).naturalWidth), { message: 'the released photo is drawn' })
    .toBeGreaterThan(0)

  await expect(page.getByText(ADVISOR.name, { exact: true })).toBeVisible()
  const shown = await page.locator('body').innerText()
  for (const kept of [`Not released ${stamp}`, `internal note ${stamp}`, `internal reason ${stamp}`, `internal signing note ${stamp}`]) {
    expect(shown).not.toContain(kept)
  }

  /* ---- The message button carries the job into the conversation, and what
   *      the customer writes is on the server under that job. */
  await page.getByRole('link', { name: 'Message the workshop' }).click()
  await expect(page.getByRole('combobox', { name: 'About' })).toHaveValue(job._id)
  await page.getByRole('textbox', { name: 'Your message' }).fill(`When will it be ready? ${stamp}`)
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(page.getByRole('listitem').filter({ hasText: `When will it be ready? ${stamp}` })).toContainText(job.id)
  const thread = await request.get('/api/v1/crm/portal-messages', { headers: { authorization: `Bearer ${owner}` } })
  const sent = ((await thread.json()) as { messages: { body: string; jobCardId: string | null }[] }).messages.find((m) =>
    m.body.includes(stamp),
  )
  expect(sent?.jobCardId).toBe(job._id)

  /* ---- The pinned action opens the item, in the advisor's name and not the
   *      customer's own, who asked for the fresh link. */
  await page.goto(`/customer-app/service-tracking?job=${encodeURIComponent(job.id)}`)
  await page.getByRole('button', { name: 'Review the added item' }).click()
  await expect(page).toHaveURL(/\/estimate-approval\?token=/)
  await expect(page.getByText(estimate.id)).toBeVisible()
  await expect(page.getByText(ADVISOR.name).first()).toBeVisible()
})
