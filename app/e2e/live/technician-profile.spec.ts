/** BOARD-050 — a manager opens a technician's profile and reads the day as it
 *  was punched.
 *
 *  The technician's own punches go through the API (RT6 proves them on their
 *  screens); this spec proves the manager's screen says what the server
 *  recorded, before and after the shift ends, and that HR, who may not open
 *  job cards, is shown the work without the card.
 */
import type { APIRequestContext } from '@playwright/test'
import { axe } from './axe'
import { expect, freshEnglishPage, test } from './fixtures'
import { E2E_LOGIN, E2E_SEED, e2eToken, signInTo } from './e2e-org'

async function punch(request: APIRequestContext, token: string, path: string, data: object = {}) {
  const res = await request.post(`/api/v1/${path}`, { headers: { authorization: `Bearer ${token}` }, data })
  expect(res.ok(), `${path}: ${await res.text()}`).toBe(true)
  return res.json()
}

/** End whatever an earlier spec left running. */
async function settle(request: APIRequestContext, token: string) {
  for (const [read, end] of [
    ['job-timer/current', 'job-timer/stop'],
    ['time-clock/current', 'time-clock/clock-out'],
  ] as const) {
    const res = await request.get(`/api/v1/${read}`, { headers: { authorization: `Bearer ${token}` } })
    if (((await res.json()) as { entry: unknown }).entry) await punch(request, token, end)
  }
}

test('an owner records skills with levels and sets the efficiency target', async ({ page }) => {
  test.setTimeout(120_000)
  await signInTo(page, E2E_LOGIN.owner, /\/dashboard/)
  await page.goto('/technician-management')
  await page.getByRole('row', { name: /E2E Technician/ }).getByRole('link', { name: 'View profile' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'E2E Technician' })).toBeVisible()
  const profile = page.url()

  await page.getByRole('button', { name: 'Edit skills' }).click()
  const dialog = page.getByRole('dialog')
  /* A repeat of this spec finds the list the last one saved. */
  const removes = dialog.getByRole('button', { name: /^Remove:/ })
  while ((await removes.count()) > 0) await removes.first().click()
  const skill = `Brakes ${Date.now() % 10_000}`
  await dialog.getByRole('button', { name: 'Add skill' }).click()
  await dialog.getByLabel('Name', { exact: true }).fill(skill)
  await dialog.getByLabel('Level', { exact: true }).selectOption('2')
  expect(await axe(page)).toEqual([])
  await dialog.getByRole('button', { name: 'Save skills' }).click()
  await expect(dialog).toBeHidden()
  const skills = page.getByRole('list', { name: 'Skills' })
  await expect(skills).toContainText(skill)
  await page.reload()
  await expect(skills.getByRole('listitem').filter({ hasText: skill })).toContainText('L2')

  const setTarget = async (value: string) => {
    await page.goto('/settings')
    const target = page.getByLabel('Billed hours as a share of clocked hours (%)')
    await expect(target).toBeEditable()
    if ((await target.inputValue()) === value) return
    await target.fill(value)
    const saved = page.waitForResponse((res) => res.url().includes('/org-settings/org') && res.request().method() === 'PATCH')
    await page.getByRole('button', { name: 'Save Changes' }).first().click()
    expect((await saved).ok()).toBe(true)
  }
  await setTarget('85')
  await page.goto(profile)
  await expect(page.getByRole('group', { name: 'Efficiency' })).toContainText('Target 85%')
  await setTarget('')
  await page.goto(profile)
  await expect(page.getByRole('group', { name: 'Efficiency' })).not.toContainText('Target')
})

test('a manager reads what a technician is doing now and what they did today', async ({ page, request, browser, baseURL }) => {
  test.setTimeout(120_000)
  const technician = await e2eToken(request, 'technician')
  await settle(request, technician)

  await signInTo(page, E2E_LOGIN.owner, /\/dashboard/)
  const owner = await e2eToken(request, 'owner')
  const jobs = await request.get('/api/v1/jobs?pageSize=100', { headers: { authorization: `Bearer ${owner}` } })
  const card = ((await jobs.json()) as { rows: { _id: string; id: string }[] }).rows.find((job) => job.id === E2E_SEED.jobCardCode)!

  await punch(request, technician, 'time-clock/clock-in')
  await punch(request, technician, 'job-timer/start', { jobCardId: card._id })

  await page.goto('/technician-management')
  await page.getByRole('row', { name: /E2E Technician/ }).getByRole('link', { name: 'View profile' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'E2E Technician' })).toBeVisible()
  await expect(page.getByText('Working now', { exact: true })).toBeVisible()
  const log = page.getByRole('list', { name: "Today's time log" })
  await expect(log.getByRole('listitem').filter({ hasText: E2E_SEED.jobCardCode }).last()).toContainText('In progress now')
  await expect(page.getByText(/^Shift still open:/)).toBeVisible()

  await punch(request, technician, 'job-timer/pause', { reasonCode: 'prayer' })
  await page.reload()
  await expect(page.getByText('Job paused', { exact: true })).toBeVisible()
  await expect(log.getByRole('listitem').last()).toContainText('Paused · Prayer')
  await expect(log.getByRole('listitem').last()).toContainText('not counted')
  /* The job's own line follows the timer, rather than reading as in progress. */
  await expect(log.getByRole('listitem').filter({ hasText: E2E_SEED.jobCardCode }).last()).toContainText('Job paused')

  await punch(request, technician, 'job-timer/stop')
  await punch(request, technician, 'time-clock/clock-out')
  await page.reload()
  await expect(page.getByText('Not clocked in', { exact: true })).toBeVisible()
  await expect(log.getByRole('listitem').last()).toContainText('Clock Out')
  await expect(page.getByText(/^Shift still open:/)).toHaveCount(0)

  /* HR reads the hours, not the job cards. */
  const profile = page.url()
  const hr = await freshEnglishPage(browser, baseURL!)
  try {
    await signInTo(hr.page, E2E_LOGIN.hr, /\//)
    await hr.page.goto(profile)
    const hrLog = hr.page.getByRole('list', { name: "Today's time log" })
    await expect(hrLog.getByText('Job work', { exact: true }).last()).toBeVisible()
    await expect(hr.page.locator('main')).not.toContainText(E2E_SEED.jobCardCode)
  } finally {
    await hr.context.close()
  }
})
