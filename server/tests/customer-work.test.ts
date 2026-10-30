/** The customer's work cards (Phase 7, customer side): `GET /customer-app/work`,
 *  `POST /customer-app/work/:id/approval-link` and
 *  `POST /customer-app/invoices/:id/pay-online`.
 *
 *  Two customers of one workshop are played off against each other, because a
 *  different tenant is already covered by `isolation.test.ts`. Each isolation
 *  claim is made at the HTTP boundary; the rows are inserted on the auth plane
 *  so the test, not a route, decides what exists.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { CustomerGatePassResponse, CustomerWorkResponse } from '@salis/contract'
import { ONLINE_PAYMENT_NOT_CONFIGURED_MESSAGE } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { customers, estimates, gatePasses, invoices, jobCards, users } from '../src/db/schema'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let admin: DbHandle

const ahmed = { customerId: '', userId: '', estimateJob: '', estimateId: '', owingJob: '', owingInvoice: '', pickupJob: '', paidInvoice: '' }
const fatima = { customerId: '', userId: '', job: '', invoice: '', passCode: '' }

const plane = <T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> => withAuthPlane(admin.db, fn)

async function customerIdNamed(name: string): Promise<string> {
  const [row] = await plane((tx) => tx.select({ id: customers.id }).from(customers).where(eq(customers.name, name)).limit(1))
  if (!row) throw new Error(`no seeded customer ${name}`)
  return row.id
}

async function job(customerId: string, name: string, code: string, stage: string): Promise<string> {
  const id = ulid()
  await plane((tx) =>
    tx.insert(jobCards).values({
      id,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      code,
      customerId,
      customerName: name,
      vehicleLabel: 'Toyota Camry 2022',
      service: 'maintenance',
      status: 'in_progress',
      stage,
    }),
  )
  return id
}

async function invoice(customerId: string, jobCardId: string, code: string, totalHalalas: number, paidHalalas: number): Promise<string> {
  const id = ulid()
  await plane((tx) =>
    tx.insert(invoices).values({
      id,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      code,
      customerId,
      customerName: 'Test Customer',
      dueDate: '2026-12-31',
      jobCardId,
      /* An issued invoice: D-221's settlement count only sees issued ones. */
      issuedAt: new Date(),
      status: paidHalalas >= totalHalalas ? 'paid' : paidHalalas > 0 ? 'partial' : 'unpaid',
      subtotalHalalas: totalHalalas,
      totalHalalas,
      paidHalalas,
    }),
  )
  return id
}

async function pass(jobCardId: string, code: string, expiresAt: Date): Promise<void> {
  await plane((tx) =>
    tx.insert(gatePasses).values({
      id: ulid(),
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      jobCardId,
      code,
      status: 'issued',
      expiresAt,
    }),
  )
}

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  ahmed.customerId = await customerIdNamed('Ahmed Al-Rashid')
  fatima.customerId = await customerIdNamed('Fatima Al-Zahrani')
  const [login] = await plane((tx) => tx.select({ id: users.id }).from(users).where(eq(users.email, 'ahmed@example.sa')).limit(1))
  ahmed.userId = login!.id
  fatima.userId = ulid()
  await plane((tx) =>
    tx.insert(users).values({
      id: fatima.userId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      email: 'fatima.work@example.sa',
      name: 'Fatima Al-Zahrani',
      role: 'customer',
      customerId: fatima.customerId,
    }),
  )

  /* Ahmed: one job awaiting his approval, one delivered but unpaid, one
   * delivered, paid, with a spendable pass. */
  ahmed.estimateJob = await job(ahmed.customerId, 'Ahmed Al-Rashid', 'P7-A-EST', 'estimate')
  ahmed.estimateId = ulid()
  await plane((tx) =>
    tx.insert(estimates).values({
      id: ahmed.estimateId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      code: 'P7-EST-1',
      jobCardId: ahmed.estimateJob,
      customerId: ahmed.customerId,
      customerName: 'Ahmed Al-Rashid',
      vehicleLabel: 'Toyota Camry 2022',
      subtotalHalalas: 100_000,
      taxHalalas: 15_000,
      totalHalalas: 115_000,
      status: 'sent',
      submittedBy: SEED.systemUserId,
    }),
  )
  const advisor = await harness.token('advisor')
  const issued = await harness.app.inject({
    method: 'POST',
    url: `/api/v1/estimates/${ahmed.estimateId}/issue-approval-link`,
    headers: { authorization: `Bearer ${advisor}` },
  })
  if (issued.statusCode !== 201) throw new Error(`could not issue the link: ${issued.body}`)

  ahmed.owingJob = await job(ahmed.customerId, 'Ahmed Al-Rashid', 'P7-A-OWE', 'delivery')
  ahmed.owingInvoice = await invoice(ahmed.customerId, ahmed.owingJob, 'P7-INV-A1', 20_000, 5_000)
  ahmed.pickupJob = await job(ahmed.customerId, 'Ahmed Al-Rashid', 'P7-A-PICK', 'invoiced')
  ahmed.paidInvoice = await invoice(ahmed.customerId, ahmed.pickupJob, 'P7-INV-A2', 30_000, 30_000)
  await pass(ahmed.pickupJob, 'AHMEDPASS1', new Date(Date.now() + 3_600_000))

  fatima.passCode = 'FATIMAPASS'
  fatima.job = await job(fatima.customerId, 'Fatima Al-Zahrani', 'P7-F-PICK', 'invoiced')
  fatima.invoice = await invoice(fatima.customerId, fatima.job, 'P7-INV-F1', 40_000, 40_000)
  await pass(fatima.job, fatima.passCode, new Date(Date.now() + 3_600_000))
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

function call(method: 'GET' | 'POST', url: string, bearer: string) {
  return harness.app.inject({ method, url: `/api/v1${url}`, headers: { authorization: `Bearer ${bearer}` } })
}
const asAhmed = () => harness.token('customer', { customerId: ahmed.customerId, sub: ahmed.userId, name: 'Ahmed Al-Rashid' })
const asFatima = () => harness.token('customer', { customerId: fatima.customerId, sub: fatima.userId, name: 'Fatima Al-Zahrani' })

describe('GET /customer-app/work', () => {
  it('shows the approval card, the owing job and the pickup code to the customer who owns them', async () => {
    const res = await call('GET', '/customer-app/work', await asAhmed())
    expect(res.statusCode, res.body).toBe(200)
    const { cards } = res.json() as CustomerWorkResponse
    const byCode = new Map(cards.map((c) => [c.code, c]))

    const estimateCard = byCode.get('P7-A-EST')!
    expect(estimateCard.approval?.estimateCode).toBe('P7-EST-1')
    expect(estimateCard.pickup.state).toBe('not_applicable')

    const owing = byCode.get('P7-A-OWE')!
    expect(owing.approval).toBeNull()
    expect(owing.pickup).toMatchObject({ state: 'not_issued', reason: 'awaiting_payment', code: null })
    expect(owing.invoices).toEqual([
      expect.objectContaining({ id: ahmed.owingInvoice, totalHalalas: 20_000, paidHalalas: 5_000, balanceHalalas: 15_000 }),
    ])

    const pickup = byCode.get('P7-A-PICK')!
    expect(pickup.pickup).toMatchObject({ state: 'issued', code: 'AHMEDPASS1' })
    expect(pickup.invoices[0]).toMatchObject({ balanceHalalas: 0 })
  })

  it('never shows another customer of the same workshop their cards, pass codes or invoices', async () => {
    const res = await call('GET', '/customer-app/work', await asAhmed())
    expect(res.body).not.toContain('FATIMAPASS')
    expect(res.body).not.toContain('P7-F-PICK')
    expect(res.body).not.toContain('P7-INV-F1')

    const hers = await call('GET', '/customer-app/work', await asFatima())
    const { cards } = hers.json() as CustomerWorkResponse
    expect(cards.map((c) => c.code)).toContain('P7-F-PICK')
    expect(cards.some((c) => c.code.startsWith('P7-A-'))).toBe(false)
    expect(cards.find((c) => c.code === 'P7-F-PICK')!.pickup.code).toBe('FATIMAPASS')
    expect(hers.body).not.toContain('AHMEDPASS1')
  })

  it('says an expired pass is expired and serves no code', async () => {
    const expiredJob = await job(fatima.customerId, 'Fatima Al-Zahrani', 'P7-F-OLD', 'delivery')
    await pass(expiredJob, 'OLDPASS001', new Date(Date.now() - 60_000))
    const res = await call('GET', '/customer-app/work', await asFatima())
    const card = (res.json() as CustomerWorkResponse).cards.find((c) => c.code === 'P7-F-OLD')!
    expect(card.pickup).toMatchObject({ state: 'expired', code: null })
    expect(res.body).not.toContain('OLDPASS001')
  })

  it('agrees with the portal gate-pass endpoint on the pass and its state for the same card', async () => {
    const token = await asAhmed()
    const { cards } = (await call('GET', '/customer-app/work', token)).json() as CustomerWorkResponse
    const fatimaToken = await asFatima()
    const hers = (await call('GET', '/customer-app/work', fatimaToken)).json() as CustomerWorkResponse
    const expect_ = [
      { token, card: cards.find((c) => c.code === 'P7-A-PICK')! },
      { token, card: cards.find((c) => c.code === 'P7-A-OWE')! },
      { token: fatimaToken, card: hers.cards.find((c) => c.code === 'P7-F-OLD')! },
    ]
    for (const { token: bearer, card } of expect_) {
      const res = await call('GET', `/portal/customer/job-cards/${card.jobCardId}/gate-pass`, bearer)
      expect(res.statusCode, res.body).toBe(200)
      const { pass } = res.json() as CustomerGatePassResponse
      if (!pass) {
        expect(card.pickup.state).toBe('not_issued')
        continue
      }
      const state = pass.status === 'used' ? 'used' : pass.expired ? 'expired' : 'issued'
      expect(card.pickup.state).toBe(state)
      expect(card.pickup.code).toBe(state === 'issued' ? pass.code : null)
      expect(card.pickup.expiresAt === null ? null : new Date(card.pickup.expiresAt).getTime()).toBe(
        state === 'used' ? null : new Date(pass.expiresAt).getTime(),
      )
    }
    expect(expect_.map((e) => e.card.pickup.state)).toEqual(['issued', 'not_issued', 'expired'])
  })

  it('refuses staff with 403 instead of serving every customer', async () => {
    const res = await call('GET', '/customer-app/work', await harness.token('advisor'))
    expect(res.statusCode).toBe(403)
  })
})

describe('POST /customer-app/work/:id/approval-link', () => {
  it('mints a link the public approval page accepts, for the customer\'s own estimate', async () => {
    const res = await call('POST', `/customer-app/work/${ahmed.estimateJob}/approval-link`, await asAhmed())
    expect(res.statusCode, res.body).toBe(201)
    const body = res.json() as { path: string; expiresAt: string }
    expect(body.path.startsWith('/estimate-approval?token=')).toBe(true)
    const token = new URL(body.path, 'http://x').searchParams.get('token')!
    const page = await harness.app.inject({ method: 'GET', url: `/api/v1/public/estimates/${encodeURIComponent(token)}` })
    expect(page.statusCode, page.body).toBe(200)
  })

  it('answers 404 for another customer\'s job and 409 when nothing awaits approval', async () => {
    expect((await call('POST', `/customer-app/work/${ahmed.estimateJob}/approval-link`, await asFatima())).statusCode).toBe(404)
    expect((await call('POST', `/customer-app/work/${ahmed.owingJob}/approval-link`, await asAhmed())).statusCode).toBe(409)
  })
})

describe('POST /customer-app/invoices/:id/pay-online', () => {
  it('refuses with the localized not-configured message and takes no payment', async () => {
    const res = await call('POST', `/customer-app/invoices/${ahmed.owingInvoice}/pay-online`, await asAhmed())
    expect(res.statusCode, res.body).toBe(503)
    const body = res.json() as { error: { code: string; messages?: { en: string; ar: string } } }
    expect(body.error.code).toBe('external_dependency_unavailable')
    expect(body.error.messages).toEqual(ONLINE_PAYMENT_NOT_CONFIGURED_MESSAGE)
    const [row] = await plane((tx) => tx.select({ paid: invoices.paidHalalas }).from(invoices).where(eq(invoices.id, ahmed.owingInvoice)))
    expect(row!.paid).toBe(5_000)
  })

  it('is a 404 for another customer\'s invoice and a 409 for a settled one', async () => {
    expect((await call('POST', `/customer-app/invoices/${fatima.invoice}/pay-online`, await asAhmed())).statusCode).toBe(404)
    expect((await call('POST', `/customer-app/invoices/${ahmed.paidInvoice}/pay-online`, await asAhmed())).statusCode).toBe(409)
  })

  it('refuses staff with 403', async () => {
    expect((await call('POST', `/customer-app/invoices/${ahmed.owingInvoice}/pay-online`, await harness.token('advisor'))).statusCode).toBe(403)
  })
})
