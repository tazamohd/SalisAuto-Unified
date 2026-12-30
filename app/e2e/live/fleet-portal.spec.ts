/** The fleet portal on a real server (BOARD-056): a fleet manager opens the
 *  portal with their own login, sees the estimate above the fleet's limit with
 *  the released photo, asks a question, reads the answer an advisor typed on
 *  the estimate page, and approves. The workshop sees the approval and still
 *  has its own to give.
 *
 *  The manager is the seeded customer, made the manager for this test and not
 *  after it: other specs sign in as the same person, and a fleet's member who
 *  does not manage it sees only their own. */
import { axe } from './axe'
import { signInTo } from './e2e-org'
import { apiCreateJob, apiFirstPage, apiSendEstimate, apiToken, expect, freshEnglishPage, test, uniq } from './fixtures'

const MANAGER = { email: 'ahmed@example.sa', name: 'Ahmed Al-Rashid' }
const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

test('a fleet manager asks, reads the workshop’s answer and approves', async ({ page, request, browser, signIn }, info) => {
  test.setTimeout(150_000)
  const stamp = uniq(info)
  const owner = await apiToken(request)
  const manager = await apiToken(request, 'manager@salisauto.sa')
  const advisor = await apiToken(request, 'advisor@salisauto.sa')
  async function call<T>(method: 'POST' | 'PUT' | 'PATCH' | 'GET', token: string, path: string, data?: unknown): Promise<T> {
    const res = await request.fetch(`/api/v1/${path}`, { method, headers: { authorization: `Bearer ${token}` }, data })
    expect(res.ok(), `${method} ${path}: ${res.status()} ${await res.text()}`).toBe(true)
    return (await res.json()) as T
  }

  const customers = await call<{ rows: { _id: string; name: string; type: string }[] }>('GET', owner, 'customers?pageSize=100')
  const ahmed = customers.rows.find((row) => row.name === MANAGER.name)!
  const fleet = (await call<{ rows: { _id: string; name: string }[] }>('GET', owner, 'fleets')).rows[0]!
  const before = await call<{ monthlyBudgetHalalas: number | null; autoApprovalLimitHalalas: number | null }>('GET', owner, `fleets/${fleet._id}/portal-settings`)

  await call('PATCH', owner, `customers/${ahmed._id}`, { fleetId: fleet._id })
  await call('PUT', owner, `fleets/${fleet._id}/portal-settings`, {
    monthlyBudgetHalalas: 3_000_000,
    autoApprovalLimitHalalas: 5_000,
    managerCustomerIds: [ahmed._id],
  })
  const staff = await freshEnglishPage(browser, info.project.use.baseURL!)
  try {
    /* ---- The estimate: one released finding with its photo, over the limit. */
    const job = await apiCreateJob(request, owner, { customerName: ahmed.name, customerId: ahmed._id, vehicleLabel: `Elantra ${stamp}` })
    const finding = await call<{ _id: string }>('POST', owner, `job-cards/${job._id}/inspection-findings`, {
      category: 'A/C',
      item: 'Compressor',
      severity: 'urgent',
      internalNote: `internal note ${stamp}`,
    })
    const upload = await request.post(`/api/v1/inspection-findings/${finding._id}/media?stage=before`, {
      headers: { authorization: `Bearer ${owner}` },
      multipart: { file: { name: 'photo.png', mimeType: 'image/png', buffer: PHOTO } },
    })
    expect(upload.status(), await upload.text()).toBe(201)
    const estimate = await call<{ _id: string; id: string }>('POST', advisor, 'estimates', {
      customerId: ahmed._id,
      customerName: ahmed.name,
      vehicleLabel: `Elantra ${stamp}`,
      jobCardId: job._id,
      lines: [{ description: 'Labour', kind: 'labour', qty: 2, unitPriceHalalas: 10_000 }],
    })
    await call('POST', owner, `inspection-findings/${finding._id}/request-check`, {})
    await call('POST', manager, `inspection-findings/${finding._id}/supervisor-decision`, { decision: 'approve' })
    await call('POST', advisor, `inspection-findings/${finding._id}/advisor-release`, {
      estimateId: estimate._id,
      customerNote: 'The compressor has failed.',
      lineDescription: 'Compressor',
      lineKind: 'part',
      priceHalalas: 30_000,
    })
    await apiSendEstimate(request, advisor, estimate._id)

    /* ---- The manager, on a phone, with their own login. */
    await page.setViewportSize({ width: 390, height: 844 })
    await signInTo(page, MANAGER.email, /customer/)
    await page.goto('/fleet-portal')
    const main = page.getByRole('main')
    await expect(main.getByRole('heading', { level: 1, name: new RegExp(`^Good \\w+, ${MANAGER.name.split(' ')[0]}$`) })).toBeVisible()
    const card = main.getByRole('heading', { level: 3, name: new RegExp(stamp) }).locator('xpath=ancestor::*[.//button][1]')
    await expect(card).toContainText('200.00 SAR')
    await expect(card).toContainText('575.00 SAR')
    await expect
      .poll(() => card.getByRole('img', { name: /Inspection photo 1/ }).evaluate((img) => (img as HTMLImageElement).naturalWidth), {
        message: 'the released photo is drawn',
      })
      .toBeGreaterThan(0)
    await expect(main).not.toContainText('internal note')
    await expect(main.getByRole('listitem').filter({ hasText: `Elantra ${stamp}` })).toContainText('Waiting for your approval')
    expect(await axe(page)).toEqual([])

    await card.getByRole('radio', { name: /Ask the workshop a question/ }).click()
    await card.getByRole('textbox', { name: 'Your question' }).fill(`Is it OEM? ${stamp}`)
    await card.getByRole('button', { name: 'Send' }).click()
    await expect(card.getByRole('status')).toContainText('Your question is with the workshop')
    await expect(card).toContainText('Waiting for the workshop to answer')

    /* ---- The advisor is told, and answers on the estimate. */
    await signIn(staff.page, 'advisor@salisauto.sa')
    const inbox = await call<{ rows: { title: string; body: string }[] }>('GET', advisor, 'notifications')
    expect(inbox.rows.map((row) => row.title)).toContain('Fleet asked about an estimate')
    await staff.page.goto(`/estimate-detail?id=${encodeURIComponent(estimate.id)}`)
    const desk = staff.page.getByRole('main')
    await expect(desk.getByText(`Is it OEM? ${stamp}`)).toBeVisible()
    await expect(desk.getByText('Waiting for the fleet manager to decide in the fleet portal.')).toBeVisible()
    await desk.getByRole('textbox', { name: 'Answer to the fleet manager' }).fill(`Yes, from the agency ${stamp}`)
    expect(await axe(staff.page)).toEqual([])
    await desk.getByRole('button', { name: 'Send answer' }).click()
    await expect(desk.getByText(/^Workshop answer/)).toBeVisible()
    await expect(desk.getByRole('button', { name: 'Send answer' })).toHaveCount(0)

    /* ---- The manager reads it and approves. */
    await page.reload()
    await expect(card).toContainText(`Yes, from the agency ${stamp}`)
    await card.getByRole('radio', { name: /^Approve/ }).click()
    await card.getByRole('button', { name: 'Send' }).click()
    await expect(card.getByRole('status')).toContainText('Approved. The workshop will confirm')
    expect(await axe(page)).toEqual([])
    await page.reload()
    await expect(main.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(main.getByRole('list', { name: /^In the workshop now/ }).getByRole('listitem').filter({ hasText: `Elantra ${stamp}` })).toBeVisible()
    /* The answer stays readable once the estimate no longer waits for the fleet. */
    await expect(main.getByRole('list', { name: 'The workshop answered' }).getByRole('listitem').filter({ hasText: `Elantra ${stamp}` })).toContainText(`Yes, from the agency ${stamp}`)
    expect(await axe(page)).toEqual([])
    await expect(main.getByRole('heading', { level: 3, name: new RegExp(stamp) })).toHaveCount(0)

    /* ---- The fleet's yes is on the estimate; the workshop's own is not given. */
    await staff.page.reload()
    await expect(desk.getByText('Fleet approved', { exact: true })).toBeVisible()
    const read = await call<{ status: string }>('GET', advisor, `estimates/${estimate._id}`)
    expect(read.status).toBe('sent')
  } finally {
    await staff.context.close()
    await call('PUT', owner, `fleets/${fleet._id}/portal-settings`, {
      monthlyBudgetHalalas: before.monthlyBudgetHalalas,
      autoApprovalLimitHalalas: before.autoApprovalLimitHalalas,
      managerCustomerIds: [],
    })
  }
})
