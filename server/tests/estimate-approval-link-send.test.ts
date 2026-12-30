/** Workshop flow phase 3: an estimate opened for a job card, its approval link
 *  sent to the customer, and the partial total the customer sees.
 *
 *  - `POST /estimates` with only a job card takes the card's customer and
 *    vehicle, so the link has a phone to go to.
 *  - `POST /estimates/:id/issue-approval-link` with `deliver` sends the link
 *    through the messaging boundary and reports only what it answered: an
 *    acceptance, `unavailable`, `opted_out` or `no_phone` — never a delivery.
 *  - `POST /public/estimates/:token/quote` prices a selection with the same
 *    function `/sign` writes back, without consuming the link.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { ulid } from 'ulid'
import { computeInvoiceTotals } from '@salis/contract/rules'
import type { MessagingDispatch, MessagingTransport } from '../src/integrations/messaging'
import { startHarness, type Harness } from './harness'
import { testPlate } from './plates'

const sent: MessagingDispatch[] = []
const transport: MessagingTransport = {
  name: 'test',
  configured: true,
  async dispatch(message) {
    sent.push(message)
    return { dispatchedAt: new Date().toISOString(), mock: false, accepted: 1 }
  },
}

let harness: Harness
let advisor: string
const API = '/api/v1'
const LINES = [
  { description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas: 42000 },
  { description: 'Wiper blades', kind: 'part', qty: 2, unitPriceHalalas: 9000 },
]

function send(method: 'GET' | 'POST', url: string, body?: unknown, token = advisor) {
  return harness.app.inject({
    method,
    url: `${API}${url}`,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

async function customer(phone: string): Promise<string> {
  const created = await send('POST', '/customers', { name: `Link customer ${ulid()}`, phone })
  expect(created.statusCode, created.body).toBe(201)
  return (created.json() as { _id: string })._id
}

/** A card for that customer (or a walk-in with no customer record), and an
 *  estimate opened on it naming only the card. */
async function estimateOnCard(customerId: string | null): Promise<{ estimateId: string; jobId: string }> {
  const job = await send('POST', '/jobs', {
    ...(customerId ? { customerId } : {}),
    customerName: 'Link customer',
    vehiclePlate: testPlate(), vehicleLabel: 'Toyota Camry 2022',
    service: 'repair',
  })
  expect(job.statusCode, job.body).toBe(201)
  const jobId = (job.json() as { _id: string })._id
  const estimate = await send('POST', '/estimates', {
    jobCardId: jobId,
    customerName: 'Link customer',
    vehicleLabel: 'Toyota Camry 2022',
    lines: LINES,
  })
  expect(estimate.statusCode, estimate.body).toBe(201)
  return { estimateId: (estimate.json() as { _id: string })._id, jobId }
}

beforeAll(async () => {
  harness = await startHarness({ messagingTransport: transport })
  advisor = await harness.token('advisor')
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('an estimate opened from the job card', () => {
  it('takes the card’s customer when the caller names only the card', async () => {
    const customerId = await customer('+966500000101')
    const { estimateId } = await estimateOnCard(customerId)
    const admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
    try {
      const [row] = await admin<{ customer_id: string | null }[]>`select customer_id from estimates where id = ${estimateId}`
      expect(row?.customer_id).toBe(customerId)
    } finally {
      await admin.end({ timeout: 5 })
    }
  })
})

describe('sending the approval link', () => {
  it('sends it to the customer’s phone on the chosen channel and reports the acceptance', async () => {
    const { estimateId } = await estimateOnCard(await customer('+966500000102'))
    sent.length = 0
    const issued = await send('POST', `/estimates/${estimateId}/issue-approval-link`, { deliver: { channel: 'sms' } })
    expect(issued.statusCode, issued.body).toBe(201)
    const body = issued.json() as { url: string; delivery: { channel: string; outcome: string } }
    expect(body.delivery).toEqual({ channel: 'sms', outcome: 'accepted' })
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ kind: 'message', channel: 'sms', to: '+966500000102' })
    expect((sent[0] as { body: string }).body).toContain(body.url)
  })

  it('reports no_phone, and sends nothing, for a walk-in with no customer record', async () => {
    const { estimateId } = await estimateOnCard(null)
    sent.length = 0
    const issued = await send('POST', `/estimates/${estimateId}/issue-approval-link`, { deliver: { channel: 'whatsapp' } })
    expect(issued.statusCode, issued.body).toBe(201)
    expect((issued.json() as { delivery: { outcome: string } }).delivery.outcome).toBe('no_phone')
    expect(sent).toHaveLength(0)
  })

  it('still only returns the link when nothing asks to send it', async () => {
    const { estimateId } = await estimateOnCard(await customer('+966500000103'))
    sent.length = 0
    const issued = await send('POST', `/estimates/${estimateId}/issue-approval-link`, {})
    expect(issued.statusCode, issued.body).toBe(201)
    expect((issued.json() as { delivery: unknown }).delivery).toBeNull()
    expect(sent).toHaveLength(0)
  })

  it('reaches the owner of a vehicle registered through POST /vehicles when the card names only the car', async () => {
    /* The live walk's bug: `POST /vehicles` records the owner on
     * `vehicles.customer_id` and writes no party row, so a card opened for the
     * car with no customer named got none, and the link had no phone. */
    const ownerId = await customer('+966500000191')
    const vehicle = await send('POST', '/vehicles', { plate: `OWN ${ulid().slice(-6)}`, plateOther: true, makeModel: 'Toyota Camry 2022', customerId: ownerId })
    expect(vehicle.statusCode, vehicle.body).toBe(201)
    const vehicleId = (vehicle.json() as { _id: string })._id

    const job = await send('POST', '/jobs', {
      customerName: 'Walk-in',
      vehicleId,
      vehicleLabel: 'Toyota Camry 2022',
      service: 'repair',
    })
    expect(job.statusCode, job.body).toBe(201)
    const jobId = (job.json() as { _id: string })._id
    const card = await send('GET', `/jobs/${jobId}`)
    expect(card.statusCode, card.body).toBe(200)
    expect((card.json() as { cust: string }).cust).toMatch(/^Link customer /)
    const admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
    try {
      const [row] = await admin<{ customer_id: string | null }[]>`select customer_id from job_cards where id = ${jobId}`
      expect(row?.customer_id).toBe(ownerId)
    } finally {
      await admin.end({ timeout: 5 })
    }

    const estimate = await send('POST', '/estimates', {
      jobCardId: jobId,
      customerName: 'Walk-in',
      vehicleLabel: 'Toyota Camry 2022',
      lines: LINES,
    })
    expect(estimate.statusCode, estimate.body).toBe(201)
    const estimateId = (estimate.json() as { _id: string })._id

    sent.length = 0
    const issued = await send('POST', `/estimates/${estimateId}/issue-approval-link`, { deliver: { channel: 'sms' } })
    expect(issued.statusCode, issued.body).toBe(201)
    expect((issued.json() as { delivery: { outcome: string } }).delivery).toEqual({ channel: 'sms', outcome: 'accepted' })
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ channel: 'sms', to: '+966500000191' })
  })

  it('refuses an unknown channel', async () => {
    const { estimateId } = await estimateOnCard(await customer('+966500000104'))
    const issued = await send('POST', `/estimates/${estimateId}/issue-approval-link`, { deliver: { channel: 'email' } })
    expect(issued.statusCode).toBe(400)
  })
})

describe('the partial total the customer sees', () => {
  it('prices the ticked lines the way the signature will, without consuming the link', async () => {
    const { estimateId } = await estimateOnCard(await customer('+966500000105'))
    const issued = (await send('POST', `/estimates/${estimateId}/issue-approval-link`, {})).json() as { token: string }
    const page = (await send('GET', `/public/estimates/${issued.token}`, undefined, '')).json() as {
      lines: { id: string; description: string }[]
    }
    const pads = page.lines.find((line) => line.description === 'Brake pads')!

    const quoted = await send('POST', `/public/estimates/${issued.token}/quote`, { acceptedLineIds: [pads.id] }, '')
    expect(quoted.statusCode, quoted.body).toBe(200)
    const expected = computeInvoiceTotals([{ qty: 1, unitPriceHalalas: 42000 }])
    expect(quoted.json()).toEqual({
      subtotalHalalas: expected.subtotalHalalas,
      taxHalalas: expected.taxHalalas,
      totalHalalas: expected.totalHalalas,
    })

    // The link still opens: a quote is a read.
    expect((await send('GET', `/public/estimates/${issued.token}`, undefined, '')).statusCode).toBe(200)
  })

  it('refuses a line that is not on the estimate', async () => {
    const { estimateId } = await estimateOnCard(await customer('+966500000106'))
    const issued = (await send('POST', `/estimates/${estimateId}/issue-approval-link`, {})).json() as { token: string }
    const quoted = await send('POST', `/public/estimates/${issued.token}/quote`, { acceptedLineIds: [ulid()] }, '')
    expect(quoted.statusCode).toBe(400)
  })
})
