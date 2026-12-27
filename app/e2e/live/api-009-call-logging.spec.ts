/** Live lane: an agent logs a call by hand and it is really kept (API-009).
 *
 *  No telephony is integrated (`docs/gov-access/telephony.md`), so a call is
 *  what the agent types. This proves the whole of that on a real server:
 *
 *   - the caller is found by the number as people say it (`05…`), although it
 *     is stored in E.164, and is not mixed up with a customer of the same name;
 *   - the logged call survives a reload and a fresh session, and the follow-up
 *     it owes is on the queue until it is resolved;
 *   - a role that may only read is told so and refused by the server, and
 *     another workshop is told the call does not exist.
 *
 *  Nobody is phoned or messaged. */
import { apiCreateCustomer, apiCreateJob, apiToken, expect, freshEnglishPage, OWNER, test, uniq } from './fixtures'
import { E2E_LOGIN, signInTo } from './e2e-org'

const AGENT = 'calls@salisauto.sa'
const HOME = /\/(call-center|dashboard)/

test('API-009-live-call-logged-by-hand-is-kept', async ({ page, request, browser, baseURL }, testInfo) => {
  test.setTimeout(120_000)
  const stamp = uniq(testInfo)
  const digits = stamp.slice(-7)
  const name = `Caller ${stamp}`
  const notes = `Asked about brakes ${stamp}`
  const owner = await apiToken(request, OWNER)
  /* Two customers with one name: only the number tells them apart. */
  const caller = await apiCreateCustomer(request, owner, { name, phone: `+966 53${digits}` })
  const namesake = await apiCreateCustomer(request, owner, { name, phone: `+966 54${digits}` })
  const callersJob = await apiCreateJob(request, owner, { customerId: caller._id, customerName: name, vehicleLabel: 'Toyota Camry 2022' })
  const namesakesJob = await apiCreateJob(request, owner, { customerId: namesake._id, customerName: name, vehicleLabel: 'Kia Rio 2020' })

  await signInTo(page, AGENT, HOME)
  await page.goto('/call-center')
  const main = page.getByRole('main')
  await main.getByLabel('Phone', { exact: true }).fill(`053${digits}`)
  /* One match: the namesake has another number. */
  await expect(main.getByRole('button', { name: `Link customer: ${name}` })).toHaveCount(1)
  await main.getByRole('button', { name: `Link customer: ${name}` }).click()

  const card = main.getByRole('region', { name: 'Incoming call' })
  await expect(card).toContainText(callersJob.id)
  await expect(card).not.toContainText(namesakesJob.id)
  const jobSelect = main.getByLabel('Job card', { exact: true })
  await expect(jobSelect.locator('option', { hasText: callersJob.id })).toHaveCount(1)
  await expect(jobSelect.locator('option', { hasText: namesakesJob.id })).toHaveCount(0)
  await jobSelect.selectOption(callersJob._id)

  await main.getByLabel('Disposition', { exact: true }).selectOption('no_answer')
  await main.getByLabel('Outcome', { exact: true }).selectOption('follow_up_required')
  /* The queue is asked for the browser's own date, so the form is given it. */
  const today = await page.evaluate(() => {
    const d = new Date()
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
  })
  await main.getByLabel('Follow-up due', { exact: true }).fill(today)
  await main.getByLabel('Notes', { exact: true }).fill(notes)
  await main.getByRole('button', { name: 'Log call', exact: true }).click()
  await expect(page.getByText('Call logged', { exact: true })).toBeVisible()

  /* A toast is never the proof: the call is read back after a reload. */
  await page.reload()
  const owed = main.getByRole('listitem').filter({ hasText: notes })
  await expect(owed).toBeVisible()

  const agentToken = await apiToken(request, AGENT)
  const as = (token: string) => ({ headers: { authorization: `Bearer ${token}` } })
  const listed = await request.get(`/api/v1/call-logs?q=${encodeURIComponent(notes)}`, as(agentToken))
  expect(listed.status()).toBe(200)
  const { rows } = (await listed.json()) as { rows: Record<string, unknown>[] }
  expect(rows).toHaveLength(1)
  const call = rows[0]!
  expect(call).toMatchObject({
    direction: 'inbound',
    disposition: 'no_answer',
    status: 'follow_up_required',
    followUpDue: today,
    customerId: caller._id,
    jobCardId: callersJob._id,
    jobCode: callersJob.id,
    /* No end time was given, so no duration is made up. */
    endedAt: null,
    durationSeconds: null,
  })

  /* Another workshop is told there is no such call, not that it may not look. */
  const stranger = await apiToken(request, E2E_LOGIN.owner)
  expect((await request.get(`/api/v1/call-logs/${String(call._id)}`, as(stranger))).status()).toBe(404)

  /* The owner may read the log but not add to it, and the screen says so. */
  const refused = await request.post('/api/v1/call-logs', {
    ...as(owner),
    data: { direction: 'inbound', phone: `053${digits}`, startedAt: new Date().toISOString() },
  })
  expect(refused.status()).toBe(403)
  const reader = await freshEnglishPage(browser, baseURL!)
  try {
    await signInTo(reader.page, OWNER, HOME)
    await reader.page.goto('/call-center')
    await expect(reader.page.getByText('Your role can view call logs but cannot record calls.')).toBeVisible()
    await expect(reader.page.getByRole('button', { name: 'Log call', exact: true })).toBeDisabled()
    /* The log finds it by number too, in a session that never saw it logged. */
    await reader.page.goto('/call-center/logs')
    await reader.page.getByRole('main').getByRole('searchbox').fill(`+966 53${digits}`)
    await expect(reader.page.getByRole('table')).toContainText(String(call.code))
    await expect(reader.page.getByRole('table')).toContainText(name)
  } finally {
    await reader.context.close()
  }

  /* Resolving the follow-up takes it off the queue for good. */
  await owed.getByRole('button', { name: /^Mark resolved/ }).click()
  await expect(page.getByText('Follow-up resolved', { exact: true })).toBeVisible()
  await page.reload()
  await expect(main.getByRole('button', { name: 'Log call', exact: true })).toBeEnabled()
  await expect(main.getByText('Loading follow-ups…')).toHaveCount(0)
  await expect(owed).toHaveCount(0)
  const after = await request.get(`/api/v1/call-logs/${String(call._id)}`, as(agentToken))
  expect(((await after.json()) as { status: string }).status).toBe('resolved')
})
