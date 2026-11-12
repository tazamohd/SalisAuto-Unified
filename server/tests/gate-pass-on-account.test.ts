/** Released on account (finance F1-07, D1).
 *
 *  With `workshop.gatePassRequiresPayment` on (D-221), a corporate, insurer or
 *  fleet customer takes its vehicle while its invoice is open on its
 *  receivable — as long as what is open stays within its credit limit:
 *
 *   - no limit: the pass is issued with the invoice unpaid, and the invoice
 *     reads `onAccount: true`;
 *   - open above the limit: refused (422) in both languages, naming both
 *     figures; a payment registered on account brings it back within the
 *     limit and the pass is issued;
 *   - an invoice of the card billed to nobody is not on the partner's
 *     receivable, so the vehicle waits for its payment;
 *   - an individual customer still waits for the payment.
 *
 *  Cards are inserted at `delivery` as the database owner, as
 *  `gate-pass-payment.test.ts` does; the delivery walk is not this suite's
 *  subject.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { ulid } from 'ulid'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let admin: ReturnType<typeof postgres>
let owner: string
let advisor: string
let accountant: string

const API = '/api/v1'
/** SAR 400 + 15% VAT: 46,000 halalas open on the receivable. */
const LINE = { description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas: 40_000 }
const GROSS = 46_000

function send(method: 'GET' | 'POST' | 'PATCH', url: string, token: string, body?: unknown, headers: Record<string, string> = {}) {
  return harness.app.inject({
    method,
    url: `${API}${url}`,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers,
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const RUN = String(Date.now() % 100_000).padStart(5, '0')
let phones = 0
const nextPhone = () => `+9664${RUN}${String(++phones).padStart(3, '0')}`

interface Card {
  jobId: string
  customerId: string
  customerName: string
  partnerId: string
}

/** A customer of the given kind (its partner patched), and a job card at `delivery`. */
async function cardAtDelivery(partner: Record<string, unknown>, branchId: string = SEED.mainBranchId): Promise<Card> {
  const customerId = ulid()
  const jobId = ulid()
  const customerName = `On account ${customerId.slice(-6)}`
  await admin`
    insert into customers (id, org_id, branch_id, name, phone)
    values (${customerId}, ${SEED.orgId}, ${branchId}, ${customerName}, ${nextPhone()})
  `
  await admin`
    insert into job_cards (id, org_id, branch_id, code, customer_id, customer_name, vehicle_label, service, status, stage)
    values (${jobId}, ${SEED.orgId}, ${branchId}, ${`OA${jobId.slice(-6)}`}, ${customerId}, ${customerName}, 'Toyota Hilux', 'repair', 'completed', 'delivery')
  `
  const [row] = await admin<{ id: string }[]>`select id from partners where customer_id = ${customerId}`
  expect(row, 'partner').toBeDefined()
  if (Object.keys(partner).length) {
    const patched = await send('PATCH', `/partners/${row!.id}`, owner, partner)
    expect(patched.statusCode, patched.body).toBe(200)
  }
  return { jobId, customerId, customerName, partnerId: row!.id }
}

/** The card's invoice, billed to its customer unless `billed` is false. */
async function issuedInvoiceFor(card: Card, billed = true): Promise<string> {
  const created = await send('POST', '/invoices', owner, {
    jobCardId: card.jobId,
    ...(billed ? { customerId: card.customerId } : {}),
    customerName: card.customerName,
    dueDate: '2026-12-31',
    lines: [LINE],
  })
  expect(created.statusCode, created.body).toBe(201)
  const invoiceId = (created.json() as { _id: string })._id
  const issued = await send('POST', `/invoices/${invoiceId}/issue`, owner)
  expect(issued.statusCode, issued.body).toBe(200)
  return invoiceId
}

const issuePass = (jobId: string) => send('POST', `/job-cards/${jobId}/gate-pass`, advisor, {})

beforeAll(async () => {
  harness = await startHarness()
  admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
  owner = await harness.token('owner')
  advisor = await harness.token('advisor')
  accountant = await harness.token('accountant')
}, 120_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await harness?.close()
})

describe('the gate pass on account (D1)', () => {
  it('releases a corporate customer’s vehicle with the invoice open, and the invoice reads on account', async () => {
    const card = await cardAtDelivery({ customerKind: 'corporate' })
    const invoiceId = await issuedInvoiceFor(card)

    const pass = await issuePass(card.jobId)
    expect(pass.statusCode, pass.body).toBe(201)

    const invoice = await send('GET', `/invoices/${invoiceId}`, owner)
    expect(invoice.statusCode, invoice.body).toBe(200)
    expect((invoice.json() as { onAccount: boolean }).onAccount).toBe(true)
  })

  it('refuses above the credit limit in both languages, and a payment on account brings it back within', async () => {
    const card = await cardAtDelivery({ customerKind: 'fleet', creditLimitHalalas: 30_000 })
    await issuedInvoiceFor(card)

    const refused = await issuePass(card.jobId)
    expect(refused.statusCode, refused.body).toBe(422)
    const error = refused.json().error as { field: string; messages: { en: string; ar: string } }
    expect(error.field).toBe('gatePassRequiresPayment')
    expect(error.messages.en).toContain('SAR 460.00')
    expect(error.messages.en).toContain('SAR 300.00')
    expect(error.messages.ar).toContain('460.00')

    const paid = await send(
      'POST',
      '/accounting/payments',
      accountant,
      { paymentType: 'inbound', partnerId: card.partnerId, amountHalalas: GROSS - 25_000, method: 'Cash' },
      { 'idempotency-key': `oa-${card.jobId}` },
    )
    expect(paid.statusCode, paid.body).toBe(201)

    const pass = await issuePass(card.jobId)
    expect(pass.statusCode, pass.body).toBe(201)
  })

  it('keeps a corporate vehicle waiting for an invoice of the card billed to nobody', async () => {
    const card = await cardAtDelivery({ customerKind: 'corporate' })
    await issuedInvoiceFor(card, false)
    const refused = await issuePass(card.jobId)
    expect(refused.statusCode, refused.body).toBe(422)
    expect(refused.json().error.messages.en).toContain('not paid in full')
  })

  it('keeps an individual customer waiting for the payment', async () => {
    const card = await cardAtDelivery({})
    const invoiceId = await issuedInvoiceFor(card)
    const refused = await issuePass(card.jobId)
    expect(refused.statusCode, refused.body).toBe(422)
    expect(refused.json().error.messages.en).toContain('not paid in full')
    expect(((await send('GET', `/invoices/${invoiceId}`, owner)).json() as { onAccount: boolean }).onAccount).toBe(false)
  })

  it('counts what is open in every branch against the limit, whatever branch the advisor works in', async () => {
    /* The card and its invoice (SAR 460) are in the Jeddah branch; a second
     * SAR 460 invoice of the same partner sits in the main branch. Together
     * they pass the SAR 600 limit, though the Jeddah advisor sees only one. */
    const card = await cardAtDelivery({ customerKind: 'corporate', creditLimitHalalas: 60_000 }, SEED.secondBranchId)
    const jeddahOwner = await harness.token('owner', { branchId: SEED.secondBranchId })
    const mainInvoice = await send('POST', '/invoices', owner, {
      customerId: card.customerId,
      customerName: card.customerName,
      dueDate: '2026-12-31',
      lines: [LINE],
    })
    expect(mainInvoice.statusCode, mainInvoice.body).toBe(201)
    const issuedMain = await send('POST', `/invoices/${(mainInvoice.json() as { _id: string })._id}/issue`, owner)
    expect(issuedMain.statusCode, issuedMain.body).toBe(200)
    const created = await send('POST', '/invoices', jeddahOwner, {
      jobCardId: card.jobId,
      customerId: card.customerId,
      customerName: card.customerName,
      dueDate: '2026-12-31',
      lines: [LINE],
    })
    expect(created.statusCode, created.body).toBe(201)
    const issued = await send('POST', `/invoices/${(created.json() as { _id: string })._id}/issue`, jeddahOwner)
    expect(issued.statusCode, issued.body).toBe(200)

    const jeddahAdvisor = await harness.token('advisor', { branchId: SEED.secondBranchId })
    const refused = await send('POST', `/job-cards/${card.jobId}/gate-pass`, jeddahAdvisor, {})
    expect(refused.statusCode, refused.body).toBe(422)
    expect(refused.json().error.messages.en).toContain('SAR 920.00')
    expect(refused.json().error.messages.en).toContain('SAR 600.00')
  })
})
