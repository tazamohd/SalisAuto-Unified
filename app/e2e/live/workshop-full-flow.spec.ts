/** Live lane: one job card, check-in to closed, in the browser, every gate on.
 *
 *  The mock-lane `e2e/workshop-full-flow.spec.ts` stops at delivery because it
 *  has no API. `server/tests/workshop-full-flow.test.ts` proves the whole walk
 *  through the routes. This spec is the same walk through the screens a garage
 *  uses, signed in as the role that takes each step:
 *
 *    advisor     opens the card on the floor board, checks it in, fails a check
 *                on the inspection, asks a supervisor about it, drafts the
 *                estimate, releases the finding onto it, sends the approval
 *                link, tries the gate pass before payment, issues it after, and
 *                takes the delivery signature
 *    manager     decides the finding, approves the estimate
 *    qc          checks the six items and passes QC
 *    customer    opens the public link, proves the phone with the SMS code, signs
 *    technician  marks every approved line done and hands over to QC
 *    accountant  raises and issues the invoice at the delivery desk, takes payment
 *
 *  The three automatic moves (repair once approved and signed, invoiced once
 *  issued, closed once paid and signed off) are asserted on the job card, not
 *  triggered by the spec.
 *
 *  Set up through the API, and why:
 *    - the customer and the registered vehicle: registration is not the walk's
 *      subject (customer-persistence and workshop-stage cover those forms), and
 *      the vehicle's owner is what puts the customer's phone on the card;
 *    - the vehicle's `legal_owner` party: the job card form names the vehicle,
 *      not the customer, and the server bills the card to the vehicle's party
 *      — which POST /vehicles never records (see the setup below);
 *    - the technician assignment: no staff screen calls POST /jobs/:id/assign
 *      (`assignJob` in screens/workshop/api.ts has no caller), so the manager's
 *      assignment is the one step with no screen to drive.
 *
 *  One deviation from the server recipe:
 *    - The SMS code is read from the API's log. The live API has no messaging
 *      provider; started with `OTP_TRANSPORT=log` it writes each code to its
 *      log and says so, and `LIVE_API_LOG` names that file. Nothing else in
 *      the live lane exposes a code, and the public page is the step under
 *      test, so the code is the one thing taken from outside the browser.
 *
 *  English is the walk's locale; the closed card is then read once in Arabic. */
import { readFileSync, statSync } from 'node:fs'
import type { APIRequestContext, Browser, Page } from '@playwright/test'
import { DEMO_PASSWORD } from '../../../packages/contract/src/demo'
import { apiCreateCustomer, apiToken, expect, freshEnglishPage, test, uniq, uniquePhone } from './fixtures'

const ADVISOR = 'advisor@salisauto.sa'
const MANAGER = 'manager@salisauto.sa'
const TECHNICIAN = 'tech@salisauto.sa'
const ACCOUNTANT = 'finance@salisauto.sa'
const QC = 'qc@salisauto.sa'
/** The seeded technician row the demo technician login maps to (`scripts/seed.ts`). */
const TECHNICIAN_NAME = 'Saeed Al-Zahrani'

type Stage = 'checkin' | 'inspection' | 'estimate' | 'repair' | 'qc' | 'delivery' | 'invoiced' | 'closed'

/** What the job card shows at each stage: its rail step (six steps, so the
 *  last three stages share "Delivery") and its "Next step" action. */
const CARD: Record<Stage, { rail: string; next: { button: string } | { text: string } }> = {
  checkin: { rail: 'Check-In', next: { button: 'Continue check-in' } },
  inspection: { rail: 'Inspection', next: { button: 'Continue inspection' } },
  estimate: { rail: 'Estimate', next: { button: 'Open the estimate' } },
  repair: { rail: 'Repair', next: { button: 'Hand over to quality check' } },
  qc: { rail: 'Quality Check', next: { button: 'Open quality check' } },
  delivery: { rail: 'Delivery', next: { button: 'Start the handover' } },
  invoiced: { rail: 'Delivery', next: { button: 'Open the invoice' } },
  closed: { rail: 'Delivery', next: { text: 'This job card is closed.' } },
}

/** A 1×1 PNG: the finding's evidence photo. */
const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

interface Session {
  page: Page
  close: () => Promise<void>
}

type SignIn = (page: Page, email?: string) => Promise<void>

/** The fixture's `signIn` waits for /dashboard, which is where staff land; the
 *  technician lands on their portal. Same form, same proof of a live session
 *  (a refresh token or the cookie-session hint, which demo mode never writes). */
async function signInToPortal(page: Page, email: string, landing: RegExp): Promise<void> {
  await page.goto('/login')
  await page.locator('#email').fill(email)
  await page.locator('#pw').fill(DEMO_PASSWORD)
  await page.getByRole('button', { name: 'Sign In', exact: true }).click()
  await expect(page).toHaveURL(landing)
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

/** One browser context per role, so no token or cache crosses between them. */
async function signedInAs(
  browser: Browser,
  baseURL: string,
  signIn: SignIn,
  email: string,
  landing?: RegExp,
): Promise<Session> {
  const { context, page } = await freshEnglishPage(browser, baseURL)
  if (landing) await signInToPortal(page, email, landing)
  else await signIn(page, email)
  return { page, close: () => context.close() }
}

/** The stage as the server holds it — the eight-value truth the six-step rail
 *  cannot show on its own past delivery. */
async function serverStage(request: APIRequestContext, token: string, code: string): Promise<string> {
  const res = await request.get(`/api/v1/jobs/${encodeURIComponent(code)}`, {
    headers: { authorization: `Bearer ${token}` },
  })
  expect(res.status(), `read job card ${code}`).toBe(200)
  return ((await res.json()) as { stage: string }).stage
}

/** Opens the job card and asserts its stage: the rail, the next step, and the
 *  server's record. Every full load waits on an authenticated render before
 *  the next navigation (see workshop-stage.spec on refresh-token rotation). */
async function expectCardAt(page: Page, token: string, code: string, stage: Stage): Promise<void> {
  await page.goto(`/job-card-detail?id=${encodeURIComponent(code)}`)
  await expect(page.getByRole('heading', { name: code })).toBeVisible()
  await expect(page.locator('[aria-current="step"]')).toContainText(CARD[stage].rail)
  const next = CARD[stage].next
  if ('button' in next) {
    await expect(page.getByRole('button', { name: next.button })).toBeVisible()
  } else {
    await expect(page.getByText(next.text, { exact: true })).toBeVisible()
  }
  expect(await serverStage(page.request, token, code), 'the server stage').toBe(stage)
}

/** The six-digit code the API logged for this phone after `offset` bytes —
 *  `logTransport` in server/src/auth/otp.ts writes
 *  `code 123456 for sms:+966 5… was written to this log`. Only what was written after the request is
 *  read, so an earlier code for the same number can never be picked up. */
async function smsCodeFromApiLog(logPath: string, offset: number, phone: string): Promise<string> {
  const digits = phone.replace(/\D/g, '').slice(-8)
  let code: string | undefined
  await expect
    .poll(
      () => {
        const written = readFileSync(logPath, 'utf8').slice(offset)
        // The destination is the phone as stored, spaces included.
        const sent = [...written.matchAll(/code (\d{6}) for sms:(.+?) was written/g)].filter(
          (match) => match[2]!.replace(/\D/g, '').endsWith(digits),
        )
        code = sent.at(-1)?.[1]
        return code
      },
      { message: `the API log (${logPath}) carries the code sent to …${digits}`, timeout: 15_000 },
    )
    .toMatch(/^\d{6}$/)
  return code!
}

function apiLogPath(): string {
  const path = process.env.LIVE_API_LOG
  if (!path) {
    throw new Error(
      'LIVE_API_LOG is not set. The customer signs with an SMS code, and the live API only exposes one by ' +
        'writing it to its log: start it with OTP_TRANSPORT=log, send its output to a file, and pass that ' +
        'file as LIVE_API_LOG (see e2e/live/check-api.mjs).',
    )
  }
  return path
}

/** This card's finding on the inspections list.
 *
 *  The list's Vehicle column is the card's vehicle label when the card is on
 *  page 1 of `jobs`, and the card's ULID when it is not (VehicleInspections
 *  reads `useCollection('jobs')`, oldest first, 25 rows). The other live specs
 *  open more than 25 cards before this one runs, so the row is found by
 *  either: both name this card alone. */
function findingRow(page: Page, card: RegExp, item: string) {
  return page.getByRole('row').filter({ hasText: card }).filter({ hasText: item })
}

/** Opens the review dialog for this card's finding on the inspections list. */
async function openFinding(page: Page, card: RegExp, item: string) {
  await page.goto('/vehicle-inspections')
  const row = findingRow(page, card, item)
  await expect(row).toHaveCount(1)
  await row.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  return dialog
}

/** Marks every check on the inspection except `failed` as N/A. N/A is the
 *  screen's local "nothing to report" mark and is never saved, so it is set
 *  again on each visit. */
async function markRestNotApplicable(page: Page, failed: string) {
  const groups = page.getByRole('radiogroup')
  await expect(groups).toHaveCount(22)
  for (let index = 0; index < 22; index += 1) {
    const group = groups.nth(index)
    if ((await group.getAttribute('aria-label')) === failed) continue
    await group.getByRole('radio', { name: 'N/A' }).click()
  }
  await expect(page.getByText('22/22 checks recorded')).toBeVisible()
}

test.describe('Live API — one job card walked from check-in to closed', () => {
  test('every stage through its own screen and role, every gate on', async ({ page, browser, baseURL, signIn }, testInfo) => {
    test.setTimeout(8 * 60_000)
    const logPath = apiLogPath()

    const stamp = uniq(testInfo)
    const customerName = `Live Full Flow ${stamp}`
    const phone = uniquePhone(stamp)
    const plate = `FF ${stamp.slice(-6)}`
    // The card's vehicle label is brand · series · model · year; the model
    // carries the stamp so the label names this card alone on every list.
    const model = `FF${stamp.slice(-6)}`
    const vehicleLabel = `Toyota Camry ${model} 2024`
    const failedCheck = 'Brake Discs — Brakes & Suspension'

    /* ---- Setup through the API: the customer and their registered car. */
    const advisorToken = await apiToken(page.request, ADVISOR)
    const managerToken = await apiToken(page.request, MANAGER)
    const customer = await apiCreateCustomer(page.request, advisorToken, { name: customerName, phone })
    const vehicle = await page.request.post('/api/v1/vehicles', {
      headers: { authorization: `Bearer ${advisorToken}` },
      data: { plate, makeModel: 'Toyota Camry 2024', customerId: customer._id, mileageKm: 48000 },
    })
    expect(vehicle.status(), `setup vehicle: ${await vehicle.text()}`).toBe(201)
    /* The owner as a vehicle party (V5-05). A card opened for a registered
     * vehicle is billed to its `responsible_payer` or `legal_owner` party
     * (`resolvePayerForBilling`), and that is the customer whose phone the
     * approval code goes to. POST /vehicles writes no party row — 0109 only
     * backfilled the vehicles that existed then — so without this the card
     * carries no customer and the public page has no phone to send a code to. */
    const owner = await page.request.post('/api/v1/vehicle-parties', {
      headers: { authorization: `Bearer ${advisorToken}` },
      data: {
        vehicleId: ((await vehicle.json()) as { _id: string })._id,
        role: 'legal_owner',
        partyType: 'customer',
        partyId: customer._id,
      },
    })
    expect(owner.status(), `setup legal owner: ${await owner.text()}`).toBe(201)

    const sessions: Session[] = []
    const as = async (email: string, landing?: RegExp) => {
      const session = await signedInAs(browser, baseURL!, signIn, email, landing)
      sessions.push(session)
      return session.page
    }

    try {
      /* ---- Advisor: the floor board opens the card. */
      await signIn(page, ADVISOR)
      const advisor = page
      await advisor.goto('/floor-board')
      await advisor.getByRole('button', { name: 'Check in a vehicle' }).click()
      const form = advisor.getByRole('dialog')
      await form.locator('[name=customerName]').fill(customerName)
      await form.locator('select[name=vehicleBrand]').selectOption('toyota')
      await form.locator('[name=vehicleSeries]').fill('Camry')
      await form.locator('[name=vehicleModel]').fill(model)
      await form.locator('select[name=vehicleYear]').selectOption('2024')
      await form.locator('[name=odometerKm]').fill('48100')
      // The registered car: its owner is the customer the approval code goes to.
      await form.locator('select[name=vehicleId]').selectOption({ label: `${plate} · Toyota Camry 2024` })
      await form.locator('[name=odometerKm]').press('Enter')

      await expect(advisor).toHaveURL(/\/job-card-detail\?id=/)
      const code = new URL(advisor.url()).searchParams.get('id')!
      expect(code, 'the server-issued job card code').toBeTruthy()

      // The card is on the board, and the board opens it.
      await advisor.goto('/floor-board')
      await advisor.getByRole('searchbox', { name: 'Search by job, customer or vehicle' }).fill(code)
      await advisor.getByRole('link').filter({ hasText: code }).click()
      await expect(advisor).toHaveURL(new RegExp(`/job-card-detail\\?id=${code}`))
      await expectCardAt(advisor, managerToken, code, 'checkin')
      const jobRes = await advisor.request.get(`/api/v1/jobs/${encodeURIComponent(code)}`, {
        headers: { authorization: `Bearer ${managerToken}` },
      })
      expect(jobRes.status(), `read job card ${code}`).toBe(200)
      const jobUlid = ((await jobRes.json()) as { _id: string })._id
      const card = new RegExp(`${vehicleLabel}|${jobUlid}`)

      /* ---- Check-in, through the card's next step. */
      await advisor.getByRole('button', { name: 'Continue check-in' }).click()
      await expect(advisor).toHaveURL(/\/workshop-check-in\?id=/)
      await advisor.locator('#odometer').fill('48213')
      await advisor.getByRole('button', { name: 'Complete Check-In' }).click()
      await expect(advisor).toHaveURL(/\/workshop-inspection\?id=/)
      await expectCardAt(advisor, managerToken, code, 'inspection')

      /* ---- Inspection: the brake discs fail, urgently. */
      await advisor.getByRole('button', { name: 'Continue inspection' }).click()
      await expect(advisor).toHaveURL(/\/workshop-inspection\?id=/)
      await advisor.getByRole('radiogroup', { name: failedCheck }).getByRole('radio', { name: 'Fail' }).click()
      await expect(
        advisor.getByRole('radiogroup', { name: failedCheck }).getByRole('radio', { name: 'Fail' }),
      ).toHaveAttribute('aria-checked', 'true')
      await advisor.getByRole('button', { name: 'Urgent', exact: true }).click()

      // The photo goes with the request for a supervisor's check.
      let dialog = await openFinding(advisor, card, 'Brake Discs')
      await dialog.locator('#finding-photo').setInputFiles({ name: 'front-discs.png', mimeType: 'image/png', buffer: PHOTO })
      await dialog.locator('#finding-check-note').fill('Tell the customer?')
      await dialog.getByRole('button', { name: 'Ask supervisor' }).click()
      await expect(dialog).toBeHidden()
      await expect(
        findingRow(advisor, card, 'Awaiting supervisor'),
      ).toHaveCount(1)

      // The estimate waits on the finding under review: the server refuses.
      await advisor.goto(`/workshop-inspection?id=${encodeURIComponent(code)}`)
      await markRestNotApplicable(advisor, failedCheck)
      await advisor.getByRole('button', { name: 'Submit Inspection' }).click()
      await expect(advisor.getByRole('alert').filter({ hasText: 'The server refused this' })).toBeVisible()
      await expect(advisor).toHaveURL(/\/workshop-inspection\?id=/)
      await expectCardAt(advisor, managerToken, code, 'inspection')

      /* ---- Manager: worth telling the customer. */
      const manager = await as(MANAGER)
      dialog = await openFinding(manager, card, 'Brake Discs')
      await dialog.getByRole('button', { name: 'Worth telling', exact: true }).click()
      await expect(dialog).toBeHidden()

      /* ---- Advisor: the inspection goes through now. */
      await advisor.goto(`/job-card-detail?id=${encodeURIComponent(code)}`)
      await advisor.getByRole('button', { name: 'Continue inspection' }).click()
      await markRestNotApplicable(advisor, failedCheck)
      await advisor.getByRole('button', { name: 'Submit Inspection' }).click()
      await expect(advisor).toHaveURL(/\/workshop-estimate\?id=/)
      await expectCardAt(advisor, managerToken, code, 'estimate')

      /* ---- Estimate: the first line typed at the counter. */
      await advisor.getByRole('button', { name: 'Open the estimate' }).click()
      await expect(advisor).toHaveURL(/\/workshop-estimate\?id=/)
      await advisor.getByRole('textbox', { name: 'Description' }).fill('Brake pads')
      await advisor.getByRole('combobox', { name: 'Type' }).selectOption('part')
      await advisor.getByRole('textbox', { name: 'Quantity' }).fill('1')
      await advisor.getByRole('textbox', { name: 'Unit price (SAR, before VAT)' }).fill('400')
      await advisor.getByRole('button', { name: 'Create estimate' }).click()
      await expect(advisor.getByText('Customer approval', { exact: true })).toBeVisible()

      // The supervisor-approved finding, priced onto it by the advisor.
      dialog = await openFinding(advisor, card, 'Brake Discs')
      await dialog.locator('#finding-wording').fill('The front discs are scored and should be replaced with the pads.')
      await dialog.locator('#finding-line').fill('Front brake discs')
      await dialog.locator('#finding-line-ar').fill('أقراص الفرامل الأمامية')
      await dialog.locator('#finding-price').fill('150')
      await dialog.getByRole('button', { name: 'Release to customer' }).click()
      await expect(dialog).toBeHidden()
      await expect(
        findingRow(advisor, card, 'With customer'),
      ).toHaveCount(1)

      // The approval link, from the estimate's customer-approval panel.
      await advisor.goto(`/workshop-estimate?id=${encodeURIComponent(code)}`)
      await expect(advisor.getByRole('cell', { name: 'Front brake discs' })).toBeVisible()
      await advisor.getByRole('combobox', { name: 'Send by' }).selectOption('sms')
      await advisor.getByRole('button', { name: 'Send approval link' }).click()
      const linkField = advisor.getByRole('textbox', { name: 'Approval link' })
      await expect(linkField).toHaveValue(/token=/)
      const token = new URL(await linkField.inputValue()).searchParams.get('token')!
      expect(token, 'the approval link carries its token').toBeTruthy()

      /* ---- Customer: the public page, the SMS code, the typed signature. */
      const visitor = await freshEnglishPage(browser, baseURL!)
      sessions.push({ page: visitor.page, close: () => visitor.context.close() })
      const customerPage = visitor.page
      await customerPage.goto(`/estimate-approval?token=${encodeURIComponent(token)}`)
      await expect(customerPage.getByText('Front brake discs')).toBeVisible()
      await expect(customerPage.getByText('Brake pads')).toBeVisible()
      await customerPage.getByRole('tab', { name: 'Type' }).click()
      await customerPage.getByRole('textbox', { name: 'Full name' }).fill(customerName)
      await customerPage.getByLabel('I confirm my typed name is my legally binding signature.').check()
      const logOffset = statSync(logPath).size
      await customerPage.getByRole('button', { name: 'Send one-time code' }).click()
      await expect(customerPage.getByRole('textbox', { name: 'One-time code' })).toBeVisible()
      const smsCode = await smsCodeFromApiLog(logPath, logOffset, phone)
      await customerPage.getByRole('textbox', { name: 'One-time code' }).fill(smsCode)
      await customerPage.getByRole('button', { name: 'Verify and sign' }).click()
      await expect(customerPage.getByText('Verified', { exact: true })).toBeVisible()
      await customerPage.getByRole('button', { name: /^Approve/ }).click()
      await expect(customerPage.getByText('Estimate accepted')).toBeVisible()

      // Signed by the customer, not yet approved by the shop: the card waits.
      await expectCardAt(advisor, managerToken, code, 'estimate')

      /* ---- Manager: the shop's approval; the card moves to repair by itself. */
      await manager.goto(`/workshop-estimate?id=${encodeURIComponent(code)}`)
      await expect(manager.getByText(/Signed ·/)).toBeVisible()
      await manager.getByRole('button', { name: 'Approve Estimate' }).click()
      await expect(manager).toHaveURL(/\/job-card-detail\?id=/)
      await expectCardAt(manager, managerToken, code, 'repair')

      /* ---- Setup through the API: no staff screen assigns a technician. */
      const technicians = await manager.request.get('/api/v1/technicians?pageSize=100', {
        headers: { authorization: `Bearer ${managerToken}` },
      })
      expect(technicians.status(), 'read technicians').toBe(200)
      const saeed = ((await technicians.json()) as { rows: { _id: string; name: string }[] }).rows.find(
        (row) => row.name === TECHNICIAN_NAME,
      )
      expect(saeed, `the seeded technician ${TECHNICIAN_NAME}`).toBeTruthy()
      const assigned = await manager.request.post(`/api/v1/jobs/${encodeURIComponent(code)}/assign`, {
        headers: { authorization: `Bearer ${managerToken}` },
        data: { techId: saeed!._id },
      })
      expect(assigned.status(), `assign: ${await assigned.text()}`).toBe(200)

      /* ---- Technician: every approved line done, then over to QC. */
      const technician = await as(TECHNICIAN, /\/technician-portal$/)
      await technician.goto(`/technician-portal/job-detail?id=${encodeURIComponent(code)}`)
      await expect(technician.getByRole('heading', { name: 'Approved work' })).toBeVisible()
      const lines = technician.getByRole('checkbox')
      await expect(lines).toHaveCount(2)
      // Each box is the server's answer (`job_line_progress`), not local state:
      // it reads checked once the save has come back.
      for (let index = 0; index < 2; index += 1) {
        await lines.nth(index).click()
        await expect(lines.nth(index)).toBeChecked()
      }
      await expect(technician.getByText('2 / 2 done')).toBeVisible()
      await technician.getByRole('button', { name: 'Mark Repair Complete' }).click()
      // At QC the technician is offered the pass, and refused it: their own work.
      await expect(technician.getByRole('button', { name: 'Pass Quality Check' })).toBeDisabled()
      await expectCardAt(manager, managerToken, code, 'qc')

      /* ---- QC, passed by the QC inspector (`jobcards:a` without `e`). */
      const qc = await as(QC)
      await qc.goto(`/workshop-qc?id=${encodeURIComponent(code)}`)
      for (const check of ['Repair Verified', 'Fluids Topped', 'Test Drive', 'Cleaned', 'Final Inspection', 'Documents Ready']) {
        await qc.locator('label').filter({ hasText: check }).click()
      }
      await expect(qc.getByText('6/6', { exact: true })).toBeVisible()
      await qc.getByRole('button', { name: 'Approve QC' }).click()
      await expect(qc).toHaveURL(/\/workshop-signature\?id=/)
      await expectCardAt(manager, managerToken, code, 'delivery')

      /* ---- Accountant: the invoice raised and issued at the delivery desk;
       *      issuing moves the card to invoiced by itself. */
      const accountant = await as(ACCOUNTANT)
      await accountant.goto(`/workshop-delivery?id=${encodeURIComponent(code)}`)
      await expect(accountant.getByRole('heading', { name: 'Vehicle Delivery' })).toBeVisible()
      await accountant.getByRole('button', { name: 'Raise invoice' }).click()
      await expect(accountant.getByRole('status').filter({ hasText: 'Invoice issued' })).toBeVisible()
      await expectCardAt(accountant, managerToken, code, 'invoiced')

      /* ---- Advisor: the car does not leave while the invoice is open. */
      await advisor.goto(`/workshop-delivery?id=${encodeURIComponent(code)}`)
      await advisor.getByRole('button', { name: 'Issue Gate Pass' }).click()
      await expect(advisor.getByRole('status').filter({ hasText: 'Could not issue the gate pass' })).toBeVisible()

      /* ---- Accountant: paid in full. Not yet signed off, so still invoiced. */
      await accountant.goto(`/workshop-delivery?id=${encodeURIComponent(code)}`)
      await accountant.getByRole('button', { name: 'Record payment' }).click()
      const payment = accountant.getByRole('dialog')
      await expect(payment.locator('[name=amount]')).not.toHaveValue('')
      await payment.locator('[name=method]').selectOption('Cash')
      await payment.getByRole('button', { name: 'Record payment' }).click()
      await expect(payment).toContainText('Payment recorded')
      await payment.getByRole('button', { name: 'Done' }).click()
      await expectCardAt(accountant, managerToken, code, 'invoiced')

      /* ---- Advisor: paid, so the gate pass is issued. */
      await advisor.goto(`/workshop-delivery?id=${encodeURIComponent(code)}`)
      await advisor.getByRole('button', { name: 'Issue Gate Pass' }).click()
      await expect(advisor.getByRole('status').filter({ hasText: 'Gate pass issued' })).toBeVisible()
      await expect(advisor.getByText('Show this code to the guard at the gate.')).toBeVisible()

      /* ---- Advisor: the customer signs for the car; paid and signed off, the
       *      card closes by itself. */
      await advisor.getByRole('button', { name: 'Capture Signature' }).click()
      await expect(advisor).toHaveURL(/\/workshop-signature\?id=/)
      const pad = advisor.locator('canvas[aria-label="Sign Below"]')
      const box = (await pad.boundingBox())!
      await advisor.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.6)
      await advisor.mouse.down()
      await advisor.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.3, { steps: 8 })
      await advisor.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.65, { steps: 8 })
      await advisor.mouse.up()
      await advisor.getByText('I authorize the work described above and accept the total amount.').click()
      await advisor.getByRole('button', { name: 'Confirm Signature' }).click()
      await expect(advisor).toHaveURL(/\/workshop-delivery\?id=/)
      await expectCardAt(advisor, managerToken, code, 'closed')

      /* ---- Arabic: the closed card reads closed, right to left. Its own
       *      context with no English init script (that one re-seeds English on
       *      every load): signed in in English, then switched. */
      const arabicContext = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } })
      sessions.push({ page: await arabicContext.newPage(), close: () => arabicContext.close() })
      const arabic = sessions.at(-1)!.page
      await arabic.goto('/login')
      await arabic.evaluate(() => localStorage.setItem('salis-lang', 'en'))
      await signIn(arabic, ADVISOR)
      await arabic.evaluate(() => localStorage.setItem('salis-lang', 'ar'))
      await arabic.goto(`/job-card-detail?id=${encodeURIComponent(code)}`)
      await expect(arabic.locator('html')).toHaveAttribute('dir', 'rtl')
      await expect(arabic.getByRole('heading', { name: code })).toBeVisible()
      await expect(arabic.getByText('بطاقة العمل هذه مغلقة.', { exact: true })).toBeVisible()
    } finally {
      for (const session of sessions) await session.close()
    }
  })
})
