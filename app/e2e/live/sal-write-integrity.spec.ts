/** Live lane: the writes the fixture lane refuses, proven durable (Batch 1).
 *
 *  Run only with the existing live lane (`SALIS_E2E_LIVE=1`) against an isolated
 *  test API/Postgres. UI writes are followed by reload, fresh-session and/or
 *  authorized API readbacks as appropriate; a toast alone is never the proof.
 *  No customer contact, messaging, payment or government provider is called. */
import type { APIRequestContext, Page } from '@playwright/test'
import { apiCreateCustomer, apiToken, expect, freshEnglishPage, newCardPlate, test, uniq, uniquePhone } from './fixtures'

type ApiRow = Record<string, unknown> & { _id: string; _version: number }

async function apiRow<T extends ApiRow>(request: APIRequestContext, token: string, path: string): Promise<T> {
  const response = await request.get(`/api/v1/${path}`, { headers: { authorization: `Bearer ${token}` } })
  expect(response.status(), `read ${path}: ${await response.text()}`).toBe(200)
  return (await response.json()) as T
}

async function apiList<T extends ApiRow>(request: APIRequestContext, token: string, path: string, q: string): Promise<T[]> {
  const response = await request.get(`/api/v1/${path}?q=${encodeURIComponent(q)}`, {
    headers: { authorization: `Bearer ${token}` },
  })
  expect(response.status(), `list ${path}: ${await response.text()}`).toBe(200)
  const body = (await response.json()) as { rows: T[] }
  return body.rows
}

async function apiCreateLead(request: APIRequestContext, token: string, name: string): Promise<ApiRow> {
  const response = await request.post('/api/v1/crm/leads', {
    headers: { authorization: `Bearer ${token}` },
    data: { name, company: 'Live Motors' },
  })
  expect(response.status(), `setup lead: ${await response.text()}`).toBe(201)
  return (await response.json()) as ApiRow
}

/** A row, found through the registry's server-side search. The registries are
 *  paged oldest-first on the server (DEF-002) and other live specs grow the
 *  tables past one page, so the first page is never the proof. */
async function expectFound(page: Page, name: string) {
  await page.getByRole('main').getByRole('searchbox', { name: 'Search' }).fill(name)
  await expect(page.getByRole('table')).toContainText(name)
}

/** Templates is a master–detail board since #260: the stored templates are a
 *  list beside the editor, read in one MAX_PAGE_SIZE page and searched in
 *  that list, not a paged table. The row is found the same way — by name,
 *  through the screen's own search. */
async function expectTemplateFound(page: Page, name: string) {
  const main = page.getByRole('main')
  await main.getByRole('searchbox', { name: 'Search templates' }).fill(name)
  await expect(main.getByRole('listitem').filter({ hasText: name })).toBeVisible()
}

test.describe('Live API — write integrity (Batch 1)', () => {
  test('SAL-01-live-template-create-reload', async ({ page, signIn, browser, baseURL }, testInfo) => {
    const stamp = uniq(testInfo)
    const name = `Live Template ${stamp}`

    await signIn(page)
    await page.goto('/templates')
    await page.getByRole('button', { name: 'New template' }).click()

    const dialog = page.getByRole('dialog')
    await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill(name)
    await dialog.getByRole('textbox', { name: 'Template text' }).fill('Plain body, no placeholders')
    await dialog.getByRole('button', { name: 'Create template', exact: true }).click()
    await expect(dialog).toBeHidden()

    await page.reload()
    await expectTemplateFound(page, name)

    const fresh = await freshEnglishPage(browser, baseURL!)
    try {
      await signIn(fresh.page)
      await fresh.page.goto('/templates')
      await expectTemplateFound(fresh.page, name)
    } finally {
      await fresh.context.close()
    }
  })

  test('SAL-02-live-lead-create-reload', async ({ page, signIn, browser, baseURL }, testInfo) => {
    const stamp = uniq(testInfo)
    const name = `Live Lead ${stamp}`

    await signIn(page)
    await page.goto('/lead-pipeline')
    await page.getByRole('button', { name: 'New Lead' }).click()

    const dialog = page.getByRole('dialog')
    await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill(name)
    await dialog.getByRole('textbox', { name: 'Company' }).fill('Live Motors')
    await dialog.getByRole('button', { name: 'Add Lead', exact: true }).click()
    await expect(dialog).toBeHidden()

    // The pipeline has no search box; the card itself is the read-back.
    await expect(page.getByText(name).first()).toBeVisible()

    await page.reload()
    await expect(page.getByText(name).first()).toBeVisible()

    const fresh = await freshEnglishPage(browser, baseURL!)
    try {
      await signIn(fresh.page)
      await fresh.page.goto('/lead-pipeline')
      await expect(fresh.page.getByText(name).first()).toBeVisible()
    } finally {
      await fresh.context.close()
    }
  })

  test('SAL-06-live-vehicle-create-reload-fresh-session', async ({ page, signIn, browser, baseURL }, testInfo) => {
    const stamp = uniq(testInfo)
    const plate = `RUH ${stamp.slice(-10)}`

    const ownerName = `Vehicle Owner ${stamp}`
    await apiCreateCustomer(page.request, await apiToken(page.request), { name: ownerName, phone: uniquePhone(stamp) })

    await signIn(page)
    await page.goto('/vehicles')
    // The ported registry (#260) names the page action "Add New Vehicle"; the
    // dialog's submit below is still "Add Vehicle".
    await page.getByRole('button', { name: 'Add New Vehicle' }).click()

    const dialog = page.getByRole('dialog')
    await dialog.locator('input[name="plate"]').fill(plate)
    // More digits than a Saudi plate has, so the plate stays unique per run.
    await dialog.getByRole('checkbox', { name: /Other plate/ }).check()
    await dialog.locator('input[name="makeModel"]').fill('Toyota Camry 2026')
    await dialog.locator('select[name=ownerRef]').selectOption({ label: ownerName })
    await dialog.getByRole('button', { name: /Add Vehicle/ }).click()
    await expect(dialog).toBeHidden()

    await page.reload()
    await expect(page.getByRole('table')).toBeVisible()
    await expectFound(page, plate)

    const fresh = await freshEnglishPage(browser, baseURL!)
    try {
      await signIn(fresh.page)
      await fresh.page.goto('/vehicles')
      await expectFound(fresh.page, plate)
    } finally {
      await fresh.context.close()
    }
  })

  test('SAL-04-live-feedback-success-requires-reload-persistence', async ({ page, signIn, request, browser, baseURL }, testInfo) => {
    const stamp = uniq(testInfo)
    const comment = `Live feedback ${stamp}`

    await signIn(page)
    /* Opened with no job card, the page offers the finished ones and no form
     * (API-043). The card rated here is this test's own. */
    await page.goto('/customer-feedback')
    await expect(page.getByRole('heading', { name: 'Choose the job card to rate' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Submit Feedback' })).toHaveCount(0)
    const token = await apiToken(request)
    const created = await request.post('/api/v1/jobs', {
      headers: { authorization: `Bearer ${token}` },
      data: { ...newCardPlate(), customerName: `Feedback ${stamp}`, vehicleLabel: 'Toyota Camry 2022', service: 'maintenance' },
    })
    expect(created.status(), `setup job: ${await created.text()}`).toBe(201)
    const job = (await created.json()) as ApiRow & { id: string }
    await page.goto(`/customer-feedback?job=${encodeURIComponent(job.id)}`)

    const rating = page
      .getByRole('radiogroup', { name: 'Overall rating' })
      .getByRole('radio', { name: '5 stars' })
    await rating.click()
    await page.getByRole('radiogroup', { name: 'Work Quality' }).getByRole('radio', { name: 'Work Quality: 4 stars' }).click()
    await page.getByRole('textbox', { name: 'Additional Comments' }).fill(comment)
    await page.getByRole('button', { name: 'Submit Feedback' }).click()
    await expect(page.getByText('Thank you for your feedback')).toBeVisible()

    await page.reload()
    await expect(rating).toHaveAttribute('aria-checked', 'false')

    const stored = await apiList<ApiRow & { rating: number; comment: string }>(request, token, 'customer-feedback', comment)
    expect(stored).toHaveLength(1)
    expect(stored[0]).toMatchObject({ rating: 5, jobCardId: job._id })
    expect(stored[0]!.comment).toContain(comment)
    expect(stored[0]!.comment).toContain('(Work Quality 4/5)')

    const fresh = await freshEnglishPage(browser, baseURL!)
    try {
      await signIn(fresh.page)
      const freshToken = await apiToken(fresh.page.request)
      const freshRows = await apiList<ApiRow & { comment: string }>(fresh.page.request, freshToken, 'customer-feedback', comment)
      expect(freshRows.map((row) => row._id)).toEqual([stored[0]!._id])
    } finally {
      await fresh.context.close()
    }
  })

  test('SAL-06-live-customer-create-persists (must-pass adjacent)', async ({ page, signIn, browser, baseURL }, testInfo) => {
    const stamp = uniq(testInfo)
    const name = `Live Customer ${stamp}`

    await signIn(page)
    await page.goto('/customers')
    await page.getByRole('button', { name: /Add Customer/ }).click()

    const dialog = page.getByRole('dialog')
    await dialog.locator('input[name=name]').fill(name)
    await dialog.locator('input[name=phone]').fill(uniquePhone(stamp))
    await dialog.getByRole('button', { name: /Add Customer/ }).click()
    await expect(dialog).toBeHidden()
    await expectFound(page, name)

    await page.reload()
    await expectFound(page, name)

    const fresh = await freshEnglishPage(browser, baseURL!)
    try {
      await signIn(fresh.page)
      await fresh.page.goto('/customers')
      await expectFound(fresh.page, name)
    } finally {
      await fresh.context.close()
    }
  })

  test('SAL-03-live-conversion-creates-one-opportunity-and-persists', async ({ page, signIn, request, browser, baseURL }, testInfo) => {
    const stamp = uniq(testInfo)
    const name = `Live Conversion ${stamp}`
    const token = await apiToken(request)
    const lead = await apiCreateLead(request, token, name)

    await signIn(page)
    await page.goto(`/lead-detail?id=${lead._id}`)
    await page.getByRole('button', { name: 'Convert to Opportunity' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'Convert', exact: true }).click()
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL(/\/opportunities/)

    const storedLead = await apiRow<ApiRow & { stage: string }>(request, token, `crm/leads/${lead._id}`)
    expect(storedLead.stage).toBe('converted')
    const opportunities = await apiList<ApiRow & { name: string }>(request, token, 'crm/opportunities', name)
    expect(opportunities).toHaveLength(1)

    await page.goto(`/lead-detail?id=${lead._id}`)
    await expect(page.getByText('Lead converted', { exact: true })).toBeVisible()
    const fresh = await freshEnglishPage(browser, baseURL!)
    try {
      await signIn(fresh.page)
      await fresh.page.goto(`/lead-detail?id=${lead._id}`)
      await expect(fresh.page.getByText('Lead converted', { exact: true })).toBeVisible()
    } finally {
      await fresh.context.close()
    }
  })

  test('SAL-03-conversion-repeat-does-not-duplicate', async ({ request }, testInfo) => {
    const stamp = uniq(testInfo)
    const name = `Live Conversion Replay ${stamp}`
    const token = await apiToken(request)
    const lead = await apiCreateLead(request, token, name)
    const convert = () => request.post(`/api/v1/crm/leads/${lead._id}/convert`, {
      headers: { authorization: `Bearer ${token}` },
      data: {},
    })

    const first = await convert()
    expect(first.status(), await first.text()).toBe(201)
    const opportunity = (await first.json()) as ApiRow
    const replay = await convert()
    expect(replay.status(), await replay.text()).toBe(200)
    expect(((await replay.json()) as ApiRow)._id).toBe(opportunity._id)

    const storedLead = await apiRow<ApiRow & { stage: string }>(request, token, `crm/leads/${lead._id}`)
    expect(storedLead.stage).toBe('converted')
    const opportunities = await apiList<ApiRow>(request, token, 'crm/opportunities', name)
    expect(opportunities.map((row) => row._id)).toEqual([opportunity._id])
  })

  test('SAL-05-live-customer-edit-persists-by-server-id-and-refuses-stale-version', async ({ page, signIn, request }, testInfo) => {
    const stamp = uniq(testInfo)
    const name = `Live Edit Customer ${stamp}`
    const changedName = `${name} Updated`
    const token = await apiToken(request)
    const createdResponse = await request.post('/api/v1/customers', {
      headers: { authorization: `Bearer ${token}` },
      data: { name, phone: uniquePhone(stamp) },
    })
    expect(createdResponse.status(), await createdResponse.text()).toBe(201)
    const created = (await createdResponse.json()) as ApiRow

    await signIn(page)
    await page.goto('/customers')
    await expectFound(page, name)
    await page.getByRole('button', { name: `Edit ${name}`, exact: true }).click()
    let dialog = page.getByRole('dialog')
    await dialog.locator('input[name=name]').fill(changedName)
    await dialog.getByRole('button', { name: 'Save Changes', exact: true }).click()
    await expect(dialog).toBeHidden()
    expect((await apiRow<ApiRow & { name: string }>(request, token, `customers/${created._id}`)).name).toBe(changedName)

    await page.reload()
    await expectFound(page, changedName)
    await page.getByRole('button', { name: `Edit ${changedName}`, exact: true }).click()
    dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'Save Changes', exact: true }).click()
    await expect(dialog).toBeHidden()

    const stale = await request.patch(`/api/v1/customers/${created._id}`, {
      headers: { authorization: `Bearer ${token}`, 'if-match-version': String(created._version) },
      data: { name: `${name} Stale Overwrite` },
    })
    expect(stale.status()).toBe(409)
    expect((await stale.json()) as { error: { code: string } }).toMatchObject({ error: { code: 'version_conflict' } })
    expect((await apiRow<ApiRow & { name: string }>(request, token, `customers/${created._id}`)).name).toBe(changedName)
  })

  test('SAL-05-live-vehicle-edit-persists-by-server-id-and-refuses-stale-version', async ({ page, signIn, request }, testInfo) => {
    const stamp = uniq(testInfo)
    const plate = `RUH ${stamp.slice(-10)}`
    const changedMake = 'Toyota Land Cruiser 2026'
    const token = await apiToken(request)
    const owner = await apiCreateCustomer(request, token, { name: `Vehicle Owner ${stamp}`, phone: uniquePhone(stamp) })
    const createdResponse = await request.post('/api/v1/vehicles', {
      headers: { authorization: `Bearer ${token}` },
      data: { plate, plateOther: true, makeModel: 'Toyota Camry 2026', mileageKm: 100, customerId: owner._id },
    })
    expect(createdResponse.status(), await createdResponse.text()).toBe(201)
    const created = (await createdResponse.json()) as ApiRow

    await signIn(page)
    await page.goto('/vehicles')
    await expectFound(page, plate)
    await page.getByRole('button', { name: `Edit ${plate}`, exact: true }).click()
    let dialog = page.getByRole('dialog')
    await dialog.locator('input[name=makeModel]').fill(changedMake)
    await dialog.getByRole('button', { name: 'Save Changes', exact: true }).click()
    await expect(dialog).toBeHidden()
    expect((await apiRow<ApiRow & { make: string }>(request, token, `vehicles/${created._id}`)).make).toBe(changedMake)

    await page.reload()
    await expectFound(page, plate)
    await page.getByRole('button', { name: `Edit ${plate}`, exact: true }).click()
    dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'Save Changes', exact: true }).click()
    await expect(dialog).toBeHidden()

    const stale = await request.patch(`/api/v1/vehicles/${created._id}`, {
      headers: { authorization: `Bearer ${token}`, 'if-match-version': String(created._version) },
      data: { mileageKm: 999 },
    })
    expect(stale.status()).toBe(409)
    expect((await stale.json()) as { error: { code: string } }).toMatchObject({ error: { code: 'version_conflict' } })
    const stored = await apiRow<ApiRow & { make: string; mileageKm: number }>(request, token, `vehicles/${created._id}`)
    expect(stored).toMatchObject({ make: changedMake, mileageKm: 100 })
  })
})
