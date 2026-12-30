/** Reviews on a real server (BOARD-029), from the payment to the call: a
 *  finished job is paid, the customer finds one request to rate it in their app
 *  and leaves two stars, the owner is told, and staff answer the review and give
 *  the call to somebody. The customer then reads the answer. */
import { axe } from './axe'
import { recordBeforeStage, signInTo } from './e2e-org'
import { apiCreateJob, apiSendEstimate, apiToken, expect, freshEnglishPage, test, uniq } from './fixtures'

const CUSTOMER = { email: 'ahmed@example.sa', name: 'Ahmed Al-Rashid' }

test('a paid visit is rated, answered and followed up', async ({ page, request, browser, baseURL, signIn }, info) => {
  test.setTimeout(150_000)
  const stamp = uniq(info)
  const owner = await apiToken(request)
  const advisor = await apiToken(request, 'advisor@salisauto.sa')
  const manager = await apiToken(request, 'manager@salisauto.sa')

  async function send<T>(method: 'get' | 'post', token: string, path: string, data?: unknown): Promise<T> {
    const res = await request[method](`/api/v1/${path}`, {
      headers: { authorization: `Bearer ${token}`, 'idempotency-key': `reviews-${stamp}-${path}` },
      ...(data === undefined ? {} : { data }),
    })
    expect(res.status(), `${path}: ${await res.text()}`).toBeLessThan(300)
    return (await res.json()) as T
  }
  type Saved = { _id: string }

  /* ---- The visit: estimated, agreed, repaired, checked, billed and paid. */
  const { rows: customers } = await send<{ rows: (Saved & { name: string })[] }>('get', owner, 'customers?pageSize=100')
  const customerId = customers.find((row) => row.name === CUSTOMER.name)!._id
  const about = { customerId, customerName: CUSTOMER.name, vehicleLabel: 'Toyota Camry 2022' }
  const job = await apiCreateJob(request, owner, about)
  for (const to of ['inspection', 'estimate']) {
    await send('post', owner, `jobs/${job._id}/transition`, { to, ...(await recordBeforeStage(request, owner, job._id, to)) })
  }
  const lines = [{ description: 'Periodic service', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }]
  const estimate = await send<Saved>('post', advisor, 'estimates', { ...about, jobCardId: job._id, lines })
  await apiSendEstimate(request, advisor, estimate._id)
  await send('post', advisor, `estimates/${estimate._id}/sign-on-behalf`, { note: 'Agreed by phone' })
  await send('post', owner, `estimates/${estimate._id}/approve`, {})
  const work = await send<{ rows: { lineId: string }[] }>('get', owner, `jobs/${job._id}/work-lines`)
  for (const line of work.rows) await send('post', owner, `jobs/${job._id}/work-lines/${line.lineId}/done`, {})
  await send('post', owner, `jobs/${job._id}/transition`, { to: 'qc' })
  const { items } = await send<{ items: { key: string }[] }>('get', manager, 'workshop/qc-checklist')
  await send('post', manager, `jobs/${job._id}/qc-result`, { result: 'pass', items: items.map(({ key }) => ({ key, passed: true })) })
  const at = await send<{ stage: string; id: string }>('get', owner, `jobs/${job._id}`)
  if (at.stage === 'qc') await send('post', manager, `jobs/${job._id}/transition`, { to: 'delivery' })
  const invoice = await send<Saved>('post', owner, 'invoices', {
    customerId,
    customerName: CUSTOMER.name,
    jobCardId: job._id,
    dueDate: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
    lines,
  })
  await send('post', owner, `invoices/${invoice._id}/issue`, {})
  await send('post', owner, `invoices/${invoice._id}/payments`, { amountHalalas: 11_500, method: 'Cash' })

  /* ---- The customer opens the request and rates the visit. */
  const comment = `I waited an hour ${stamp}`
  await signInTo(page, CUSTOMER.email, /customer/)
  await page.goto('/customer-app/notifications')
  await page.getByText('كيف كانت زيارتك؟').first().click()
  await expect(page).toHaveURL(/\/customer-app\/orders$/)
  const rate = page.locator('section[aria-labelledby="rate-visit"]')
  const visits = rate.getByRole('group', { name: 'Visit to rate' })
  if (await visits.count()) await visits.getByRole('button', { name: at.id }).click()
  await expect(rate.getByText(at.id).first()).toBeVisible()
  await rate.getByRole('radio').nth(1).click()
  await rate.getByRole('textbox').fill(comment)
  await rate.getByRole('button', { name: /Send|Submit/ }).click()
  await expect(page.getByText('Thank you for your rating.')).toBeVisible()

  /* ---- Staff: the alert, the answer and the call. */
  const inbox = await request.get('/api/v1/notifications?pageSize=50', { headers: { authorization: `Bearer ${owner}` } })
  expect(await inbox.text()).toContain(`2★ · ${at.id}`)
  const staff = await freshEnglishPage(browser, baseURL!)
  try {
    await signIn(staff.page)
    await staff.page.goto('/customer-reviews-ratings')
    const row = staff.page.getByRole('listitem').filter({ hasText: comment })
    await expect(row).toContainText(at.id)
    await expect(row.getByRole('link', { name: 'Open in WhatsApp' })).toHaveAttribute('href', /^https:\/\/wa\.me\/9665\d{8}\?text=./)
    expect(await axe(staff.page)).toEqual([])
    await row.getByRole('button', { name: 'Edit' }).click()
    await row.getByRole('textbox', { name: 'Your reply' }).fill(`We are sorry ${stamp}`)
    await row.getByRole('button', { name: 'Send reply' }).click()
    await expect(row.getByRole('status').first()).toContainText('Replied')

    const card = staff.page.getByRole('region', { name: /Latest low rating/ })
    await expect(card).toContainText(comment)
    await card.getByRole('button', { name: 'Assign call' }).click()
    const who = card.getByLabel('Who will call the customer?')
    await expect(who.locator('option')).not.toHaveCount(1)
    await who.selectOption({ index: 1 })
    expect(await axe(staff.page)).toEqual([])
    await card.getByRole('button', { name: 'Assign', exact: true }).click()
    await expect(card.getByRole('status')).toContainText('Call assigned to')

    /* What was saved is what a new visit reads. */
    await staff.page.reload()
    await expect(card.getByRole('status')).toContainText(/Call assigned to .* Today/)
    await expect(row).toHaveCount(0)
    await staff.page.getByRole('button', { name: /^Low/ }).click()
    await expect(row).toContainText(`We are sorry ${stamp}`)
  } finally {
    await staff.context.close()
  }

  const customer = await apiToken(request, CUSTOMER.email)
  const thread = await request.get('/api/v1/portal/customer/messages', { headers: { authorization: `Bearer ${customer}` } })
  expect(await thread.text()).toContain(`We are sorry ${stamp}`)
})
