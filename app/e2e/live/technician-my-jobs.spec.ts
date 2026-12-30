/** My jobs — a technician works one job card from the timer to quality
 *  control on the one screen (`TechMyJobs.dc.html`): start the timer, pause
 *  and resume it, tick the approved work, keep a photo, and send the card.
 *  Each step is checked against the API as well as on the screen. */
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './fixtures'
import { E2E_LOGIN, E2E_SEED, e2eAdvanceJob, e2eCreateJob, e2eTechnicianRowId, e2eToken, signInTo } from './e2e-org'
import type { APIRequestContext } from '@playwright/test'

const DURATION = { minutes: 270, source: 'manual' }
const LABOUR = { kind: 'labour', qty: 1, unitPriceHalalas: 18_000 }

/** A job card in repair for the technician login: two approved lines, one the
 *  customer declined, a promised time and a 4:30 estimate. */
async function repairJob(request: APIRequestContext) {
  const send = async (method: 'post' | 'patch', path: string, data: unknown, as: 'owner' | 'advisor' = 'owner') => {
    const headers = { authorization: `Bearer ${await e2eToken(request, as)}` }
    const res = await request[method](`/api/v1${path}`, { headers, data })
    expect(res.ok(), `${method} ${path}: ${await res.text()}`).toBe(true)
    return (await res.json()) as { _id: string }
  }
  const job = await e2eCreateJob(request, 'owner', {
    customerName: E2E_SEED.customerSalim,
    vehicleLabel: E2E_SEED.vehicleSalim,
    assignedTechId: await e2eTechnicianRowId(request),
  })
  await send('post', `/jobs/${job._id}/assign`, { techId: await e2eTechnicianRowId(request), expected: DURATION })
  await send('patch', `/jobs/${job._id}`, { promisedAt: new Date(Date.now() + 3 * 3_600_000).toISOString() })
  await e2eAdvanceJob(request, 'owner', job._id, 'estimate')
  const estimate = async (lines: { description: string; descriptionAr: string }[]) => {
    /* The advisor raises it, since nobody approves an estimate of their own. */
    const body = {
      jobCardId: job._id,
      customerName: E2E_SEED.customerSalim,
      vehicleLabel: E2E_SEED.vehicleSalim,
      validUntil: new Date(Date.now() + 14 * 86_400_000).toISOString(),
      lines: lines.map((line) => ({ ...LABOUR, ...line })),
    }
    const made = await send('post', '/estimates', body, 'advisor')
    await send('patch', `/estimates/${made._id}`, { status: 'sent' })
    return made._id
  }
  const refused = await estimate([{ description: 'Rear pads', descriptionAr: 'الفحمات الخلفية' }])
  await send('post', `/estimates/${refused}/reject`, { reason: 'Customer wants the front only' })
  const agreed = await estimate([
    { description: 'Front pads', descriptionAr: 'الفحمات الأمامية' },
    { description: 'Oil and filter', descriptionAr: 'الزيت والفلتر' },
  ])
  await send('post', `/estimates/${agreed}/sign-on-behalf`, { note: 'Agreed by phone during the live test' }, 'advisor')
  await send('post', `/estimates/${agreed}/approve`, {})
  await e2eAdvanceJob(request, 'owner', job._id, 'repair')
  return job
}

/** One shift and one timer per technician outlive any run: end what an
 *  earlier one left, and open the shift the timer needs. */
async function openShift(request: APIRequestContext) {
  const headers = { authorization: `Bearer ${await e2eToken(request, 'technician')}` }
  const current = async (what: string) =>
    ((await (await request.get(`/api/v1/${what}/current`, { headers })).json()) as { entry: unknown }).entry
  if (await current('job-timer')) await request.post('/api/v1/job-timer/stop', { headers, data: {} })
  if (!(await current('time-clock'))) {
    const inn = await request.post('/api/v1/time-clock/clock-in', { headers, data: {} })
    expect(inn.ok(), await inn.text()).toBe(true)
  }
  return headers
}

/** A 1x1 PNG: real bytes, since the server checks them. */
const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

test('a technician times, ticks, photographs and hands over a job from My jobs', async ({ page, request }) => {
  test.setTimeout(120_000)
  const job = await repairJob(request)
  const headers = await openShift(request)
  const start = await request.post('/api/v1/job-timer/start', { headers, data: { jobCardId: job._id } })
  expect(start.ok(), await start.text()).toBe(true)

  await signInTo(page, E2E_LOGIN.technician, /\/technician-portal/)

  /* The portal's Assigned figure is the server's own count (4.3.1). The demo
   * build has no server and draws a dash, so this is where the number is held. */
  const summary = await request.get('/api/v1/portal/technician/job-summary', { headers })
  expect(summary.ok(), await summary.text()).toBe(true)
  const { assigned } = (await summary.json()) as { assigned: number }
  expect(assigned).toBeGreaterThan(0)
  const hero = page.getByRole('region', { name: 'Technician Portal' })
  await expect(hero.locator('dl > div').filter({ hasText: 'Assigned' }).locator('dd')).toHaveText(String(assigned))

  await page.goto('/technician-portal-my-jobs')

  /* The job with the timer is the one in hand, whatever else is assigned. */
  const vehicle = page.getByRole('region', { name: 'Now', exact: true })
  await expect(vehicle).toContainText(job.id)
  await expect(vehicle).toContainText('Delivery')
  await expect(page.getByRole('note')).toHaveText('Customer declined Rear pads. Do not fit.')

  /* The demo build has no job in hand, so this is the one place its cards are
   * scanned: both themes and both directions, on a phone and a desk. */
  for (const [language, theme, width] of [
    ['ar', 'dark', 390],
    ['en', 'dark', 1280],
    ['ar', 'light', 1280],
    ['en', 'light', 390],
    ['en', 'light', 1280],
  ] as const) {
    await page.setViewportSize({ width, height: 900 })
    /* An init script, since the lane's own one pins English on every load. */
    await page.addInitScript(
      ([l, m]) => {
        localStorage.setItem('salis-lang', l)
        localStorage.setItem('salis-theme', m)
      },
      [language, theme] as const,
    )
    await page.reload()
    await expect(page.getByRole('checkbox')).toHaveCount(2)
    await expect(page.locator('html')).toHaveAttribute('dir', language === 'ar' ? 'rtl' : 'ltr')
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(sideways, `${language} ${theme} ${width}`).toBeLessThanOrEqual(1)
  }

  /* Pause with a reason, and resume. */
  const timer = page.getByRole('region', { name: 'Job Timer', exact: true })
  await expect(timer).toContainText('Running · of 4:30 h estimated')
  await timer.getByRole('group', { name: 'Pause reason' }).getByRole('button', { name: 'Prayer' }).click()
  await expect(timer).toContainText('Paused for')
  await timer.getByRole('button', { name: 'Resume' }).click()
  await expect(timer).toContainText('Running')

  /* A photo is kept on the job card. */
  await page.locator('input[type="file"]').setInputFiles({ name: 'pads.png', mimeType: 'image/png', buffer: PHOTO })
  await expect(page.getByText('Photo saved')).toBeVisible()

  /* Both approved lines, and not the declined one. */
  const send = page.getByRole('button', { name: 'Done · Send to quality check' })
  const tasks = page.getByRole('region', { name: 'Tasks' })
  await expect(tasks.getByRole('checkbox')).toHaveCount(2)
  await expect(send).toHaveAttribute('aria-disabled', 'true')
  await tasks.getByRole('checkbox', { name: /Front pads/ }).click()
  await expect(page.getByText('Complete all items before handover · 1 left')).toBeVisible()
  await tasks.getByRole('checkbox', { name: /Oil and filter/ }).click()
  await expect(tasks).toContainText('2 / 2')

  /* Sending stops the timer, which the server would otherwise refuse. */
  await expect(page.getByText('Sending stops your timer.')).toBeVisible()
  await send.click()
  await expect(page.getByRole('heading', { name: 'Sent to quality check' })).toBeFocused()

  const owner = { authorization: `Bearer ${await e2eToken(request, 'owner')}` }
  const after = await request.get(`/api/v1/jobs/${job._id}`, { headers: owner })
  expect(((await after.json()) as { stage: string }).stage).toBe('qc')
  const current = await request.get('/api/v1/job-timer/current', { headers })
  expect(((await current.json()) as { entry: unknown }).entry).toBeNull()

  const out = await request.post('/api/v1/time-clock/clock-out', { headers, data: {} })
  expect(out.ok(), await out.text()).toBe(true)
})
