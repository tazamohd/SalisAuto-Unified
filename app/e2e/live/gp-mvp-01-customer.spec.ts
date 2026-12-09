/** Live lane: GP-MVP-01, the car owner's own journey, against a real API.
 *
 *  The customer does every customer step in the browser, as themselves:
 *
 *    REG-01  finds the garage in the public directory and registers with it,
 *            proving the phone with the one-time code
 *    REG-02  signs in and adds their car
 *    REG-04  books a visit for it
 *    REG-05  opens the estimate from their own work card and signs for it
 *    REG-06  follows the job on the tracking screen and hears of its moves
 *    REG-07  tries to pay online, is told honestly that the garage takes the
 *            payment, and sees the invoice settled once the garage records it
 *    REG-08  finds the visit in their history
 *
 *  The garage's half — opening a job card from the booking, inspecting,
 *  pricing, approving, repairing, QC, invoicing and taking the payment — is
 *  driven through the API as the role that owns each step. Every one of those
 *  screens is walked in the browser by `workshop-full-flow.spec` and
 *  `gp-mvp-02-floor.spec`; here they are the backdrop, not the subject.
 *
 *  **The one-time codes** (registration and estimate approval) are read from
 *  the API's log. No messaging provider is configured and none may be; the
 *  API runs with `OTP_TRANSPORT=log` and says on each line that the code was
 *  sent nowhere else. That stands in for the customer's handset and claims
 *  nothing about SMS delivery.
 *
 *  **Paying online** has no provider (docs/gov-access/online-payment.md, G-16),
 *  so the route refuses through its port and the card says so. The spec holds
 *  the app to that refusal rather than skipping the button. */
import type { APIRequestContext, Page } from '@playwright/test'
import {
  apiLogOffset,
  apiToken,
  expect,
  otpCodeSince,
  test,
  uniq,
  uniquePhone,
} from './fixtures'

const FRONTDESK = 'frontdesk@salisauto.sa'
const ADVISOR = 'advisor@salisauto.sa'
const MANAGER = 'manager@salisauto.sa'
const TECHNICIAN = 'tech@salisauto.sa'
const QC = 'qc@salisauto.sa'
const ACCOUNTANT = 'finance@salisauto.sa'
/** The seeded organization the demo staff accounts belong to. */
const GARAGE = 'SALIS AUTO Riyadh'

async function call<T>(
  request: APIRequestContext,
  token: string,
  method: 'GET' | 'POST' | 'PATCH',
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<T> {
  const res = await request.fetch(`/api/v1${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, ...headers },
    ...(body === undefined ? {} : { data: body }),
  })
  expect(res.ok(), `${method} ${path}: ${res.status()} ${await res.text()}`).toBe(true)
  return (await res.json()) as T
}

/** The customer's sign-in. Their landing is the customer portal, not the staff
 *  dashboard `fixtures.signIn` expects, and the live-session proof is the same:
 *  a refresh token or the cookie-session hint, which demo mode never writes. */
async function customerSignsIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login')
  await page.locator('#email').fill(email)
  await page.locator('#pw').fill(password)
  await page.getByRole('button', { name: 'Sign In', exact: true }).click()
  await expect(page).toHaveURL(/\/customer-portal/)
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          localStorage.getItem('salis-refresh') ??
          (localStorage.getItem('salis-refresh-mode') === 'cookie' ? 'cookie' : null),
      ),
    )
    .not.toBeNull()
}

test.describe('Live API — GP-MVP-01, the car owner from sign-up to a paid visit', () => {
  test('register with the garage, add the car, book, approve, track and see it paid', async ({ page, browser, baseURL }, testInfo) => {
    test.setTimeout(180_000)
    const stamp = uniq(testInfo)
    const name = `Live Owner ${stamp}`
    const phone = uniquePhone(stamp)
    const email = `owner${stamp}@example.sa`
    const password = `Live-Owner-${stamp}`
    const plate = `GP ${stamp.slice(-5)}`
    const note = `Squeal from the front left wheel · ${stamp}`

    /* ---- REG-01: the directory, then registration with the chosen garage. */
    await page.goto('/find-a-garage')
    await page.getByRole('searchbox', { name: 'Search garages' }).or(page.getByRole('textbox', { name: 'Search garages' })).first().fill(GARAGE)
    const listing = page.getByRole('listitem').filter({ hasText: GARAGE }).first()
    await listing.getByRole('button', { name: 'Register here' }).click()
    await expect(page).toHaveURL(/\/customer-register\?garage=/)
    await expect(page.getByText(GARAGE).first()).toBeVisible()

    await page.locator('#cr-name').fill(name)
    await page.locator('#cr-phone').fill(phone)
    await page.locator('#cr-email').fill(email)
    await page.locator('#cr-pw').fill(password)
    await page.locator('#cr-confirm').fill(password)
    await page.getByRole('checkbox', { name: /I have read and agree to the/ }).click()
    const registrationLog = apiLogOffset()
    await page.getByRole('button', { name: 'Send code' }).click()
    const registrationCode = await otpCodeSince(registrationLog)
    await page.locator('#cr-code').fill(registrationCode)
    await page.getByRole('button', { name: 'Verify and finish' }).click()
    // Verifying creates the account but no session: the customer signs in.
    await expect(page).toHaveURL(/\/login/)

    /* The account is a real customer row of this garage, readable by staff. */
    const owner = await apiToken(page.request)
    const found = await call<{ rows: { _id: string; name: string; phone: string }[] }>(
      page.request,
      owner,
      'GET',
      `/customers?q=${encodeURIComponent(name)}&pageSize=50`,
    )
    const customer = found.rows.find((row) => row.name === name)
    expect(customer, 'the registered customer as the garage sees it').toBeDefined()

    /* ---- REG-02: sign in and add the car. */
    await customerSignsIn(page, email, password)
    await page.goto('/customer-portal/vehicles')
    await page.getByRole('button', { name: 'Add Vehicle' }).first().click()
    const addVehicle = page.getByRole('dialog', { name: 'Add Vehicle' })
    await addVehicle.locator('[name=plate]').fill(plate)
    await addVehicle.locator('select[name=vehicleBrand]').selectOption('toyota')
    await addVehicle.locator('select[name=vehicleYear]').selectOption('2024')
    await addVehicle.locator('[name=mileageKm]').fill('48200')
    await addVehicle.getByRole('button', { name: 'Add Vehicle' }).last().click()
    await expect(addVehicle).toBeHidden()
    await expect(page.getByText(plate).first()).toBeVisible()

    const vehicles = await call<{ rows: { _id: string; plate: string; customerId: string | null }[] }>(
      page.request,
      owner,
      'GET',
      `/vehicles?q=${encodeURIComponent(plate)}&pageSize=50`,
    )
    const vehicle = vehicles.rows.find((row) => row.plate === plate)
    expect(vehicle?.customerId, 'the car is on file against its owner').toBe(customer!._id)

    /* ---- REG-04: the booking. Every customer books into the one reception
     *      bay, and the page cannot show a customer which times other
     *      customers hold (their bookings are hidden from them by RLS), so a
     *      taken time is learned the way a customer learns it: the server
     *      refuses it in words and they pick another. The spec does the same,
     *      from the last day offered backwards, because the database outlives
     *      the run and earlier runs hold earlier times. */
    await page.goto('/customer-portal/booking')
    await page.getByRole('radiogroup', { name: 'Select Vehicle' }).getByRole('radio').filter({ hasText: plate }).click()
    await page.getByRole('radiogroup', { name: 'Select Service' }).getByRole('radio').first().click()
    await page.getByRole('textbox', { name: /Note for the workshop/ }).first().fill(note)
    const days = page.getByRole('radiogroup', { name: 'Date & Time' }).getByRole('radio')
    const times = page.getByRole('radiogroup', { name: 'Select Time' }).getByRole('radio')
    let bookedAt: string | null = null
    for (let day = (await days.count()) - 1; day >= 0 && !bookedAt; day--) {
      await days.nth(day).click()
      for (let slot = 0; slot < (await times.count()) && !bookedAt; slot++) {
        if (await times.nth(slot).isDisabled()) continue
        await times.nth(slot).click()
        const answer = page.waitForResponse(
          (res) => res.url().includes('/api/v1/appointments') && res.request().method() === 'POST',
        )
        await page.getByRole('button', { name: 'Confirm Booking' }).click()
        const res = await answer
        if (res.status() === 201) bookedAt = `${day}/${slot}`
        else await expect(page.getByText(/is already booked for that time/)).toBeVisible()
      }
    }
    expect(bookedAt, 'a free reception slot in the week offered').not.toBeNull()
    await expect(page.getByRole('heading', { name: 'Booking request sent' })).toBeVisible()

    const booked = await call<{ rows: { _id: string; plate: string; status: string; customerNote: string | null }[] }>(
      page.request,
      owner,
      'GET',
      `/appointments?q=${encodeURIComponent(plate)}&pageSize=200`,
    )
    const booking = booked.rows.find((row) => row.plate === plate)
    expect(booking, 'the booking as the garage sees it').toBeDefined()
    expect(booking!.status, 'a customer booking is a request until the workshop confirms it').toBe('awaiting')
    // The note the form asks for is kept (0178) — it used to be dropped.
    expect(booking!.customerNote, 'the customer’s note on the booking').toBe(note)

    /* ---- The garage: a job card from the booking, inspected and priced, and
     *      the approval link sent. */
    const frontdesk = await apiToken(page.request, FRONTDESK)
    const advisor = await apiToken(page.request, ADVISOR)
    const job = await call<{ _id: string; id: string; customerId: string | null }>(
      page.request,
      frontdesk,
      'POST',
      `/appointments/${booking!._id}/job-card`,
      { service: 'maintenance' },
    )
    expect(job.customerId, 'the job card is the registered customer’s').toBe(customer!._id)
    /* The note reaches the card the technician works from, beside the service
     * booked — a field of its own (0179), so erasure clears it by column. */
    const card = await call<{ complaint: string | null; customerNote: string | null }>(
      page.request,
      frontdesk,
      'GET',
      `/jobs/${job._id}`,
    )
    expect(card.customerNote, 'the customer’s note on the job card').toBe(note)
    await call(page.request, advisor, 'POST', `/jobs/${job._id}/transition`, { to: 'inspection' })
    await call(page.request, advisor, 'POST', `/jobs/${job._id}/transition`, { to: 'estimate' })
    const estimate = await call<{ _id: string; id: string }>(page.request, advisor, 'POST', '/estimates', {
      jobCardId: job._id,
      customerName: name,
      vehicleLabel: 'Toyota 2024',
      lines: [
        { description: 'Front brake pads', kind: 'part', qty: 1, unitPriceHalalas: 20_000 },
        { description: 'Fitting', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 },
      ],
    })
    await call(page.request, advisor, 'PATCH', `/estimates/${estimate._id}`, { status: 'sent' })
    await call(page.request, advisor, 'POST', `/estimates/${estimate._id}/issue-approval-link`, {})

    /* ---- REG-05: the customer opens it from their own work card — no SMS
     *      link needed — proves the phone and signs. */
    await page.goto('/customer-app/orders')
    const workCard = page.locator('section').filter({ hasText: job.id }).filter({ hasText: 'Approval needed' }).first()
    await expect(workCard).toBeVisible()
    await expect(workCard.getByText(estimate.id)).toBeVisible()
    await workCard.getByRole('button', { name: 'Review and approve' }).click()
    await expect(page).toHaveURL(/\/estimate-approval\?token=/)
    await expect(page.getByText(estimate.id).first()).toBeVisible()
    await expect(page.getByText('345.00 SAR').first()).toBeVisible()

    /* The resend cooldown is per phone, whatever the code is for
     * (OTP_RESEND_SECONDS, 30 s at least), and the registration code went to
     * this same phone moments ago. A real customer signs hours later; here the
     * page answers «Too many attempts», and the spec waits as the customer
     * would and asks again — the cooldown is the server's rule, not loosened. */
    const approvalLog = apiLogOffset()
    for (let attempt = 0; attempt < 2; attempt++) {
      const answer = page.waitForResponse(
        (res) => /\/request-(approval-)?otp/.test(res.url()) && res.request().method() === 'POST',
      )
      await page.getByRole('button', { name: 'Send one-time code' }).click()
      const res = await answer
      if (res.status() !== 429) break
      await expect(page.getByText('Too many attempts. Wait a minute and try again.')).toBeVisible()
      const wait = Number(res.headers()['retry-after'] ?? 60)
      await page.waitForTimeout((Number.isFinite(wait) ? wait : 60) * 1000 + 1000)
    }
    await expect(page.getByText('Code sent to')).toBeVisible()
    await page.getByRole('textbox', { name: 'One-time code' }).fill(await otpCodeSince(approvalLog))
    await page.getByRole('button', { name: 'Verify and sign' }).click()
    await expect(page.getByText('Verified', { exact: true })).toBeVisible()
    await page.getByRole('tab', { name: 'Type' }).click()
    await page.getByRole('textbox', { name: 'Full name' }).fill(name)
    await page.getByRole('checkbox').check()
    await page.getByRole('radio', { name: /^Approve/ }).check()
    await page.getByRole('button', { name: /^Approve/ }).click()
    await expect(page.getByText('Estimate accepted')).toBeVisible()

    const signed = await call<{ customerSignedAt: string | null; status: string }>(
      page.request,
      advisor,
      'GET',
      `/estimates/${estimate._id}`,
    )
    expect(signed.customerSignedAt, 'the customer’s signature as persisted').not.toBeNull()

    /* ---- The garage does the work: approval, repair, QC, delivery, invoice. */
    const manager = await apiToken(page.request, MANAGER)
    const technician = await apiToken(page.request, TECHNICIAN)
    const qc = await apiToken(page.request, QC)
    const accountant = await apiToken(page.request, ACCOUNTANT)
    await call(page.request, manager, 'POST', `/estimates/${estimate._id}/approve`, {})
    const techs = await call<{ rows: { _id: string; name: string }[] }>(page.request, manager, 'GET', '/technicians?pageSize=200')
    const saeed = techs.rows.find((row) => row.name === 'Saeed Al-Zahrani')
    expect(saeed, 'the seeded technician').toBeDefined()
    await call(page.request, manager, 'POST', `/jobs/${job._id}/assign`, { techId: saeed!._id })

    /* REG-06: mid-repair, the customer follows the job. */
    await page.goto('/customer-app/service-tracking')
    await expect(page.getByText(job.id).first()).toBeVisible()

    const lines = await call<{ rows: { lineId: string }[] }>(page.request, technician, 'GET', `/jobs/${job._id}/work-lines`)
    for (const line of lines.rows) {
      await call(page.request, technician, 'POST', `/jobs/${job._id}/work-lines/${line.lineId}/done`, {})
    }
    await call(page.request, technician, 'POST', `/jobs/${job._id}/transition`, { to: 'qc' })
    const checklist = await call<{ items: { key: string }[] }>(page.request, qc, 'GET', '/workshop/qc-checklist')
    await call(page.request, qc, 'POST', `/jobs/${job._id}/qc-result`, {
      result: 'pass',
      items: checklist.items.map((item) => ({ key: item.key, passed: true })),
    })
    await call(page.request, qc, 'POST', `/jobs/${job._id}/transition`, { to: 'delivery' })

    /* REG-06: the two stage moves the customer cares about reach their inbox
     * (CC-08), each naming the job. They are filed in the customer's
     * preferred language, which is Arabic until they choose English in their
     * profile — registering through the English page does not set it. */
    await page.goto('/customer-app/notifications')
    await expect(page.getByText('2 unread of 2')).toBeVisible()
    await expect(page.getByRole('button', { name: /^انتهى العمل/ })).toContainText(job.id)
    await expect(page.getByRole('button', { name: /^جاهزة للتسليم/ })).toContainText(`مركبتك (أمر العمل ${job.id}) جاهزة للاستلام.`)

    const invoice = await call<{ _id: string; id: string }>(
      page.request,
      accountant,
      'POST',
      `/estimates/${estimate._id}/invoice`,
      { dueDate: '2027-12-31' },
      { 'idempotency-key': `gp-mvp-01-invoice-${estimate._id}` },
    )
    await call(page.request, accountant, 'POST', `/invoices/${invoice._id}/issue`)

    /* ---- REG-07: the invoice reaches the customer with a balance. Paying
     *      online is refused in the customer's words, because no provider
     *      exists; the garage takes the payment. */
    await page.goto('/customer-app/orders')
    const taxInvoice = page.getByRole('region', { name: 'Tax invoice' }).filter({ hasText: invoice.id }).first()
    await expect(taxInvoice).toBeVisible()
    await page.getByRole('radio', { name: /Mada/ }).first().click()
    await page.getByRole('button', { name: 'Pay online' }).first().click()
    await expect(page.getByRole('alert').filter({ hasText: 'Online payment is not available yet' }).first()).toBeVisible()

    const due = await call<{ balanceHalalas: number }>(page.request, accountant, 'GET', `/invoices/${invoice._id}`)
    expect(due.balanceHalalas, 'a refused online payment takes nothing').toBeGreaterThan(0)
    await call(
      page.request,
      accountant,
      'POST',
      `/invoices/${invoice._id}/payments`,
      { amountHalalas: due.balanceHalalas, method: 'Cash' },
      { 'idempotency-key': `gp-mvp-01-payment-${invoice._id}` },
    )

    /* The customer's view of the same invoice, from the server: settled, and
     * nothing left to pay. */
    await page.reload()
    const settled = page.getByRole('region', { name: 'Tax invoice' }).filter({ hasText: invoice.id }).first()
    await expect(settled).toBeVisible()
    await expect(settled.getByText('0.00 SAR')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Pay online' })).toHaveCount(0)
    const paid = await call<{ status: string; balanceHalalas: number }>(page.request, accountant, 'GET', `/invoices/${invoice._id}`)
    expect(paid.status).toBe('paid')
    expect(paid.balanceHalalas).toBe(0)

    /* ---- REG-08: the visit is in the customer's history. */
    await page.goto('/customer-app/appointments')
    await expect(page.getByText('Past', { exact: true })).toBeVisible()
    /* A new account has exactly this one booking. The job card it opened
     * closed it out, so it is listed as kept. */
    await expect(page.getByText('Completed', { exact: true })).toBeVisible()
    await expect(page.getByText(/Toyota 2024/).first()).toBeVisible()

    /* ---- The same customer on a phone, in Arabic: the settled invoice reads
     *      right to left from the same server record. Its own context, with
     *      no English init script (that one re-seeds English on every load):
     *      signed in in English, then switched. */
    const phoneContext = await browser.newContext({
      baseURL,
      storageState: { cookies: [], origins: [] },
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
    try {
      const phone = await phoneContext.newPage()
      await phone.goto('/login')
      await phone.evaluate(() => localStorage.setItem('salis-lang', 'en'))
      await customerSignsIn(phone, email, password)
      await phone.evaluate(() => localStorage.setItem('salis-lang', 'ar'))
      await phone.goto('/customer-app/orders')
      await expect(phone.locator('html')).toHaveAttribute('dir', 'rtl')
      const arabicInvoice = phone.getByRole('region', { name: 'فاتورة ضريبية' }).filter({ hasText: invoice.id }).first()
      await expect(arabicInvoice).toBeVisible()
      await expect(arabicInvoice.getByText('الرصيد')).toBeVisible()
      // The status chip (the «Paid» row label reads the same word).
      await expect(arabicInvoice.locator('span').filter({ hasText: /^مدفوع$/ })).toBeVisible()
      // The job's stage reads in Arabic too, not as its English code.
      await expect(phone.getByText('مُفوتَر', { exact: true })).toBeVisible()
      // Settled: no payment choice is offered on the phone either.
      await expect(phone.getByRole('heading', { name: 'طريقة الدفع' })).toHaveCount(0)
    } finally {
      await phoneContext.close()
    }
  })
})
