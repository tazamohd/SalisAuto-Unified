import { expect, test } from '@playwright/test'
import { LIVE_API, apiGet, apiToken, signInLive } from './helpers'
import { apiFind, apiPatch, tableRow, unique } from './compliance-helpers'

/** The AI platform against the real API and PostgreSQL (BLK-013 wave 2, pack
 *  AI). The live server runs with the default `AI_TRANSPORT=unconfigured` and
 *  no `AI_SECRETS_KEY` — the state every deployment is in today — so what is
 *  proven is:
 *
 *   - Prompt Library: a prompt is written through the form and published with
 *     the screen's own button; the server holds it published, and refuses to
 *     move it back to draft (its transition table);
 *   - Automation Rules: a rule is written and enabled through the screen; a
 *     real write (a new customer) fires it; the run appears in the screen's
 *     execution log, in the AI Automation overview, and in the database — and
 *     the notification it created exists;
 *   - AI Assistant: a send shows the honest "not configured" state, and the
 *     server recorded no conversation;
 *   - Model Settings: settings save and read back; an API key is refused
 *     (no secret storage) and never shown; a Branch Manager is refused;
 *   - Voice Commands: a typed "move job … to inspection" moves a real job card
 *     through the server's stage machine. */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('salis-lang', 'en'))
})

async function apiPost(page: import('@playwright/test').Page, token: string, path: string, body: unknown) {
  return page.request.post(`${LIVE_API}${path}`, {
    headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
    data: body,
  })
}

test('Prompt Library: write a prompt, publish it, and the server refuses published → draft', async ({ page }) => {
  const email = 'manager@salisauto.sa'
  const title = unique('Low stock check')
  await signInLive(page, email)
  await page.goto('/prompt-library')

  await page.getByRole('button', { name: /New Prompt/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Title').fill(title)
  await dialog.getByLabel('Prompt text').fill('List the parts at or below their reorder level, by supplier.')
  await dialog.getByRole('button', { name: 'Save Draft' }).click()

  await page.getByRole('button', { name: new RegExp(`Publish: ${title}`) }).click()
  await expect(page.getByRole('button', { name: new RegExp(`New Version: ${title}`) })).toBeVisible({ timeout: 15_000 })

  const token = await apiToken(page, email)
  const saved = await apiFind<{ _id: string; status: string; versionNo: number; publishedAt: string | null }>(
    page,
    token,
    '/ai/prompts',
    'title',
    title,
  )
  expect(saved.status).toBe('published')
  expect(saved.versionNo).toBe(1)
  expect(saved.publishedAt).toBeTruthy()
  expect((await apiPatch(page, token, `/ai/prompts/${saved._id}`, { status: 'draft' })).status()).toBe(422)
})

test('Automation Rules: write and enable a rule, then a new customer fires it and the run is logged', async ({ page, browser }) => {
  const email = 'owner@salisauto.sa'
  const name = unique('Welcome new customers')
  const customer = unique('Automation Customer')
  await signInLive(page, email)
  await page.goto('/automation-rules')

  await page.getByRole('button', { name: /New Rule/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Rule name').fill(name)
  await dialog.getByLabel('Trigger').selectOption('customer.created')
  await dialog.getByLabel('Title 1').fill('Welcome {{name}}')
  await dialog.getByLabel('Message 1').fill('New customer {{name}} ({{phone}})')
  await dialog.getByRole('button', { name: 'Save Rule' }).click()

  const row = await tableRow(page, name)
  await row.getByRole('button', { name: new RegExp(`Enable: ${name}`) }).click()
  await expect(row.getByText('Enabled')).toBeVisible({ timeout: 15_000 })

  /* The triggering event: a real customer created through the API. */
  const token = await apiToken(page, email)
  const phone = `+966 5${String(Date.now()).slice(-8)}`
  const created = await apiPost(page, token, '/customers', { name: customer, phone })
  expect(created.status(), await created.text()).toBe(201)

  const rule = await apiFind<{ _id: string; status: string }>(page, token, '/ai/automation/rules', 'name', name)
  expect(rule.status).toBe('enabled')
  const runs = await apiGet<{ rows: { status: string; eventRef: string; results: { type: string; recordId: string }[] }[] }>(
    page,
    token,
    `/ai/automation/runs?filter[ruleId]=${rule._id}`,
  )
  expect(runs.rows).toHaveLength(1)
  expect(runs.rows[0]!.status).toBe('succeeded')
  expect(runs.rows[0]!.eventRef).toBe(customer)
  const note = await apiGet<{ title: string }>(page, token, `/notifications/${runs.rows[0]!.results[0]!.recordId}`)
  expect(note.title).toBe(`Welcome ${customer}`)

  /* The screen's own execution log shows it. */
  await page.reload()
  const logRow = page.locator('tr', { hasText: customer })
  await expect(logRow).toHaveCount(1, { timeout: 15_000 })
  await expect(logRow.getByText('Succeeded')).toBeVisible()

  /* And the AI Automation overview, readable by a Branch Manager (D-182). */
  const context = await browser.newContext({ baseURL: LIVE_API.replace(/\/api\/v1$/, ''), storageState: { cookies: [], origins: [] } })
  const managerPage = await context.newPage()
  await signInLive(managerPage, 'manager@salisauto.sa')
  await managerPage.goto('/ai-automation')
  await expect(managerPage.getByTestId('automation-recent-runs')).toContainText(name, { timeout: 15_000 })
  await context.close()
})

test('AI Assistant: a send shows the honest "not configured" state and records nothing', async ({ page }) => {
  const email = 'manager@salisauto.sa'
  const message = unique('Which parts need reordering')
  await signInLive(page, email)
  await page.goto('/aiassistant')

  await expect(page.getByText('No AI provider is configured')).toBeVisible({ timeout: 15_000 })
  await page.getByLabel('Message').fill(message)
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByTestId('ai-not-configured')).toContainText('Not sent: no AI provider is configured')

  const token = await apiToken(page, email)
  const list = await apiGet<{ rows: { title: string }[] }>(page, token, '/ai/conversations?pageSize=200')
  expect(list.rows.some((r) => r.title === message)).toBe(false)
  const status = await apiGet<{ provider: { configured: boolean; transport: string } }>(page, token, '/ai/status')
  expect(status.provider.configured).toBe(false)
  expect(status.provider.transport).toBe('unconfigured')
})

test('Model Settings: save settings, a key is refused without secret storage, and a Branch Manager is refused', async ({ page }) => {
  const email = 'owner@salisauto.sa'
  const model = unique('model')
  await signInLive(page, email)
  await page.goto('/model-settings')

  await page.getByLabel('Model name').fill(model)
  await page.getByLabel('Temperature (0.00–2.00)').fill('0.70')
  await page.getByRole('button', { name: /Save Changes/ }).click()
  await expect(page.getByText('Configured', { exact: true })).toBeVisible({ timeout: 15_000 })

  const token = await apiToken(page, email)
  const saved = await apiGet<{ modelName: string; temperatureHundredths: number; apiKeySet: boolean }>(page, token, '/ai/model-settings')
  expect(saved.modelName).toBe(model)
  expect(saved.temperatureHundredths).toBe(70)

  const secret = `sk-e2e-${Date.now()}`
  await page.getByLabel('API key').fill(secret)
  await page.getByRole('button', { name: /Save Changes/ }).click()
  await expect(page.getByText('Not saved: secret storage is not configured')).toBeVisible({ timeout: 15_000 })
  const after = await apiGet<{ apiKeySet: boolean }>(page, token, '/ai/model-settings')
  expect(after.apiKeySet).toBe(false)
  expect(JSON.stringify(after)).not.toContain(secret)

  const managerToken = await apiToken(page, 'manager@salisauto.sa')
  const refused = await page.request.get(`${LIVE_API}/ai/model-settings`, {
    headers: { authorization: `Bearer ${managerToken}`, accept: 'application/json' },
  })
  expect(refused.status()).toBe(403)
})

test('Voice Commands: a typed command moves a real job card through the stage machine', async ({ page }) => {
  const email = 'owner@salisauto.sa'
  const token = await apiToken(page, email)
  const created = await apiPost(page, token, '/jobs', {
    customerName: unique('Voice Customer'),
    vehicleLabel: 'Hyundai Elantra 2023',
    service: 'maintenance',
  })
  expect(created.status(), await created.text()).toBe(201)
  const job = (await created.json()) as { id: string; stage: string }
  expect(job.stage).toBe('checkin')

  await signInLive(page, email)
  await page.goto('/voice-commands')
  await page.getByLabel('Command').fill(`move job ${job.id} to inspection`)
  await page.getByRole('button', { name: 'Run' }).click()
  await expect(page.getByTestId('voice-log')).toContainText('Moved job card', { timeout: 15_000 })

  const after = await apiGet<{ stage: string }>(page, token, `/jobs/${job.id}`)
  expect(after.stage).toBe('inspection')

  /* An illegal move is the server's refusal, reported as such. */
  await page.getByLabel('Command').fill(`move job ${job.id} to closed`)
  await page.getByRole('button', { name: 'Run' }).click()
  await expect(page.getByTestId('voice-log').locator('li').first()).not.toContainText('Moved job card')
  expect((await apiGet<{ stage: string }>(page, token, `/jobs/${job.id}`)).stage).toBe('inspection')
})
