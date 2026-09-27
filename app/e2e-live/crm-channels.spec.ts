import { expect, test, type Browser, type Page } from '@playwright/test'
import { LIVE_API, apiGet, apiToken, signInLive } from './helpers'

/** Pack AG (BLK-013 wave 2) against the real API and database: every screen
 *  that writes, writing through its own form, with the result read back
 *  straight from the API rather than from what the screen chose to render.
 *
 *   Loyalty Program     sets the point value (D-141)
 *   Customer Loyalty    records an adjustment; the balance is the ledger sum
 *   Referral Program    records a referral and converts it
 *   Marketing Automation creates, activates and runs an in-app rule
 *   Live Chat           replies to a customer's portal message
 *   Agent Console       logs a call with a follow-up task
 *   Refund Management   requests, approves (a different person) and pays a
 *                       refund; paying posts the reversing journal entry
 *   Canned Jobs → Customer App Marketplace
 *                       publishes a package and the customer sees it */

const CUSTOMER = 'ahmed@example.sa'

test.use({
  storageState: {
    cookies: [],
    origins: [{ origin: new URL(LIVE_API).origin, localStorage: [{ name: 'salis-lang', value: 'en' }] }],
  },
})

let seq = 0
async function send<T = unknown>(page: Page, method: 'POST' | 'PUT' | 'PATCH', token: string, path: string, data: unknown): Promise<T> {
  seq += 1
  const res = await page.request.fetch(`${LIVE_API}${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'idempotency-key': `ag-${Date.now()}-${seq}` },
    data,
  })
  expect(res.status(), `${method} ${path}: ${await res.text()}`).toBeLessThan(300)
  return (await res.json()) as T
}

/** A second person in their own browser context, so two sign-ins never share
 *  a session. */
async function asPerson(browser: Browser, email: string): Promise<{ page: Page; close: () => Promise<void> }> {
  const context = await browser.newContext({
    storageState: { cookies: [], origins: [{ origin: new URL(LIVE_API).origin, localStorage: [{ name: 'salis-lang', value: 'en' }] }] },
  })
  const page = await context.newPage()
  await signInLive(page, email)
  return { page, close: () => context.close() }
}

async function ahmedId(page: Page): Promise<string> {
  const token = await apiToken(page, CUSTOMER)
  const me = await apiGet<{ customer: { id: string } }>(page, token, '/portal/customer/profile')
  return me.customer.id
}

test('Loyalty Program sets the point value, and Customer Loyalty records an adjustment against the ledger', async ({ page, browser }) => {
  await signInLive(page, 'owner@salisauto.sa')
  await page.goto('/loyalty-program')
  await expect(page.getByText(/No points are being earned automatically/)).toBeVisible({ timeout: 15_000 })
  await page.getByLabel('Halalas per redeemed point').fill('50')
  await page.getByRole('button', { name: 'Save Setting' }).nth(1).click()
  await expect(page.getByText('SAR 0.50 per point')).toBeVisible({ timeout: 15_000 })

  const owner = await apiToken(page, 'owner@salisauto.sa')
  const summary = await apiGet<{ config: { pointValueHalalas: { configured: boolean; value: number } } }>(page, owner, '/crm/loyalty/summary')
  expect(summary.config.pointValueHalalas).toMatchObject({ configured: true, value: 50 })

  const customerId = await ahmedId(page)
  const manager$ = await asPerson(browser, 'manager@salisauto.sa')
  const mp = manager$.page
  await mp.goto('/customer-loyalty')
  await mp.getByLabel('Search by name or phone').fill('Ahmed')
  await mp.getByRole('row').filter({ hasText: 'Ahmed Al-Rashid' }).first().click({ timeout: 15_000 })
  await expect(mp.getByRole('heading', { name: 'Ahmed Al-Rashid' })).toBeVisible({ timeout: 15_000 })
  await mp.getByLabel('Entry').selectOption('adjust')
  await mp.getByLabel('Points').fill('40')
  await mp.getByLabel('Reason').fill('Goodwill for a late hand-over')
  await mp.getByRole('button', { name: /Record/ }).click()
  await expect(mp.getByText('Goodwill for a late hand-over')).toBeVisible({ timeout: 15_000 })
  await manager$.close()

  const manager = await apiToken(page, 'manager@salisauto.sa')
  const account = await apiGet<{ standing: { balance: number; valueHalalas: number }; entries: Array<{ kind: string; points: number; reason: string }> }>(
    page,
    manager,
    `/crm/loyalty/customers/${customerId}`,
  )
  expect(account.entries.find((e) => e.reason === 'Goodwill for a late hand-over')).toMatchObject({ kind: 'adjust', points: 40 })
  expect(account.standing.balance).toBe(account.entries.reduce((sum, e) => sum + e.points, 0))
  expect(account.standing.valueHalalas).toBe(account.standing.balance * 50)

  /* and the customer's own wallet shows the same ledger balance */
  const wallet = await apiGet<{ loyalty: { balance: number } }>(page, await apiToken(page, CUSTOMER), '/portal/customer/wallet')
  expect(wallet.loyalty.balance).toBe(account.standing.balance)
})

test('Referral Program records a referral and converts it', async ({ page }) => {
  const customerId = await ahmedId(page)
  const name = `Referred ${Date.now()}`
  await signInLive(page, 'advisor@salisauto.sa')
  await page.goto('/referral-program')
  await page.getByRole('button', { name: /Record Referral/ }).click({ timeout: 15_000 })
  const dialog = page.getByRole('dialog')
  await dialog.locator('#referral-referrer-search').fill('Ahmed')
  await expect(dialog.locator(`#referral-referrer option[value="${customerId}"]`)).toHaveCount(1, { timeout: 15_000 })
  await dialog.locator('#referral-referrer').selectOption(customerId)
  await dialog.locator('#referral-name').fill(name)
  await dialog.getByRole('button', { name: 'Save referral' }).click()
  await expect(dialog).toBeHidden()

  const advisor = await apiToken(page, 'advisor@salisauto.sa')
  const list = await apiGet<{ rows: Array<{ id: string; code: string; referredName: string; status: string; referrerCustomerId: string }> }>(page, advisor, '/crm/referrals')
  const created = list.rows.find((r) => r.referredName === name)
  expect(created).toMatchObject({ status: 'invited', referrerCustomerId: customerId })

  /* The referred person becomes a customer; converting names that record. */
  const newCustomer = await send<{ _id: string }>(page, 'POST', advisor, '/customers', { name, phone: `+9665${String(Date.now()).slice(-8)}` })
  await page.reload()
  const row = page.getByRole('row').filter({ hasText: created!.code })
  await row.getByRole('button', { name: 'Mark converted' }).click({ timeout: 15_000 })
  const convert = page.getByRole('dialog')
  await convert.locator('#referral-became-search').fill(name)
  await expect(convert.locator(`#referral-became option[value="${newCustomer._id}"]`)).toHaveCount(1, { timeout: 15_000 })
  await convert.locator('#referral-became').selectOption(newCustomer._id)
  await convert.getByRole('button', { name: 'Mark converted' }).click()
  /* exact: 'Mark converted' contains the word too, and would match at once. */
  await expect(row.getByText('Converted', { exact: true })).toBeVisible({ timeout: 15_000 })
  await expect(row.getByRole('button', { name: 'Mark converted' })).toHaveCount(0)

  const after = await apiGet<{ rows: Array<{ id: string; status: string; referredCustomerId: string | null; convertedAt: string | null }> }>(page, advisor, '/crm/referrals')
  expect(after.rows.find((r) => r.id === created!.id)).toMatchObject({ status: 'converted', referredCustomerId: newCustomer._id })
  expect(after.rows.find((r) => r.id === created!.id)?.convertedAt).toBeTruthy()
})

test('Marketing Automation creates, activates and runs an in-app rule', async ({ page }) => {
  const owner = await apiToken(page, 'owner@salisauto.sa')
  await send(page, 'PUT', owner, '/org-decisions/portal.serviceIntervalDays', { value: 180 })
  const ruleName = `Service reminder ${Date.now()}`

  await signInLive(page, 'manager@salisauto.sa')
  await page.goto('/marketing-automation')
  await page.getByRole('button', { name: /New Rule/ }).click({ timeout: 15_000 })
  const dialog = page.getByRole('dialog')
  await dialog.locator('#rule-name').fill(ruleName)
  await dialog.locator('#rule-message').fill('Your car is due for its service — reply to book.')
  await dialog.getByRole('button', { name: 'Save rule' }).click()
  await expect(dialog).toBeHidden()

  const row = page.getByRole('row').filter({ hasText: ruleName })
  await row.getByRole('button', { name: `Activate: ${ruleName}` }).click({ timeout: 15_000 })
  await row.getByRole('button', { name: `Run now: ${ruleName}` }).click({ timeout: 15_000 })
  await expect(page.getByText(/customers matched/)).toBeVisible({ timeout: 15_000 })

  const manager = await apiToken(page, 'manager@salisauto.sa')
  const rules = await apiGet<{ rows: Array<{ name: string; status: string; lastRunAt: string | null; channel: string }> }>(page, manager, '/crm/automation/rules')
  const rule = rules.rows.find((r) => r.name === ruleName)
  expect(rule).toMatchObject({ status: 'active', channel: 'in_app' })
  expect(rule?.lastRunAt).toBeTruthy()
})

test('Live Chat replies to a customer’s portal message', async ({ page }) => {
  const question = `Is my car ready? ${Date.now()}`
  const customerToken = await apiToken(page, CUSTOMER)
  await send(page, 'POST', customerToken, '/portal/customer/messages', { body: question })

  await signInLive(page, 'advisor@salisauto.sa')
  await page.goto('/chat')
  await page.getByRole('button', { name: /Ahmed Al-Rashid/ }).first().click({ timeout: 15_000 })
  await expect(page.getByText(question).last()).toBeVisible({ timeout: 15_000 })
  await page.getByLabel('Your reply').fill('Yes — collect it from the front desk.')
  await page.getByRole('button', { name: /Send reply/ }).click()
  await expect(page.getByText('Yes — collect it from the front desk.').last()).toBeVisible({ timeout: 15_000 })

  const messages = await apiGet<{ messages: Array<{ authorKind: string; body: string }> }>(page, customerToken, '/portal/customer/messages')
  expect(messages.messages.find((m) => m.body === 'Yes — collect it from the front desk.')?.authorKind).toBe('staff')
  const notifications = await apiGet<{ items: Array<{ kind: string; body: string }> }>(page, customerToken, '/portal/customer/notifications')
  expect(notifications.items.some((i) => i.kind === 'service_desk_reply' && i.body === 'Yes — collect it from the front desk.')).toBe(true)
})

test('the Agent Console logs a call with a follow-up task', async ({ page }) => {
  const subject = `Asked about brake pads ${Date.now()}`
  await signInLive(page, 'calls@salisauto.sa')
  await page.goto('/call-center')
  await page.getByLabel('Caller name').fill('Walk-in caller', { timeout: 15_000 })
  await page.getByLabel('Phone', { exact: true }).fill('+966 50 999 0000')
  await page.getByLabel('Outcome', { exact: true }).selectOption('follow_up')
  await page.getByLabel('Subject', { exact: true }).fill(subject)
  await page.getByLabel('Duration in minutes (if timed)').fill('3')
  await page.getByLabel('Call back on (opens a task)').fill('2031-01-05')
  await page.getByRole('button', { name: /Log call/ }).click()
  await expect(page.getByRole('row').filter({ hasText: subject })).toBeVisible({ timeout: 15_000 })

  const agent = await apiToken(page, 'calls@salisauto.sa')
  const calls = await apiGet<{ rows: Array<{ subject: string; outcome: string; durationSeconds: number; followUpDue: string; followUpTaskId: string; agentName: string }> }>(
    page,
    agent,
    `/callcenter/calls?search=${encodeURIComponent(subject)}`,
  )
  expect(calls.rows[0]).toMatchObject({ subject, outcome: 'follow_up', durationSeconds: 180, followUpDue: '2031-01-05' })
  expect(calls.rows[0]?.followUpTaskId).toBeTruthy()
})

test('Refund Management: requested by the accountant, approved by the owner, paid and posted', async ({ page, browser }) => {
  const customerId = await ahmedId(page)
  const accountant = await apiToken(page, 'finance@salisauto.sa')
  const invoice = await send<{ _id: string; id: string; totalHalalas: number }>(page, 'POST', accountant, '/invoices', {
    customerId,
    customerName: 'Ahmed Al-Rashid',
    dueDate: '2031-12-31',
    lines: [{ description: 'Brake service', kind: 'labour', qty: 1, unitPriceHalalas: 100_000 }],
  })
  await send(page, 'POST', accountant, `/invoices/${invoice._id}/issue`, {})
  await send(page, 'POST', accountant, `/invoices/${invoice._id}/payments`, { amountHalalas: invoice.totalHalalas, method: 'Mada' })

  await signInLive(page, 'finance@salisauto.sa')
  await page.goto('/refund-management')
  await page.getByRole('button', { name: /Request Refund/ }).click({ timeout: 15_000 })
  const dialog = page.getByRole('dialog')
  await dialog.locator('#refund-search').fill(invoice.id)
  const option = dialog.locator('#refund-payment option', { hasText: invoice.id })
  await expect(option).toHaveCount(1, { timeout: 15_000 })
  await dialog.locator('#refund-payment').selectOption((await option.getAttribute('value'))!)
  await dialog.locator('#refund-amount').fill('250')
  await dialog.locator('#refund-reason').fill('Part not fitted')
  await dialog.getByRole('button', { name: 'Request refund' }).click()
  await expect(dialog).toBeHidden()

  const listed = await apiGet<{ rows: Array<{ id: string; code: string; invoiceCode: string; amountHalalas: number; status: string }> }>(page, accountant, '/refunds')
  const refund = listed.rows.find((r) => r.invoiceCode === invoice.id)
  expect(refund).toMatchObject({ amountHalalas: 25_000, status: 'requested' })
  /* The requester is not offered an approval of their own refund. */
  await expect(page.getByRole('button', { name: `Approve: ${refund!.code}` })).toBeDisabled()

  const owner$ = await asPerson(browser, 'owner@salisauto.sa')
  const ownerPage = owner$.page
  await ownerPage.goto('/refund-management')
  await ownerPage.getByRole('button', { name: `Approve: ${refund!.code}` }).click({ timeout: 15_000 })
  await expect(ownerPage.getByRole('button', { name: `Mark paid: ${refund!.code}` })).toBeVisible({ timeout: 15_000 })
  await ownerPage.getByRole('button', { name: `Mark paid: ${refund!.code}` }).click()
  await expect(ownerPage.getByRole('row').filter({ hasText: refund!.code }).getByText('Paid', { exact: true })).toBeVisible({ timeout: 15_000 })
  await expect(ownerPage.getByRole('button', { name: `Mark paid: ${refund!.code}` })).toHaveCount(0)
  await owner$.close()

  const paid = (await apiGet<{ rows: Array<{ id: string; status: string; approvedBy: string; journalCode: string | null }> }>(page, accountant, '/refunds')).rows.find(
    (r) => r.id === refund!.id,
  )
  expect(paid?.status).toBe('paid')
  expect(paid?.journalCode).toMatch(/^JE-/)
})

test('a package published in Canned Jobs appears in the customer app marketplace', async ({ page, browser }) => {
  const name = `Tyre rotation ${Date.now()}`
  const advisor = await apiToken(page, 'advisor@salisauto.sa')
  await send(page, 'POST', advisor, '/canned-jobs', {
    name,
    category: 'maintenance',
    lines: [{ description: 'Rotate tyres', kind: 'labour', qty: 1, unitPriceHalalas: 8_000 }],
  })

  await signInLive(page, 'advisor@salisauto.sa')
  await page.goto('/canned-jobs')
  const card = page.locator('div', { hasText: name }).filter({ has: page.getByRole('button', { name: /Offer in customer app/ }) }).last()
  await card.getByRole('button', { name: /Offer in customer app/ }).click({ timeout: 15_000 })
  await expect(card.getByText('In customer app')).toBeVisible({ timeout: 15_000 })

  const customer = await asPerson(browser, CUSTOMER)
  await customer.page.goto('/customer-app/marketplace')
  await expect(customer.page.getByText(name)).toBeVisible({ timeout: 15_000 })
  await customer.close()
  const market = await apiGet<{ offerings: Array<{ name: string; priceHalalas: number }> }>(page, await apiToken(page, CUSTOMER), '/portal/customer/marketplace')
  expect(market.offerings.find((o) => o.name === name)?.priceHalalas).toBe(8_000)
})

test('a technician is refused the CRM and refund endpoints', async ({ page }) => {
  const tech = await apiToken(page, 'tech@salisauto.sa')
  for (const path of ['/crm/loyalty/summary', '/crm/referrals', '/crm/automation/rules', '/callcenter/calls', '/refunds']) {
    const res = await page.request.get(`${LIVE_API}${path}`, { headers: { authorization: `Bearer ${tech}` } })
    expect(res.status(), path).toBe(403)
  }
})
