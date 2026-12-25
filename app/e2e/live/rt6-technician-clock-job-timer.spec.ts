/** RT6 (8.2.8) — a technician clocks in and the job timer starts and stops.
 *
 *  The two halves are wired together server-side: `requireOpenShift` (on by
 *  default) refuses a job-timer start while no shift is open, so this spec
 *  first proves that refusal, then clocks in on the time clock, starts the
 *  timer on the seeded open job card, stops it, and clocks out. Every state
 *  change is proven both on the screen (the `role="status"` headlines and the
 *  button set swapping) and through the API's own current-shift/current-timer
 *  reads, the way the lane's other specs prove persistence.
 *
 *  One shift and one timer per technician outlive any run — the database is
 *  not reset between specs — so setup stops whatever a previous run left
 *  running before it begins, and the spec itself ends the shift it opened.
 */
import { expect, test } from './fixtures'
import { E2E_LOGIN, E2E_SEED, e2eToken, signInTo } from './e2e-org'

/** The seeded open job card's option label in the timer's job select. */
const SEEDED_JOB_OPTION = `${E2E_SEED.jobCardCode} · ${E2E_SEED.customerSalim} · ${E2E_SEED.vehicleSalim}`

test.describe('RT6 — a technician clocks in and the job timer starts and stops', () => {
  test('clock in, start and stop the job timer, clock out', async ({ page, request }) => {
    test.setTimeout(150_000)
    const token = await e2eToken(request, 'technician')

    /* ── Setup: end whatever a previous run left behind. */
    const timer = await request.get('/api/v1/job-timer/current', { headers: { authorization: `Bearer ${token}` } })
    expect(timer.status(), 'read job timer').toBe(200)
    if (((await timer.json()) as { entry: unknown }).entry) {
      const stop = await request.post('/api/v1/job-timer/stop', { headers: { authorization: `Bearer ${token}` }, data: {} })
      expect(stop.status(), `stop leftover timer: ${await stop.text()}`).toBe(200)
    }
    const shift = await request.get('/api/v1/time-clock/current', { headers: { authorization: `Bearer ${token}` } })
    expect(shift.status(), 'read time clock').toBe(200)
    if (((await shift.json()) as { entry: unknown }).entry) {
      const out = await request.post('/api/v1/time-clock/clock-out', { headers: { authorization: `Bearer ${token}` }, data: {} })
      expect(out.status(), `clock out leftover shift: ${await out.text()}`).toBe(200)
    }

    await signInTo(page, E2E_LOGIN.technician, /\/technician-portal/)

    /* ── No shift, no timer: the start form refuses until the shift opens. */
    await page.goto('/technician-portal-job-timer')
    await expect(page.getByRole('heading', { name: 'Job Timer' })).toBeVisible()
    await page.locator('#job-timer-job').selectOption({ label: SEEDED_JOB_OPTION })
    await page.getByRole('button', { name: 'Start', exact: true }).click()
    // The refusal the server returns lands in the form's alert line.
    await expect(page.getByRole('alert')).toContainText('Start your shift on the time clock before starting a job timer.')

    /* ── Clock in on the time clock. */
    await page.goto('/technician-portal-time-clock')
    await expect(page.getByRole('heading', { name: 'Time Clock' })).toBeVisible()
    await expect(page.getByRole('status').filter({ hasText: 'Not clocked in' })).toBeVisible()
    await page.getByRole('button', { name: 'Clock In', exact: true }).click()
    await expect(page.getByRole('status').filter({ hasText: 'On shift' })).toBeVisible()

    // The server agrees: an entry exists and the punch buttons flipped.
    const onShift = await request.get('/api/v1/time-clock/current', { headers: { authorization: `Bearer ${token}` } })
    expect(((await onShift.json()) as { entry: unknown }).entry).not.toBeNull()
    await expect(page.getByRole('button', { name: 'Clock Out', exact: true })).toBeVisible()

    /* ── The job timer starts on the seeded open job card. */
    await page.goto('/technician-portal-job-timer')
    await page.locator('#job-timer-job').selectOption({ label: SEEDED_JOB_OPTION })
    await page.getByRole('button', { name: 'Start', exact: true }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Running' })).toBeVisible()
    await expect(page.locator('#job-timer-job')).toHaveCount(0)

    const running = await request.get('/api/v1/job-timer/current', { headers: { authorization: `Bearer ${token}` } })
    const runningEntry = ((await running.json()) as { entry: { status: string; jobCode: string } | null }).entry
    expect(runningEntry, 'the API reports a running timer').not.toBeNull()
    expect(runningEntry!.status).toBe('running')
    expect(runningEntry!.jobCode).toBe(E2E_SEED.jobCardCode)

    /* ── …and stops, returning the start form. */
    await page.getByRole('button', { name: 'Stop timer', exact: true }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Running' })).toHaveCount(0)
    await expect(page.locator('#job-timer-job')).toBeVisible()

    const stopped = await request.get('/api/v1/job-timer/current', { headers: { authorization: `Bearer ${token}` } })
    expect(((await stopped.json()) as { entry: unknown }).entry, 'the API reports no running timer').toBeNull()

    /* ── Clock out, closing the shift this spec opened. */
    await page.goto('/technician-portal-time-clock')
    await page.getByRole('button', { name: 'Clock Out', exact: true }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Not clocked in' })).toBeVisible()
    const offShift = await request.get('/api/v1/time-clock/current', { headers: { authorization: `Bearer ${token}` } })
    expect(((await offShift.json()) as { entry: unknown }).entry).toBeNull()
  })
})
