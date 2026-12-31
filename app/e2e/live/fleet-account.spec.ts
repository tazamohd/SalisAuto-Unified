/** The fleet account on a real server (BOARD-057): the owner puts a customer on
 *  the fleet, makes them its manager, sets the approval limit and the agreed
 *  terms, sends the statement, and takes the customer off again. The customer
 *  reads the statement in their own app and opens the fleet portal from it.
 *
 *  The manager is the seeded customer, made the manager for this test and not
 *  after it, as in `fleet-portal.spec.ts`. */
import { axe } from './axe'
import { signInTo } from './e2e-org'
import { apiToken, expect, freshEnglishPage, test, uniq } from './fixtures'

const MANAGER = { email: 'ahmed@example.sa', name: 'Ahmed Al-Rashid' }

test('staff run a fleet’s account and its manager gets the statement', async ({ page, request, browser, signIn }, info) => {
  test.setTimeout(150_000)
  const stamp = uniq(info)
  const owner = await apiToken(request)
  async function call<T>(method: 'POST' | 'GET' | 'DELETE', path: string, data?: unknown): Promise<T> {
    const res = await request.fetch(`/api/v1/${path}`, { method, headers: { authorization: `Bearer ${owner}` }, data })
    expect(res.ok(), `${method} ${path}: ${res.status()} ${await res.text()}`).toBe(true)
    return (await res.json()) as T
  }
  const customers = await call<{ rows: { _id: string; name: string; fleetId?: string | null }[] }>('GET', 'customers?pageSize=100')
  const ahmed = customers.rows.find((row) => row.name === MANAGER.name)!
  const fleet = await call<{ _id: string; name: string }>('POST', 'fleets', { name: `Fleet ${stamp}` })
  if (ahmed.fleetId) await call('DELETE', `fleets/${ahmed.fleetId}/customers/${ahmed._id}`)
  const invoice = await call<{ _id: string }>('POST', 'invoices', {
    customerId: ahmed._id,
    customerName: ahmed.name,
    dueDate: '2099-01-01',
    lines: [{ kind: 'labour', description: `Service ${stamp}`, qty: 1, unitPriceHalalas: 40_000 }],
  })
  await call('POST', `invoices/${invoice._id}/issue`, {})

  const customer = await freshEnglishPage(browser, info.project.use.baseURL!)
  try {
    await signIn(page, 'owner@salisauto.sa')
    await page.goto(`/fleet-contract?id=${fleet._id}`)
    const main = page.getByRole('main')
    await expect(main.getByRole('heading', { level: 1, name: fleet.name })).toBeVisible()
    await expect(main.getByText('No customer is on this fleet yet.')).toBeVisible()

    /* ---- The customer joins, and becomes the manager. */
    await main.getByRole('textbox', { name: 'Search customers' }).fill(MANAGER.name)
    const pick = main.getByRole('combobox', { name: 'Choose a customer' })
    await expect(pick.locator(`option[value="${ahmed._id}"]`)).toHaveCount(1)
    await pick.selectOption(ahmed._id)
    await main.getByRole('button', { name: 'Add to the fleet' }).click()
    const members = main.getByRole('list', { name: 'Customers on this fleet' })
    await expect(members.getByRole('listitem')).toHaveCount(1)
    await expect(main.getByRole('button', { name: 'Send statement' })).toBeDisabled()
    await members.getByRole('button', { name: `Make ${MANAGER.name} a fleet manager` }).click()
    await expect(members.getByText('Fleet manager', { exact: true })).toBeVisible()

    /* ---- The limit, the budget and the agreed terms survive a reload. */
    const limits = main.getByRole('radiogroup', { name: 'Auto-approve up to' })
    await limits.getByRole('radio', { name: '2,500.00 SAR' }).check()
    await main.getByRole('textbox', { name: /Monthly budget/ }).fill('30,000')
    await main.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByText('Limit and budget saved')).toBeVisible()
    await main.getByRole('button', { name: 'Edit agreed terms' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel(/Labour rate per hour/).fill('135')
    await dialog.getByLabel(/Credit limit/).fill('50,000')
    expect(await axe(page)).toEqual([])
    await dialog.getByRole('button', { name: 'Save' }).first().click()
    await expect(dialog).toHaveCount(0)
    await page.reload()
    await expect(limits.getByRole('radio', { name: '2,500.00 SAR' })).toBeChecked()
    await expect(main.getByText('135.00 SAR')).toBeVisible()
    await expect(main.getByText(/^Used: \d+%$/)).toBeVisible()

    /* ---- The statement, in the app and ready for WhatsApp. */
    await expect(main.getByRole('link', { name: 'Send on WhatsApp' })).toHaveAttribute('href', /^https:\/\/wa\.me\/9665\d{8}\?text=/)
    expect(await axe(page)).toEqual([])
    await main.getByRole('button', { name: 'Send statement' }).click()
    await expect(main.getByRole('button', { name: 'Statement sent' })).toBeDisabled()

    await customer.page.setViewportSize({ width: 390, height: 844 })
    await signInTo(customer.page, MANAGER.email, /customer/)
    await customer.page.goto('/customer-app/notifications')
    await customer.page.getByText(new RegExp(`Fleet ${stamp}`)).first().click()
    await expect(customer.page).toHaveURL(/\/fleet-portal$/)
    await expect(customer.page.getByTestId('fleet-statement')).toBeVisible()

    /* ---- Off the fleet: the portal closes with it. */
    await page.setViewportSize({ width: 390, height: 844 })
    await members.getByRole('button', { name: `Take ${MANAGER.name} off the fleet` }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Take off the fleet' }).click()
    await expect(main.getByText('No customer is on this fleet yet.')).toBeVisible()
    expect(await axe(page)).toEqual([])
    await customer.page.reload()
    await expect(customer.page.getByTestId('fleet-statement')).toHaveCount(0)
  } finally {
    await customer.context.close()
    /* Already off when the test ran to its end; a failed one leaves it on. */
    await request.delete(`/api/v1/fleets/${fleet._id}/customers/${ahmed._id}`, { headers: { authorization: `Bearer ${owner}` } })
  }
})
