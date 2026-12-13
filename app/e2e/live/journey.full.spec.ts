/** Live lane: ONE car, the whole journey, every gate on.
 *
 *  customer → vehicle → job card → check-in → inspection → estimate →
 *  customer approval → repair → QC → delivery → invoice → tax invoice →
 *  payment → gate pass.
 *
 *  This is `journey.full.spec.ts` — the Phase 1 acceptance walk. It differs
 *  from `workshop-full-flow.spec.ts` (the longer, adversarial choreography —
 *  refused gates, supervisor review, second languages) by staying on the
 *  golden path and by driving the pieces Phase 1 built or fixed through the
 *  UI that ships them:
 *
 *    the receptionist completes check-in        (their own transition, P1-5)
 *    the estimate is priced in the draft line  editor — labour typed, a part
 *    picked from inventory with its stock       (P1-1)
 *    the customer approves IN THE SHOP, by SMS  one-time code on the counter
 *    tablet's preview page — the same page the  approval link opens, reached
 *    by the button that now carries the estimate (P1-2)
 *    the invoice is raised from the job card,   its lines pulled from the
 *    approved estimate, and issued as the tax   invoice (P0-3)
 *    payment is recorded in full, and only then the gate pass (D-221).
 *
 *  Setup (the customer, their registered car, the card) goes through the API
 *  like every live spec's setup — the journey under test starts at check-in.
 */
import { readFileSync, statSync } from 'node:fs'
import type { APIRequestContext, Browser, Page } from '@playwright/test'
import { DEMO_PASSWORD } from '../../../packages/contract/src/demo'
import { apiCreateCustomer, apiCreateJob, apiToken, expect, freshEnglishPage, test, uniq, uniquePhone } from './fixtures'
import { INSPECTION_POINT_COUNT } from '../../src/screens/workshop/WorkshopInspection'

const ADVISOR = 'advisor@salisauto.sa'
const MANAGER = 'manager@salisauto.sa'
const TECHNICIAN = 'tech@salisauto.sa'
const ACCOUNTANT = 'finance@salisauto.sa'
const QC = 'qc@salisauto.sa'
const FRONTDESK = 'frontdesk@salisauto.sa'
const TECHNICIAN_NAME = 'Saeed Al-Zahrani'

interface Session {
  page: Page
  close: () => Promise<void>
}

/** One browser context per role — no token or cache crosses between them. */
async function signedInAs(browser: Browser, baseURL: string, email: string, landing?: RegExp): Promise<Session> {
  const { context, page } = await freshEnglishPage(browser, baseURL)
  await page.goto('/login')
  await page.locator('#email').fill(email)
  await page.locator('#pw').fill(DEMO_PASSWORD)
  await page.getByRole('button', { name: 'Sign In', exact: true }).click()
  await expect(page).toHaveURL(landing ?? /\/dashboard/)
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          localStorage.getItem('salis-refresh') ??
          (localStorage.getItem('salis-refresh-mode') === 'cookie' ? 'cookie' : null),
      ),
    )
    .not.toBeNull()
  return { page, close: () => context.close() }
}

/** The stage as the server holds it. */
async function serverStage(request: APIRequestContext, token: string, code: string): Promise<string> {
  const res = await request.get(`/api/v1/jobs/${encodeURIComponent(code)}`, {
    headers: { authorization: `Bearer ${token}` },
  })
  expect(res.status(), `read job card ${code}`).toBe(200)
  return ((await res.json()) as { stage: string }).stage
}

/** Polls, because every caller asserts the stage straight after the click that
 *  causes it. The screen navigates as soon as the transition is *accepted*, so
 *  a single read can beat the write and see the stage the card is leaving —
 *  which is how this read saw `repair` on a card that reached `qc`
 *  milliseconds later. `workshop-full-flow`'s `expectCardAt` never showed this
 *  because it asserts a screenful of UI before its one read. */
async function expectStage(request: APIRequestContext, token: string, code: string, stage: string): Promise<void> {
  await expect
    .poll(() => serverStage(request, token, code), { message: `the server stage of ${code}` })
    .toBe(stage)
}

/** The six-digit code the API logged for this phone after `offset` bytes. */
async function smsCodeFromApiLog(logPath: string, offset: number, phone: string): Promise<string> {
  const digits = phone.replace(/\D/g, '').slice(-8)
  let code: string | undefined
  await expect
    .poll(
      () => {
        const written = readFileSync(logPath, 'utf8').slice(offset)
        const sent = [...written.matchAll(/code (\d{6}) for sms:(.+?) was written/g)].filter((match) =>
          match[2]!.replace(/\D/g, '').endsWith(digits),
        )
        code = sent.at(-1)?.[1]
        return code
      },
      { message: `the API log carries the code sent to …${digits}`, timeout: 15_000 },
    )
    .toMatch(/^\d{6}$/)
  return code!
}

/** One check's Pass / Fail / N/A group on the inspection board. */

test.describe('Live API — journey.full: one car, the whole journey', () => {
  test('check-in to gate pass through every stage screen', async ({ page, browser, baseURL }, testInfo) => {
    /* The whole journey, end to end: check-in, inspection, estimate, repair,
     * QC, delivery and the invoice, with a sign-in per role and a server
     * round trip for each stage change. It makes two hundred-odd requests,
     * and eight minutes was not enough for it — the run reached the invoice
     * stage and was cut off there, on CI and on a developer machine alike.
     * The CI job itself allows twenty-five minutes, so the budget here is
     * raised to match it: the journey is the point of this lane and a budget
     * that cuts it off mid-way measures the machine, not the product. */
    test.setTimeout(20 * 60_000)
    const logPath = process.env.LIVE_API_LOG
    expect(logPath, 'LIVE_API_LOG — the customer’s SMS code is read from the API log').toBeTruthy()

    const stamp = uniq(testInfo)
    const customerName = `Journey Full ${stamp}`
    const phone = uniquePhone(stamp)
    const plate = `JF ${stamp.slice(-6)}`
    const model = `JF${stamp.slice(-6)}`
    const vehicleLabel = `Toyota Camry ${model} 2024`

    /* ---- Setup through the API: the customer, their registered car, the card. */
    const advisorToken = await apiToken(page.request, ADVISOR)
    const managerToken = await apiToken(page.request, MANAGER)
    const customer = await apiCreateCustomer(page.request, advisorToken, { name: customerName, phone })
    const vehicle = await page.request.post('/api/v1/vehicles', {
      headers: { authorization: `Bearer ${advisorToken}` },
      data: { plate, makeModel: 'Toyota Camry 2024', customerId: customer._id, mileageKm: 48000 },
    })
    expect(vehicle.status(), `setup vehicle: ${await vehicle.text()}`).toBe(201)
    const job = await apiCreateJob(page.request, advisorToken, {
      customerName,
      vehicleLabel,
      /* Linked, not just named: the customer approves with a one-time code
       * sent to the phone on their `customers` row (P1-2). */
      customerId: customer._id,
    })
    const code = job.id

    const sessions: Session[] = []
    const as = async (email: string, landing?: RegExp) => {
      const session = await signedInAs(browser, baseURL!, email, landing)
      sessions.push(session)
      return session.page
    }

    try {
      /* ---- Reception completes the check-in it opened (P1-5): the move is
       *      the front desk's own, `jobcards:c` carrying checkin → inspection. */
      const frontdesk = await as(FRONTDESK)
      await frontdesk.goto(`/workshop-check-in?id=${encodeURIComponent(code)}`)
      await frontdesk.locator('#odometer').fill('48213')
      await frontdesk.getByRole('radio', { name: '1/2' }).click()
      await frontdesk.getByRole('button', { name: 'Complete Check-In' }).click()
      await expect(frontdesk).toHaveURL(/\/workshop-inspection\?id=/)
      await expectStage(frontdesk.request, managerToken, code, 'inspection')

      /* ---- Advisor: the inspection, all checks passing. */
      const advisor = await as(ADVISOR)
      await advisor.goto(`/workshop-inspection?id=${encodeURIComponent(code)}`)
      const groups = advisor.getByRole('radiogroup')
      /* One radiogroup per inspection point, and the count is the checklist's
       * own — «Coolant» was on the checklist twice and is now asked once, so
       * there are twenty-one points and not twenty-two.
       *
       * The number is read from the screen's checklist definition rather than
       * counted off the page: the live lane renders the cards once the job
       * card has loaded, so counting them and then asserting the page has
       * that many is circular, and it fails against a lane that is slower to
       * answer than the assertion. */
      const points = INSPECTION_POINT_COUNT
      await expect(groups).toHaveCount(points)
      for (let index = 0; index < points; index += 1) {
        const pass = groups.nth(index).getByRole('radio', { name: 'Pass', exact: true })
        if ((await pass.getAttribute('aria-checked')) !== 'true') await pass.click()
      }
      await expect(advisor.getByText(`${points}/${points} checks recorded`)).toBeVisible()
      await advisor.getByRole('button', { name: 'Submit Inspection' }).click()
      await expect(advisor).toHaveURL(/\/workshop-estimate\?id=/)
      await expectStage(advisor.request, managerToken, code, 'estimate')

      /* ---- The estimate: one line at the counter creates it, then the DRAFT
       *      line editor prices the whole job — a labour line typed, a part
       *      picked from inventory with name, price and stock (P1-1). The
       *      server re-prices: 400 + 150 + 310 = 860 SAR + 15% VAT = 989.00. */
      await advisor.getByRole('textbox', { name: 'Description' }).fill('Brake pads')
      await advisor.getByRole('combobox', { name: 'Type' }).selectOption('part')
      await advisor.getByRole('textbox', { name: 'Quantity' }).fill('1')
      await advisor.getByRole('textbox', { name: 'Unit price (SAR, before VAT)' }).fill('400')
      await advisor.getByRole('button', { name: 'Create estimate' }).click()
      await expect(advisor.getByText('Edit draft lines')).toBeVisible()

      await advisor.getByRole('button', { name: 'Add labour line' }).click()
      const descriptions = advisor.getByLabel('Description')
      await descriptions.nth(1).fill('Fitting — 1h')
      await advisor.getByLabel('Hours').nth(0).fill('1')
      await advisor.getByLabel('Rate (SAR)').nth(0).fill('150')

      await advisor.getByRole('button', { name: 'Add part line' }).click()
      const partSelect = advisor.getByLabel('From inventory').last()
      const stockedPart = partSelect.locator('option', { hasText: 'Brake Pads (Front)' })
      await expect(stockedPart).toHaveCount(1)
      await partSelect.selectOption((await stockedPart.getAttribute('value'))!)
      await advisor.getByRole('button', { name: 'Save lines' }).click()
      await expect(advisor.getByRole('status').filter({ hasText: 'Lines saved' })).toBeVisible()
      await expect(advisor.getByText('989.00 SAR')).toBeVisible()

      /* ---- Sent to the customer: issuing the approval link marks the
       *      estimate sent (SAL-11), and the link is one screen away. */
      await advisor.getByRole('combobox', { name: 'Send by' }).selectOption('sms')
      await advisor.getByRole('button', { name: 'Send approval link' }).click()
      const linkField = advisor.getByRole('textbox', { name: 'Approval link' })
      await expect(linkField).toHaveValue(/token=/)

      /* ---- The customer approves IN THE SHOP, on the counter tablet: the
       *      preview button opens the very page the link opens — with THIS
       *      estimate attached (P1-2) — and the customer proves identity with
       *      the SMS code to their own phone. */
      await advisor.getByRole('button', { name: 'Preview Customer Approval' }).click()
      await expect(advisor).toHaveURL(/\/customer-approval\?estimate=/)
      await expect(advisor.getByText('989.00 SAR')).toBeVisible()
      await expect(advisor.getByText('No estimate attached')).toHaveCount(0)
      const logOffset = statSync(logPath!).size
      await advisor.getByRole('button', { name: 'Send one-time code' }).click()
      await expect(advisor.getByRole('textbox', { name: 'One-time code' })).toBeVisible()
      const smsCode = await smsCodeFromApiLog(logPath!, logOffset, phone)
      await advisor.getByRole('textbox', { name: 'One-time code' }).fill(smsCode)
      await advisor.getByRole('button', { name: 'Verify code' }).click()
      /* The proven code signs nothing by itself (CustomerApproval.tsx, the
       * `otp.kind === 'codeVerified'` branch): the customer now captures a
       * signature — typed here, with the consent tick — and approves. */
      await expect(advisor.getByText('Code confirmed. Add your signature, then approve.')).toBeVisible()
      await advisor.getByRole('tab', { name: 'Type' }).click()
      await advisor.getByRole('textbox', { name: 'Full name' }).fill(customerName)
      await advisor.getByLabel('I confirm my typed name is my legally binding signature.').check()
      await advisor.getByRole('button', { name: 'Approve and sign' }).click()
      /* The signed state reads «Signed and authorised» — not «Verified». */
      await expect(advisor.getByText('Signed and authorised')).toBeVisible()

      /* ---- Manager: the shop's approval; the card moves to repair by itself. */
      const manager = await as(MANAGER)
      await manager.goto(`/workshop-estimate?id=${encodeURIComponent(code)}`)
      await expect(manager.getByText(/Signed ·/)).toBeVisible()
      await manager.getByRole('button', { name: 'Approve Estimate' }).click()
      await expect(manager).toHaveURL(/\/job-card-detail\?id=/)
      await expectStage(manager.request, managerToken, code, 'repair')

      /* ---- The bay: assign the seeded technician from the card. */
      await manager.getByRole('textbox', { name: 'Find a technician' }).fill('Saeed')
      const picker = manager.getByRole('combobox', { name: 'Technician', exact: true })
      const saeedOption = picker.locator('option', { hasText: TECHNICIAN_NAME })
      await expect(saeedOption).toHaveCount(1)
      await picker.selectOption((await saeedOption.getAttribute('value'))!)
      await manager.getByRole('button', { name: 'Assign', exact: true }).click()
      await expect(manager.getByText(new RegExp(`Offered to ${TECHNICIAN_NAME}`))).toBeVisible()

      /* ---- Technician: every approved line done, then over to QC. */
      const technician = await as(TECHNICIAN, /\/technician-portal$/)
      await technician.goto(`/technician-portal/job-detail?id=${encodeURIComponent(code)}`)
      const lines = technician.getByRole('checkbox')
      await expect(lines).toHaveCount(3)
      for (let index = 0; index < 3; index += 1) {
        await lines.nth(index).click()
        await expect(lines.nth(index)).toBeChecked()
      }
      await technician.getByRole('button', { name: 'Mark Repair Complete' }).click()
      await expectStage(manager.request, managerToken, code, 'qc')

      /* ---- QC: the six items, by the QC inspector. */
      const qc = await as(QC)
      await qc.goto(`/workshop-qc?id=${encodeURIComponent(code)}`)
      for (const check of ['Repair Verified', 'Fluids Topped', 'Test Drive', 'Cleaned', 'Final Inspection', 'Documents Ready']) {
        const ok = qc.getByRole('radiogroup', { name: check, exact: true }).getByRole('radio', { name: /^OK\b/ })
        await ok.click()
        await expect(ok).toHaveAttribute('aria-checked', 'true')
      }
      await expect(qc.getByText('6/6', { exact: true })).toBeVisible()
      await qc.getByRole('button', { name: 'Approve QC' }).click()
      await expectStage(qc.request, managerToken, code, 'delivery')

      /* ---- The invoice, raised FROM the job card (P0-3): the draft starts
       *      as the approved estimate's lines — the customer is billed the
       *      work they approved — and «Send Invoice» issues the tax invoice,
       *      which moves the card to invoiced by itself. */
      const accountant = await as(ACCOUNTANT)
      await accountant.goto(`/job-card-detail?id=${encodeURIComponent(code)}`)
      await accountant.getByRole('button', { name: 'Create invoice' }).click()
      await expect(accountant).toHaveURL(new RegExp(`/invoice-create\\?job=${code}`))
      await expect(accountant.getByText('Lines pulled from the approved estimate')).toBeVisible()
      /* The pulled lines are on the wire as the estimate priced them: the
       * provisional summary carries the same figure the estimate carried. */
      await expect(accountant.getByText('989.00 SAR').first()).toBeVisible()
      await accountant.getByRole('button', { name: 'Send Invoice' }).click()
      await expect(accountant).toHaveURL(/\/invoice-detail\?id=INV-/)
      const invoiceCode = new URL(accountant.url()).searchParams.get('id')!
      await expectStage(accountant.request, managerToken, code, 'invoiced')
      const invoiceRes = await accountant.request.get(`/api/v1/invoices/${encodeURIComponent(invoiceCode)}`, {
        headers: { authorization: `Bearer ${managerToken}` },
      })
      expect(invoiceRes.status(), `read invoice ${invoiceCode}`).toBe(200)
      const invoice = (await invoiceRes.json()) as { totalHalalas: number; status: string }
      expect(invoice.totalHalalas).toBe(98_900)
      /* Issuing moves a simplified (customer) invoice from draft to `unpaid`;
       * the contract has no `issued` invoice status. */
      expect(invoice.status).toBe('unpaid')

      /* ---- Payment, in full, at the invoice's own desk. */
      await accountant.getByRole('button', { name: 'Record payment' }).click()
      await expect(accountant).toHaveURL(/\/invoice-payment\?id=/)
      await accountant.locator('[name=amount]').fill((invoice.totalHalalas / 100).toFixed(2))
      await accountant.locator('[name=method]').selectOption('Cash')
      await accountant.getByRole('button', { name: 'Record payment' }).click()
      await expect(accountant.locator('#main-content').getByRole('status')).toContainText('Payment recorded')

      /* ---- Paid in full: the gate pass (D-221 held it until now). */
      const advisorAgain = advisor
      await advisorAgain.goto(`/workshop-delivery?id=${encodeURIComponent(code)}`)
      await advisorAgain.getByRole('button', { name: 'Issue Gate Pass' }).click()
      await expect(advisorAgain.getByRole('status').filter({ hasText: 'Gate pass issued' })).toBeVisible()
      await expect(advisorAgain.getByText('Show this code to the guard at the gate.')).toBeVisible()

      /* The server's own record of the whole journey: paid and invoiced, the
       * card one signature away from closed. */
      const paid = await advisorAgain.request.get(`/api/v1/invoices/${encodeURIComponent(invoiceCode)}`, {
        headers: { authorization: `Bearer ${managerToken}` },
      })
      expect(((await paid.json()) as { status: string; balanceHalalas: number }).status).toBe('paid')
      await expectStage(advisorAgain.request, managerToken, code, 'invoiced')
    } finally {
      for (const session of sessions) await session.close()
    }
  })
})
