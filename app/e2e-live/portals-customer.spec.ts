import { expect, test, type Page } from '@playwright/test'
import { INSPECTION_CHECKLIST } from '../../packages/contract/src/entities/inspection-points'
import { LIVE_API, apiGet, apiToken, signInLive } from './helpers'

/** The customer portal's writing screens against the real API and database
 *  (BLK-013 wave 2, pack AE): Client-Portal-Profile, Client-Portal-Review-Chat
 *  and Portal-Communications. Each spec signs in as the seeded customer
 *  (Ahmed Al-Rashid), writes through the screen, and reads the result back
 *  through the API under the customer's own token — the same `r_self`-narrowed
 *  read, so a row that landed against anybody else would not come back. */

const CUSTOMER = 'ahmed@example.sa'

/* English copy, so the assertions read the source strings. The shared storage
 * state pins the language for the no-API suite's origin only; the live build is
 * served from its own port, where the app would otherwise start in Arabic. */
test.use({
  storageState: {
    cookies: [],
    origins: [{ origin: new URL(LIVE_API).origin, localStorage: [{ name: 'salis-lang', value: 'en' }] }],
  },
})

async function send(page: Page, method: 'POST' | 'PUT', token: string, path: string, data: unknown) {
  const res = await page.request.fetch(`${LIVE_API}${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    data,
  })
  expect(res.status(), `${method} ${path}: ${await res.text()}`).toBeLessThan(300)
  return res.json()
}

test('Client Portal Profile saves the customer’s own phone and preferences', async ({ page }) => {
  await signInLive(page, CUSTOMER)
  await page.goto('/client-portal-profile')
  const phone = page.getByLabel('Phone')
  await expect(phone).toHaveValue(/\d/, { timeout: 15_000 })

  await phone.fill('+966 50 765 4321')
  await page.getByLabel('Preferred language').selectOption('en')
  await page.getByRole('switch', { name: 'WhatsApp' }).click()
  await page.getByRole('button', { name: /Save changes/ }).click()
  await expect(page.getByText('Your preferences were saved.')).toBeVisible()

  const token = await apiToken(page, CUSTOMER)
  const profile = await apiGet<{ customer: { phone: string }; prefs: { preferredLanguage: string; notifyWhatsapp: boolean } }>(
    page,
    token,
    '/portal/customer/profile',
  )
  expect(profile.customer.phone).toBe('+966 50 765 4321')
  expect(profile.prefs.preferredLanguage).toBe('en')
  expect(profile.prefs.notifyWhatsapp).toBe(true)
})

test('Reviews & Chat rates a finished job and writes on the review’s thread', async ({ page }) => {
  /* A finished job for this customer, opened by the workshop, so there is
   * something to review. */
  const customerToken = await apiToken(page, CUSTOMER)
  const me = await apiGet<{ customer: { id: string } }>(page, customerToken, '/portal/customer/profile')
  const manager = await apiToken(page, 'manager@salisauto.sa')
  const owner = await apiToken(page, 'owner@salisauto.sa')
  /* S3-T3 (88548c350) enforces the lifecycle: a job card opens at check-in,
   * and its stage moves only through POST /jobs/:id/transition — setting
   * `stage`/`status` on create is a 422 now. Walk the machine to delivery,
   * which projects the board status to completed (STATUS_FOR_STAGE,
   * routes/workshop.ts). Segregation of duties treats transitions touching
   * `repair` as repair work, so the owner drives through QC and the manager
   * performs the separate QC-to-delivery handover. */
  const job = (await send(page, 'POST', manager, '/jobs', {
    customerId: me.customer.id,
    customerName: 'Ahmed Al-Rashid',
    vehicleLabel: 'Toyota Camry 2022',
    /* A new card says which car it is for: a plate no other card has, sent as
     * «Other plate» because its digits are too many for a Saudi one. */
    vehiclePlate: `T${Date.now()}`,
    plateOther: true,
    service: 'oil_change',
  })) as { _id: string; id: string }
  /* Segregation of duties, enforced over the audit trail (security/sod.ts):
   * "Perform repair" attaches to any transition with `repair` on either side
   * — so whoever drives `estimate → repair` OR `repair → qc` has performed
   * the repair, and the quality gate (`qc → delivery`,
   * routes/workshop.ts) refuses them. One actor owns the whole repair
   * (owner, through qc); a second actor who never touched `repair` signs the
   * quality handover (manager, who holds the `jobcards:a` that step
   * requires). */
  /* The workshop flow's stage gates (D-214..D-219) are on unless a garage
   * switches them off, and two of them stand across this walk: `estimate →
   * repair` wants an estimate the shop approved and the customer signed, and
   * `qc → delivery` wants a recorded QC pass. This spec's subject is Reviews &
   * Chat, not the gates — it only needs a finished job to review — so it
   * switches those two off for the walk and puts them back, the way the
   * server suites whose subject is elsewhere do (`presetOrgDecisions`). The
   * gates themselves are proven in `server/tests/stage-gates.test.ts` and
   * walked end to end in `server/tests/workshop-full-flow.test.ts`. */
  const gates = ['workshop.gateCustomerApproval', 'workshop.gateQcRecorded'] as const
  for (const key of gates) {
    await send(page, 'PUT', owner, `/org-decisions/${key}`, { value: false })
  }
  try {
    for (const to of ['inspection', 'estimate', 'repair', 'qc']) {
      /* The check-in and the inspection are recorded for real: those two gates
       * stay on. */
      if (to === 'estimate') {
        for (const { label, items } of INSPECTION_CHECKLIST) {
          for (const item of items) {
            await send(page, 'POST', owner, `/job-cards/${job._id}/inspection-findings`, { category: label, item, severity: 'ok' })
          }
        }
      }
      const intake = { odometerKm: 54_000, fuelLevel: 'half', reportedIssues: 'Periodic service' }
      await send(page, 'POST', owner, `/jobs/${job._id}/transition`, to === 'inspection' ? { to, intake } : { to })
    }
    await send(page, 'POST', manager, `/jobs/${job._id}/transition`, { to: 'delivery' })
  } finally {
    /* Back on, so a later spec in this run meets the garage's real rules. */
    for (const key of gates) {
      await send(page, 'PUT', owner, `/org-decisions/${key}`, { value: true })
    }
  }

  await signInLive(page, CUSTOMER)
  await page.goto('/client-portal-review-chat')
  const card = page.locator('li', { hasText: job.id })
  await expect(card).toBeVisible({ timeout: 15_000 })
  await card.getByRole('radio', { name: '5 / 5' }).click()
  await card.getByLabel('Comment (optional)').fill('Oil change done while I waited.')
  await card.getByRole('button', { name: /Submit review/ }).click()

  const review = page.locator('li', { hasText: 'Oil change done while I waited.' })
  await expect(review).toBeVisible()
  await review.getByLabel('Write a message').fill('Thanks — please remind me next time.')
  await review.getByRole('button', { name: 'Send message' }).click()
  /* The box empties only once the server has accepted the message. Its text
   * alone proves nothing: `getByText` also matches what is typed in the box. */
  await expect(review.getByLabel('Write a message')).toHaveValue('')
  await expect(page.getByText('Thanks — please remind me next time.')).toBeVisible()

  const reviews = await apiGet<{ reviews: Array<{ id: string; rating: number; jobCardId: string; comment: string }> }>(
    page,
    customerToken,
    '/portal/customer/reviews',
  )
  const mine = reviews.reviews.find((r) => r.jobCardId === job._id)
  expect(mine?.rating).toBe(5)
  const messages = await apiGet<{ messages: Array<{ feedbackId: string | null; body: string }> }>(
    page,
    customerToken,
    '/portal/customer/messages',
  )
  expect(messages.messages.find((m) => m.body === 'Thanks — please remind me next time.')?.feedbackId).toBe(mine?.id)
})

test('Portal Communications sends a message and shows the service desk’s reply', async ({ page }) => {
  await signInLive(page, CUSTOMER)
  await page.goto('/portal-communications')
  await expect(page.getByLabel('Your message')).toBeVisible({ timeout: 15_000 })
  await page.getByLabel('Your message').fill('Is my Camry ready for pick-up?')
  await page.getByRole('button', { name: /Send message/ }).click()
  await expect(page.getByText('Is my Camry ready for pick-up?')).toBeVisible()

  const customerToken = await apiToken(page, CUSTOMER)
  const me = await apiGet<{ customer: { id: string } }>(page, customerToken, '/portal/customer/profile')
  const advisor = await apiToken(page, 'advisor@salisauto.sa')
  await send(page, 'POST', advisor, '/crm/portal-messages', {
    customerId: me.customer.id,
    body: 'Yes — it is ready at the front desk.',
  })
  await page.reload()
  await expect(page.getByText('Yes — it is ready at the front desk.')).toBeVisible({ timeout: 15_000 })

  const messages = await apiGet<{ messages: Array<{ authorKind: string; body: string }> }>(page, customerToken, '/portal/customer/messages')
  expect(messages.messages.map((m) => m.body)).toEqual(
    expect.arrayContaining(['Is my Camry ready for pick-up?', 'Yes — it is ready at the front desk.']),
  )
})
