/** Workshop flow phase 6: the gate pass waits for the money, a manager can
 *  close a card by hand, and closing writes the vehicle's last service.
 *
 *  - D-221 (`workshop.gatePassRequiresPayment`, on when unset): no pass while
 *    the card has no issued invoice or one of them is unpaid; switched off,
 *    the pass is released on account.
 *  - Closing by hand is `jobcards:a` and runs the same invoiced → closed gate
 *    (D-218) as the automatic close.
 *  - Both closes write `vehicles.last_service_at` through `moveJobStage`, and
 *    never move it backwards.
 *  - The customer reads their own pass at
 *    `GET /portal/customer/job-cards/:id/gate-pass`, and nobody else's.
 *
 *  Cards are inserted at `delivery` as the database owner: the walk to
 *  delivery is `stage-gates.test.ts`'s subject, and the sign-off (a signature
 *  upload) is `delivery-signoff.test.ts`'s, so it is written directly here
 *  too, as `stage-gates.test.ts` does.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { ulid } from 'ulid'
import { customerGatePassResponse } from '@salis/contract'
import { presetOrgDecisions, startHarness, SEED, type Harness } from './harness'

let harness: Harness
let admin: ReturnType<typeof postgres>
let owner: string
let manager: string
let advisor: string

const API = '/api/v1'
const LINE = { description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas: 40000 }

function send(method: 'GET' | 'POST', url: string, token: string, body?: unknown, headers: Record<string, string> = {}) {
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

const stageOf = async (jobId: string) => ((await send('GET', `/jobs/${jobId}`, owner)).json() as { stage: string }).stage
const issuePass = (jobId: string, token = advisor) => send('POST', `/job-cards/${jobId}/gate-pass`, token, {})

interface Card {
  jobId: string
  customerId: string
  vehicleId: string
  customerName: string
}

/** A phone unique within this run: `customers_org_phone_idx` is unique per
 *  org, and a run stamp plus a counter cannot repeat. */
const RUN = String(Date.now() % 100_000).padStart(5, '0')
let phones = 0
function nextPhone(): string {
  phones += 1
  return `+9665${RUN}${String(phones).padStart(3, '0')}`
}

/** A customer, their vehicle, and a job card for it at `delivery`. */
async function cardAtDelivery(vehicleLastServiceAt: Date | null = null): Promise<Card> {
  const customerId = ulid()
  const vehicleId = ulid()
  const jobId = ulid()
  const customerName = `Phase six ${customerId.slice(-6)}`
  await admin`
    insert into customers (id, org_id, branch_id, name, phone)
    values (${customerId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${customerName}, ${nextPhone()})
  `
  await admin`
    insert into vehicles (id, org_id, branch_id, plate, make_model, customer_id, owner_name, last_service_at)
    values (${vehicleId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`P6 ${vehicleId.slice(-6)}`}, 'Toyota Camry', ${customerId}, ${customerName}, ${vehicleLastServiceAt})
  `
  await admin`
    insert into job_cards (id, org_id, branch_id, code, customer_id, customer_name, vehicle_id, vehicle_label, service, status, stage)
    values (${jobId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`P6${jobId.slice(-6)}`}, ${customerId}, ${customerName}, ${vehicleId}, 'Toyota Camry', 'repair', 'completed', 'delivery')
  `
  return { jobId, customerId, vehicleId, customerName }
}

async function issuedInvoiceFor(card: Card): Promise<string> {
  const created = await send('POST', '/invoices', owner, {
    jobCardId: card.jobId,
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

async function payInFull(invoiceId: string): Promise<void> {
  const invoice = (await send('GET', `/invoices/${invoiceId}`, owner)).json() as { balanceHalalas: number }
  const paid = await send(
    'POST',
    `/invoices/${invoiceId}/payments`,
    owner,
    { amountHalalas: invoice.balanceHalalas, method: 'Cash' },
    { 'idempotency-key': `p6-${invoiceId}` },
  )
  expect(paid.statusCode, paid.body).toBe(201)
}

/** The delivery sign-off row, as `POST /job-cards/:id/delivery-signoff` records it. */
async function signOff(card: Card): Promise<void> {
  await admin`
    insert into delivery_signoffs (id, org_id, branch_id, job_card_id, signed_by_name, agreed_at, storage_key, mime_type, size_bytes)
    values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${card.jobId}, ${card.customerName}, now(), ${`test/${ulid()}`}, 'image/png', 1)
  `
}

async function lastServiceAt(vehicleId: string): Promise<Date | null> {
  const [row] = await admin<{ last_service_at: Date | null }[]>`select last_service_at from vehicles where id = ${vehicleId}`
  return row?.last_service_at ?? null
}

beforeAll(async () => {
  harness = await startHarness()
  admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
  owner = await harness.token('owner')
  manager = await harness.token('manager')
  advisor = await harness.token('advisor')
}, 120_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await harness?.close()
})

describe('the gate pass waits for payment (D-221)', () => {
  it('refuses a pass with no issued invoice, and while the invoice is unpaid, in both languages', async () => {
    const card = await cardAtDelivery()

    const noInvoice = await issuePass(card.jobId)
    expect(noInvoice.statusCode, noInvoice.body).toBe(422)
    const body = noInvoice.json() as { error: { field: string; message: string; messages: { en: string; ar: string } } }
    expect(body.error.field).toBe('gatePassRequiresPayment')
    expect(body.error.message).toMatch(/Issue the invoice/)
    expect(body.error.messages.ar).toMatch(/تصريح الخروج/)

    const invoiceId = await issuedInvoiceFor(card)
    // Issuing moved the card on by itself (D-217); the pass still waits.
    expect(await stageOf(card.jobId)).toBe('invoiced')
    const unpaid = await issuePass(card.jobId)
    expect(unpaid.statusCode).toBe(422)
    expect((unpaid.json() as { error: { message: string } }).error.message).toMatch(/not paid in full/)

    const [{ n }] = await admin<{ n: number }[]>`select count(*)::int as n from gate_passes where job_card_id = ${card.jobId}`
    expect(n).toBe(0)

    await payInFull(invoiceId)
    const released = await issuePass(card.jobId)
    expect(released.statusCode, released.body).toBe(201)
    expect((released.json() as { code: string }).code).toMatch(/^[0-9A-Z]{10}$/)
  })

  it('releases the car on account when the garage switches the rule off', async () => {
    await presetOrgDecisions(harness.env, { 'workshop.gatePassRequiresPayment': false })
    try {
      const card = await cardAtDelivery()
      expect((await issuePass(card.jobId)).statusCode).toBe(201)

      const owing = await cardAtDelivery()
      await issuedInvoiceFor(owing)
      expect((await issuePass(owing.jobId)).statusCode).toBe(201)
    } finally {
      await presetOrgDecisions(harness.env, { 'workshop.gatePassRequiresPayment': true })
    }
  })

  it('still refuses a card that has not reached delivery, whatever the payment', async () => {
    const card = await cardAtDelivery()
    await admin`update job_cards set stage = 'qc', status = 'in_progress' where id = ${card.jobId}`
    const refused = await issuePass(card.jobId)
    expect(refused.statusCode).toBe(409)
  })
})

describe('closing a card by hand (jobcards:a, D-218)', () => {
  it('refuses edit without approve, holds a manager to the gate, and closes once it is met', async () => {
    const card = await cardAtDelivery()
    const invoiceId = await issuedInvoiceFor(card)
    await payInFull(invoiceId)
    expect(await stageOf(card.jobId)).toBe('invoiced')

    /* The technician holds `jobcards:e` and not `a` ('ve'): before phase 6
     * edit alone could close a card. (The advisor holds `a` in the matrix.) */
    const technician = await harness.token('technician', { sub: SEED.techUserId })
    const byTechnician = await send('POST', `/jobs/${card.jobId}/transition`, technician, { to: 'closed' })
    expect(byTechnician.statusCode).toBe(403)

    const unsigned = await send('POST', `/jobs/${card.jobId}/transition`, manager, { to: 'closed', reason: 'collected' })
    expect(unsigned.statusCode).toBe(422)
    expect(unsigned.json()).toMatchObject({ error: { field: 'paidAndSignedOff' } })
    expect(await lastServiceAt(card.vehicleId)).toBeNull()

    await signOff(card)
    const closed = await send('POST', `/jobs/${card.jobId}/transition`, manager, { to: 'closed', reason: 'collected' })
    expect(closed.statusCode, closed.body).toBe(200)
    expect(await stageOf(card.jobId)).toBe('closed')

    const written = await lastServiceAt(card.vehicleId)
    expect(written).not.toBeNull()
    expect(Math.abs(written!.getTime() - Date.now())).toBeLessThan(60_000)

    const [audit] = await admin<{ entity_id: string; reason: string }[]>`
      select entity_id, reason from audit_log where entity = 'vehicle' and entity_id = ${card.vehicleId} order by ts desc limit 1`
    expect(audit?.reason).toMatch(/closed/)
  })

  it('refuses a manager closing a card that still owes money', async () => {
    const card = await cardAtDelivery()
    await issuedInvoiceFor(card)
    await signOff(card)
    const refused = await send('POST', `/jobs/${card.jobId}/transition`, manager, { to: 'closed' })
    expect(refused.statusCode).toBe(422)
    expect((refused.json() as { error: { message: string } }).error.message).toMatch(/paid in full/)
    expect(await stageOf(card.jobId)).toBe('invoiced')
  })
})

describe('closing writes the vehicle’s last service', () => {
  it('writes it on the automatic close, when the payment lands after the sign-off', async () => {
    const card = await cardAtDelivery()
    const invoiceId = await issuedInvoiceFor(card)
    await signOff(card)
    await payInFull(invoiceId)
    expect(await stageOf(card.jobId)).toBe('closed')
    expect(await lastServiceAt(card.vehicleId)).not.toBeNull()
  })

  it('never moves a later recorded service backwards', async () => {
    const later = new Date(Date.now() + 30 * 86_400_000)
    const card = await cardAtDelivery(later)
    const invoiceId = await issuedInvoiceFor(card)
    await signOff(card)
    await payInFull(invoiceId)
    expect(await stageOf(card.jobId)).toBe('closed')
    expect((await lastServiceAt(card.vehicleId))?.getTime()).toBe(later.getTime())
  })
})

describe('the customer reads their own pass', () => {
  it('shows no pass until one is issued, then the code, and 404s another customer’s card', async () => {
    const card = await cardAtDelivery()
    const customer = await harness.token('customer', { customerId: card.customerId, sub: ulid() })

    const before = await send('GET', `/portal/customer/job-cards/${card.jobId}/gate-pass`, customer)
    expect(before.statusCode, before.body).toBe(200)
    expect(before.json()).toEqual({ pass: null })

    const invoiceId = await issuedInvoiceFor(card)
    await payInFull(invoiceId)
    const issued = (await issuePass(card.jobId)).json() as { code: string }

    const after = await send('GET', `/portal/customer/job-cards/${card.jobId}/gate-pass`, customer)
    expect(after.statusCode).toBe(200)
    const parsed = customerGatePassResponse.parse(after.json())
    expect(parsed.pass).toMatchObject({ code: issued.code, status: 'issued', expired: false, usedAt: null })

    const other = await cardAtDelivery()
    const stranger = await send('GET', `/portal/customer/job-cards/${other.jobId}/gate-pass`, customer)
    expect(stranger.statusCode).toBe(404)
  })

  it('refuses staff, who read passes through the collection', async () => {
    const card = await cardAtDelivery()
    const refused = await send('GET', `/portal/customer/job-cards/${card.jobId}/gate-pass`, advisor)
    expect(refused.statusCode).toBe(403)
  })
})
