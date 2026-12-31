/** The Inbox on a real server (BOARD-058): a customer writes from their app,
 *  the advisor reads it, answers with a quick reply and holds the
 *  conversation, a colleague takes it over and closes it, and the customer's
 *  next message opens it again. The pay link sent beside it opens the
 *  customer's payments. */
import { axe } from './axe'
import { signInTo } from './e2e-org'
import { apiToken, expect, freshEnglishPage, test, uniq } from './fixtures'

const CUSTOMER = { email: 'ahmed@example.sa', name: 'Ahmed Al-Rashid' }
const ADVISOR = 'advisor@salisauto.sa'

test('staff share one inbox: unread, first to reply, take over, close and reopen', async ({ page, request, browser, signIn }, info) => {
  test.setTimeout(150_000)
  const stamp = uniq(info)
  const owner = await apiToken(request)
  const customerToken = await apiToken(request, CUSTOMER.email)
  async function call<T>(token: string, method: 'POST' | 'GET' | 'DELETE', path: string, data?: unknown): Promise<T> {
    const res = await request.fetch(`/api/v1/${path}`, { method, headers: { authorization: `Bearer ${token}` }, data })
    expect(res.ok(), `${method} ${path}: ${res.status()} ${await res.text()}`).toBe(true)
    return (res.status() === 204 ? undefined : await res.json()) as T
  }
  const write = (body: string) => call(customerToken, 'POST', 'portal/customer/messages', { body })
  const customers = await call<{ rows: { _id: string; name: string }[] }>(owner, 'GET', 'customers?pageSize=100')
  const ahmed = customers.rows.find((row) => row.name === CUSTOMER.name)!
  const invoice = await call<{ _id: string }>(owner, 'POST', 'invoices', {
    customerId: ahmed._id,
    customerName: ahmed.name,
    dueDate: '2099-01-01',
    lines: [{ kind: 'labour', description: `Service ${stamp}`, qty: 1, unitPriceHalalas: 40_000 }],
  })
  await call(owner, 'POST', `invoices/${invoice._id}/issue`, {})
  const reply = { textAr: `سيارتك جاهزة ${stamp}`, textEn: `Your car is ready ${stamp}` }
  await write(`Is it finished? ${stamp}`)

  const advisor = await freshEnglishPage(browser, info.project.use.baseURL!)
  const customer = await freshEnglishPage(browser, info.project.use.baseURL!)
  try {
    /* ---- A manager writes a quick reply, from the conversation. */
    await signIn(page, 'owner@salisauto.sa')
    await page.goto(`/inbox/${encodeURIComponent(`portal:${ahmed._id}`)}`)
    const main = page.getByRole('main')
    await expect(main.getByRole('log')).toContainText(`Is it finished? ${stamp}`)
    await main.getByRole('button', { name: /^(Add|Edit) quick replies$/ }).click()
    const dialog = page.getByRole('dialog')
    const add = dialog.getByRole('button', { name: 'Add a quick reply' })
    if (await add.isVisible()) await add.click()
    await dialog.getByLabel(/Reply in Arabic/).fill(reply.textAr)
    await dialog.getByLabel(/Reply in English/).fill(reply.textEn)
    expect(await axe(page)).toEqual([])
    await dialog.getByRole('button', { name: 'Save' }).click()
    await expect(dialog.getByText(reply.textEn)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)

    /* ---- The advisor finds it unread, and reading clears their own mark. */
    await signIn(advisor.page, ADVISOR)
    await advisor.page.goto('/inbox')
    const desk = advisor.page.getByRole('main')
    const row = desk.getByRole('list', { name: 'Conversations' }).getByRole('button').filter({ hasText: `Is it finished? ${stamp}` })
    await expect(row.getByText(/^Unread messages: \d+$/)).toHaveCount(1)
    expect(await axe(advisor.page)).toEqual([])
    await row.click()
    await expect(row.getByText(/^Unread messages: \d+$/)).toHaveCount(0)

    /* ---- Their answer makes the conversation theirs. */
    await desk.getByRole('button', { name: new RegExp(`${reply.textEn}|${reply.textAr}`) }).click()
    await expect(desk.getByLabel('Message', { exact: true })).toHaveValue(new RegExp(stamp))
    expect(await axe(advisor.page)).toEqual([])
    await desk.getByRole('button', { name: 'Send reply' }).click()
    await expect(advisor.page.getByText('Reply sent')).toBeVisible()
    await desk.getByRole('radio', { name: /^Mine/ }).check()
    await expect(desk.getByRole('list', { name: 'Conversations' }).getByRole('button').filter({ hasText: stamp })).toHaveCount(1)

    /* ---- The pay link, in the app and ready for WhatsApp. */
    await expect(desk.getByRole('link', { name: 'Send pay link · Send on WhatsApp' })).toHaveAttribute('href', /^https:\/\/wa\.me\/9665\d{8}\?text=./)
    await desk.getByRole('button', { name: 'Send pay link' }).click()
    await expect(desk.getByRole('button', { name: 'Send pay link' })).toBeDisabled()
    await customer.page.setViewportSize({ width: 390, height: 844 })
    await signInTo(customer.page, CUSTOMER.email, /customer/)
    await customer.page.goto('/customer-app/notifications')
    await customer.page.getByText(/ready to pay|جاهزة للدفع/).first().click()
    await expect(customer.page).toHaveURL(/\/customer-app-payments/)

    /* ---- The owner takes it over and closes it. */
    await page.reload()
    await main.getByRole('button', { name: 'Take over' }).click()
    await expect(main.getByRole('button', { name: 'Take over' })).toHaveCount(0)
    await main.getByRole('button', { name: 'Close conversation' }).click()
    await expect(main.getByRole('button', { name: 'Reopen conversation' })).toBeVisible()
    await expect(main.getByRole('button', { name: 'Send reply' })).toHaveCount(0)

    /* ---- The customer writes again, and it is open by itself, on a phone. */
    await write(`One more thing ${stamp}`)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/inbox')
    const again = main.getByRole('list', { name: 'Conversations' }).getByRole('button').filter({ hasText: `One more thing ${stamp}` })
    await expect(again).toHaveCount(1)
    expect(await axe(page)).toEqual([])
    await again.click()
    await expect(main.getByRole('button', { name: 'Close conversation' })).toBeVisible()
    expect(await axe(page)).toEqual([])
  } finally {
    await advisor.context.close()
    await customer.context.close()
    const list = await call<{ rows: { id: string; textEn: string }[] }>(owner, 'GET', 'inbox/quick-replies')
    for (const saved of list.rows.filter((item) => item.textEn === reply.textEn)) await call(owner, 'DELETE', `inbox/quick-replies/${saved.id}`)
  }
})
