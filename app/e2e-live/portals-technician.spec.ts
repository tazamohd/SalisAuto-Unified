import { expect, test, type Page } from '@playwright/test'
import { LIVE_API, apiGet, apiToken, signInLive } from './helpers'

/** The technician portal's writing screens against the real API and database
 *  (BLK-013 wave 2, pack AE): Technician-Portal-Time-Clock, Technician-App-Clock,
 *  Technician-Portal-Profile and Technician-App-Profile. The demo technician
 *  (Saeed Al-Zahrani) holds no `hr` grant; the clock reads and writes only his
 *  own timesheet rows through `r_own`, and approval stays with HR — which this
 *  spec exercises too, through the API. */

const TECH = 'tech@salisauto.sa'

/* English copy, so the assertions read the source strings. The shared storage
 * state pins the language for the no-API suite's origin only; the live build is
 * served from its own port, where the app would otherwise start in Arabic. */
test.use({
  storageState: {
    cookies: [],
    origins: [{ origin: new URL(LIVE_API).origin, localStorage: [{ name: 'salis-lang', value: 'en' }] }],
  },
})

interface Timesheets {
  timeZone: string | null
  open: { id: string; status: string } | null
  rows: Array<{ id: string; status: string; clockIn: string | null; clockOut: string | null }>
}

async function send(page: Page, method: 'POST' | 'PUT' | 'PATCH', token: string, path: string, data: unknown) {
  const res = await page.request.fetch(`${LIVE_API}${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    data,
  })
  expect(res.status(), `${method} ${path}: ${await res.text()}`).toBeLessThan(300)
  return res.json()
}

test('the time clock punches in on the portal and out on the app, and HR approves', async ({ page }) => {
  /* The workshop's time zone is an open decision (D-051) until HR sets it. */
  const hr = await apiToken(page, 'hr@salisauto.sa')
  await send(page, 'PUT', hr, '/org-decisions/hr.timeZone', { value: 'Asia/Riyadh' })

  await signInLive(page, TECH)
  await page.goto('/technician-portal-time-clock')
  await expect(page.getByText('Not clocked in')).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: /Clock In/ }).click()
  await expect(page.getByText('Clocked in')).toBeVisible()

  const token = await apiToken(page, TECH)
  const during = await apiGet<Timesheets>(page, token, '/portal/technician/timesheets')
  expect(during.open?.status).toBe('open')
  const shiftId = during.open!.id

  await page.goto('/technician-app-clock')
  await expect(page.getByText('Clocked in')).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: /Clock Out/ }).click()
  await expect(page.getByText('Not clocked in')).toBeVisible()

  const after = await apiGet<Timesheets>(page, token, '/portal/technician/timesheets')
  expect(after.open).toBeNull()
  const shift = after.rows.find((r) => r.id === shiftId)
  expect(shift?.status).toBe('submitted')
  expect(shift?.clockOut).toMatch(/^\d{2}:\d{2}$/)

  /* The technician cannot approve his own time; HR can. */
  const own = await page.request.fetch(`${LIVE_API}/timesheets/${shiftId}`, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    data: { status: 'approved' },
  })
  expect(own.status()).toBe(403)
  await send(page, 'PATCH', hr, `/timesheets/${shiftId}`, { status: 'approved' })

  await page.goto('/technician-portal-attendance')
  await expect(page.getByText('Approved').first()).toBeVisible({ timeout: 15_000 })
})

test('the technician profiles save the technician’s own contact preferences', async ({ page }) => {
  await signInLive(page, TECH)
  await page.goto('/technician-portal-profile')
  await expect(page.getByText('Saeed Al-Zahrani').first()).toBeVisible({ timeout: 15_000 })
  await page.getByLabel('Phone').fill('+966 55 123 4567')
  await page.getByRole('switch', { name: 'SMS' }).click()
  await page.getByRole('button', { name: /Save changes/ }).click()
  await expect(page.getByText('Your preferences were saved.')).toBeVisible()

  await page.goto('/technician-app-profile')
  await expect(page.getByLabel('Phone')).toHaveValue('+966 55 123 4567', { timeout: 15_000 })
  await page.getByLabel('Preferred language').selectOption('ar')
  await page.getByRole('button', { name: /Save changes/ }).click()
  await expect(page.getByText('Your preferences were saved.')).toBeVisible()

  const token = await apiToken(page, TECH)
  const profile = await apiGet<{ prefs: { phone: string; preferredLanguage: string; notifySms: boolean } }>(
    page,
    token,
    '/portal/technician/profile',
  )
  expect(profile.prefs).toMatchObject({ phone: '+966 55 123 4567', preferredLanguage: 'ar', notifySms: true })
})
