/** The estimate-approval journey, proven without any chance of texting a
 *  customer.
 *
 *  The app runs its real live path — `MESSAGING_TRANSPORT=smsgate`,
 *  `OTP_TRANSPORT=live`, the ledger, the recipient guard — against an SMSGate
 *  server that exists only inside this file. It records what a handset would
 *  have received; the customer steps read the link and the code from there, the
 *  way a customer would. No code is read from the app's memory.
 *
 *    - a walk-in, from the reception queue to a closed card, approved by link;
 *    - a job card on a deployment with no messaging, approved at the counter by
 *      a staff member on the customer's behalf, to a closed card;
 *    - decline, a repeated submission, two at once, an answer changed after the
 *      fact, an expired link sent again, and a delivery that failed;
 *    - a customer's number that is not on the test list: nothing is sent.
 *
 *  `workshop-full-flow.test.ts` walks the gates themselves (findings, the
 *  supervisor, the gate pass); this file does not repeat them. */
import { randomUUID } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { FastifyInstance } from 'fastify'
import postgres from 'postgres'
import { ulid } from 'ulid'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { loadIntegrationConfig } from '../src/integrations/config'
import { SEED, startHarness, type Harness } from './harness'
import { recordBefore } from './stage-records'

/** Runs once, between a request's read of its link and its read of the
 *  estimate's version. Everything else in the service is the real thing. */
const between = vi.hoisted(() => ({ reads: null as null | (() => Promise<void>) }))
vi.mock('../src/services/approval-link-service', async (original) => {
  const real = await original<typeof import('../src/services/approval-link-service')>()
  return {
    ...real,
    assertVersionCurrent: async (...args: Parameters<typeof real.assertVersionCurrent>) => {
      const step = between.reads
      between.reads = null
      await step?.()
      return real.assertVersionCurrent(...args)
    },
  }
})

interface Text {
  to: string
  body: string
}

/** A stand-in for the SMSGate server. */
async function startGateway() {
  const texts: Text[] = []
  let failNext = 0
  const server: Server = createServer((request, response) => {
    let raw = ''
    request.on('data', (chunk: Buffer) => (raw += chunk.toString('utf8')))
    request.on('end', () => {
      response.setHeader('content-type', 'application/json')
      if (failNext > 0) {
        failNext -= 1
        response.statusCode = 400
        response.end(JSON.stringify({ message: 'no phone registered' }))
        return
      }
      const body = JSON.parse(raw) as { phoneNumbers: string[]; textMessage: { text: string } }
      texts.push({ to: body.phoneNumbers[0]!, body: body.textMessage.text })
      response.statusCode = 202
      response.end(JSON.stringify({ id: `sms-${texts.length}`, state: 'Pending' }))
    })
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    texts,
    failNext: () => (failNext = 1),
    close: () => new Promise<void>((done) => server.close(() => done())),
  }
}

const TEST_NUMBERS = Array.from({ length: 50 }, (_, index) => `+9665000009${String(index).padStart(2, '0')}`)
/** Belongs to nobody on the test list. */
const REAL_CUSTOMER = '+966555000999'
const ANOTHER_CUSTOMER = '+966555000998'
const LINE = { description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas: 40000 }

let harness: Harness
let admin: ReturnType<typeof postgres>
let gateway: Awaited<ReturnType<typeof startGateway>>
/** The app with the gateway connected, and the same database behind an app
 *  with no messaging at all. */
let connected: FastifyInstance
let unconnected: FastifyInstance
let app: FastifyInstance
let technicianId: string
let numbersUsed = 0

const ACTOR = { advisor: '01JJ0URNEYADV1S0R000000001', manager: '01JJ0URNEYMANAGER000000001' } as const
const tokens = {} as Record<'advisor' | 'manager' | 'technician' | 'qc' | 'accountant', string>
type Role = keyof typeof tokens

function send(method: 'GET' | 'POST' | 'PATCH', url: string, role: Role | null, body?: unknown, headers: Record<string, string> = {}) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      ...(role ? { authorization: `Bearer ${tokens[role]}` } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers,
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

async function ok<T = Record<string, unknown>>(status: number, response: ReturnType<typeof send>): Promise<T> {
  const answer = await response
  expect(answer.statusCode, answer.body).toBe(status)
  return answer.json() as T
}

interface Card {
  jobId: string
  estimateId: string
  customerName: string
  phone: string
}

const nextNumber = () => TEST_NUMBERS[numbersUsed++]!

/** A Saudi-format plate, different for each car this file makes. */
let plateCount = 0
const nextPlate = (): string => `JNA ${1000 + plateCount++}`

async function customerWithCar(phone: string) {
  const stamp = ulid()
  const customerName = `Journey ${stamp}`
  const { _id: customerId } = await ok<{ _id: string }>(201, send('POST', '/customers', 'advisor', { name: customerName, phone }))
  const { _id: vehicleId } = await ok<{ _id: string }>(
    201,
    send('POST', '/vehicles', 'advisor', { plate: nextPlate(), makeModel: 'Toyota Camry 2022', customerId, mileageKm: 48213 }),
  )
  return { customerId, vehicleId, customerName }
}

/** A card at the estimate stage, with its quote written. */
async function cardWithEstimate(phone: string, open?: (customer: Awaited<ReturnType<typeof customerWithCar>>) => Promise<string>): Promise<Card> {
  const customer = await customerWithCar(phone)
  const jobId = open ? await open(customer) : await openJob(customer)
  for (const to of ['inspection', 'estimate']) {
    const recorded = await recordBefore(app, tokens.advisor, jobId, to)
    await ok(200, send('POST', `/jobs/${jobId}/transition`, 'advisor', { to, ...recorded }))
  }
  const estimate = await ok<{ _id: string }>(
    201,
    send('POST', '/estimates', 'advisor', {
      jobCardId: jobId,
      customerName: customer.customerName,
      vehicleLabel: 'Toyota Camry 2022',
      lines: [LINE],
    }),
  )
  return { jobId, estimateId: estimate._id, customerName: customer.customerName, phone }
}

async function openJob(customer: Awaited<ReturnType<typeof customerWithCar>>): Promise<string> {
  const job = await ok<{ _id: string }>(
    201,
    send('POST', '/jobs', 'advisor', {
      customerId: customer.customerId,
      vehicleId: customer.vehicleId,
      customerName: customer.customerName,
      vehicleLabel: 'Toyota Camry 2022',
      service: 'repair',
      complaint: 'Grinding noise when braking.',
    }),
  )
  return job._id
}

interface Issued {
  token: string
  url: string
  codeAvailable: boolean
  delivery: { channel: string; outcome: string }
}
const sendLink = (card: Card, channel: 'sms' | 'whatsapp' = 'sms') =>
  ok<Issued>(201, send('POST', `/estimates/${card.estimateId}/issue-approval-link`, 'advisor', { deliver: { channel } }))

const lastTextTo = (phone: string): string => {
  const text = [...gateway.texts].reverse().find((sent) => sent.to === phone)
  if (!text) throw new Error('the handset received nothing')
  return text.body
}
const tokenInText = (phone: string): string => decodeURIComponent(/[?&]token=([^\s&]+)/.exec(lastTextTo(phone))![1]!)

/** The customer asks for a code, reads it off their handset and types it in. */
async function proveThePhone(card: Card, token: string): Promise<string> {
  const { challengeId } = await ok<{ challengeId: string }>(202, send('POST', `/public/estimates/${token}/request-otp`, null))
  const code = /\d{6}/.exec(lastTextTo(card.phone))![0]
  await ok(200, send('POST', `/public/estimates/${token}/verify-otp`, null, { challengeId, code }))
  return challengeId
}

const answer = (card: Card, token: string, challengeId: string, action: 'approve' | 'reject' | 'request_changes', extra: object = {}) =>
  send('POST', `/public/estimates/${token}/sign`, null, {
    action,
    signatureShape: 'typed',
    fullName: card.customerName,
    consent: true,
    challengeId,
    ...(action === 'reject' ? { reason: 'Too expensive', reasonCategory: 'cost' } : {}),
    ...(action === 'request_changes' ? { reason: 'Leave out the wipers' } : {}),
    ...extra,
  })

interface Signed {
  action: string
  evidenceId: string
  estimateStatus?: string
  totalHalalas?: number
}
/** All a repeat is told: the first answer's action and evidence, no more. */
const repeatOf = ({ action, evidenceId }: Signed) => ({ action, evidenceId })
const linkUsed = async (response: ReturnType<typeof send>) => {
  const refused = await response
  expect(refused.statusCode, refused.body).toBe(410)
  expect(refused.json()).toMatchObject({ error: { code: 'link_used' } })
}

const stageOf = async (card: Card) => (await ok<{ stage: string }>(200, send('GET', `/jobs/${card.jobId}`, 'manager'))).stage
const estimateRow = async (card: Card) => {
  const [row] = await admin<{ status: string; customer_signed_at: Date | null; customer_signature_channel: string | null }[]>`
    select status, customer_signed_at, customer_signature_channel from estimates where id = ${card.estimateId}`
  return row!
}
const evidence = (card: Card) => admin<{ id: string; action: string }[]>`
  select id, action from approval_evidence where estimate_id = ${card.estimateId} order by created_at`

/** Everything after the customer's yes: shop approval, repair, quality check,
 *  invoice, payment, handover. */
async function finishFromApproval(card: Card): Promise<void> {
  expect(await stageOf(card)).toBe('estimate')
  await ok(200, send('POST', `/estimates/${card.estimateId}/approve`, 'manager', {}))
  expect(await stageOf(card)).toBe('repair')

  await ok(200, send('POST', `/jobs/${card.jobId}/assign`, 'manager', { techId: technicianId }))
  const { rows } = await ok<{ rows: { lineId: string }[] }>(200, send('GET', `/jobs/${card.jobId}/work-lines`, 'technician'))
  expect(rows).toHaveLength(1)
  for (const line of rows) await ok(200, send('POST', `/jobs/${card.jobId}/work-lines/${line.lineId}/done`, 'technician', {}))
  await ok(200, send('POST', `/jobs/${card.jobId}/transition`, 'technician', { to: 'qc' }))

  const { items } = await ok<{ items: { key: string }[] }>(200, send('GET', '/workshop/qc-checklist', 'qc'))
  await ok(201, send('POST', `/jobs/${card.jobId}/qc-result`, 'qc', { result: 'pass', items: items.map(({ key }) => ({ key, passed: true })) }))
  await ok(200, send('POST', `/jobs/${card.jobId}/transition`, 'qc', { to: 'delivery' }))

  const due = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10)
  const invoice = await ok<{ _id: string }>(
    201,
    send('POST', `/estimates/${card.estimateId}/invoice`, 'accountant', { dueDate: due }, { 'idempotency-key': randomUUID() }),
  )
  await ok(200, send('POST', `/invoices/${invoice._id}/issue`, 'accountant'))
  expect(await stageOf(card)).toBe('invoiced')
  const { balanceHalalas } = await ok<{ balanceHalalas: number }>(200, send('GET', `/invoices/${invoice._id}`, 'accountant'))
  await ok(
    201,
    send('POST', `/invoices/${invoice._id}/payments`, 'accountant', { amountHalalas: balanceHalalas, method: 'Cash' }, {
      'idempotency-key': randomUUID(),
    }),
  )

  const boundary = '----journey'
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const head = `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="signature.png"\r\nContent-Type: image/png\r\n\r\n`
  const handover = await app.inject({
    method: 'POST',
    url: `/api/v1/job-cards/${card.jobId}/delivery-signoff`,
    headers: { authorization: `Bearer ${tokens.advisor}`, 'content-type': `multipart/form-data; boundary=${boundary}` },
    payload: Buffer.concat([Buffer.from(head), signature, Buffer.from(`\r\n--${boundary}--\r\n`)]),
  })
  expect(handover.statusCode, handover.body).toBe(201)
  expect(await stageOf(card)).toBe('closed')
}

beforeAll(async () => {
  gateway = await startGateway()
  harness = await startHarness()
  admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })

  /* `buildApp` reads the auth settings from the environment, so both apps are
   * built with theirs set and the variable is put back afterwards. */
  const before = process.env.OTP_TRANSPORT
  try {
    process.env.OTP_TRANSPORT = 'live'
    connected = await buildApp({
      db: harness.handle.db,
      env: harness.env,
      integrationConfig: loadIntegrationConfig({
        MESSAGING_TRANSPORT: 'smsgate',
        SMSGATE_API_BASE: gateway.url,
        SMSGATE_USERNAME: 'TESTER',
        SMSGATE_PASSWORD: randomUUID(),
        MESSAGING_PER_NUMBER_PER_HOUR: '20',
        MESSAGING_TEST_RECIPIENTS: TEST_NUMBERS.join(','),
      }),
    })
    process.env.OTP_TRANSPORT = 'unconfigured'
    unconnected = await buildApp({ db: harness.handle.db, env: harness.env, integrationConfig: loadIntegrationConfig({}) })
  } finally {
    if (before === undefined) delete process.env.OTP_TRANSPORT
    else process.env.OTP_TRANSPORT = before
  }
  await Promise.all([connected.ready(), unconnected.ready()])

  /* Real rows: a signature on the customer's behalf names its signer. */
  for (const role of ['advisor', 'manager'] as const) {
    await admin`insert into users (id, org_id, branch_id, email, name, role)
                values (${ACTOR[role]}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`journey-${role}@fixture.test`}, ${`Journey ${role}`}, ${role})`
  }
  const subjects: Record<Role, string | undefined> = {
    advisor: ACTOR.advisor,
    manager: ACTOR.manager,
    technician: SEED.techUserId,
    qc: undefined,
    accountant: undefined,
  }
  for (const role of Object.keys(subjects) as Role[]) {
    tokens[role] = await harness.token(role as RoleId, subjects[role] ? { sub: subjects[role]! } : {})
  }
  const [technician] = await admin<{ id: string }[]>`
    select id from technicians where user_id = ${SEED.techUserId} and deleted_at is null limit 1`
  technicianId = technician!.id
}, 120_000)

beforeEach(() => {
  app = connected
})

afterAll(async () => {
  await connected?.close()
  await unconnected?.close()
  await admin?.end({ timeout: 5 })
  await harness?.close()
  await gateway?.close()
})

describe('the full journey', () => {
  it('walk-in: from the reception queue, approved on the texted link, to a closed card', async () => {
    let ticketId = ''
    const card = await cardWithEstimate(nextNumber(), async (customer) => {
      const [branch] = await admin<{ id: string }[]>`select id from branches where org_id = ${SEED.orgId} and deleted_at is null order by id limit 1`
      const ticket = await ok<{ id: string; source: string }>(
        201,
        send('POST', '/reception/queue', 'advisor', {
          customerName: customer.customerName,
          customerId: customer.customerId,
          vehicleId: customer.vehicleId,
          branchId: branch!.id,
        }),
      )
      expect(ticket.source).toBe('walk_in')
      ticketId = ticket.id
      await ok(200, send('POST', `/reception/queue/${ticketId}/transition`, 'advisor', { to: 'called' }))
      const jobId = await openJob(customer)
      await ok(200, send('POST', `/reception/queue/${ticketId}/transition`, 'advisor', { to: 'served', jobCardId: jobId }))
      return jobId
    })

    const issued = await sendLink(card)
    expect(issued).toMatchObject({ codeAvailable: true, delivery: { channel: 'sms', outcome: 'accepted' } })
    const token = tokenInText(card.phone)
    expect(token).toBe(issued.token)

    const page = await send('GET', `/public/estimates/${token}`, null)
    expect(page.statusCode, page.body).toBe(200)
    const challengeId = await proveThePhone(card, token)
    await ok(200, answer(card, token, challengeId, 'approve'))
    expect(await estimateRow(card)).toMatchObject({ customer_signed_at: expect.any(Date), customer_signature_channel: 'sms' })

    await finishFromApproval(card)
    const [ticket] = await admin<{ job_card_id: string; status: string }[]>`
      select job_card_id, status from reception_queue_entries where id = ${ticketId}`
    expect(ticket).toEqual({ job_card_id: card.jobId, status: 'served' })
  })

  it('job card with no messaging provider: approved at the counter on the customer’s behalf, to a closed card', async () => {
    app = unconnected
    const card = await cardWithEstimate(nextNumber())
    const sentBefore = gateway.texts.length

    /* The link is made and says it was not sent; it also says the customer
     * could not sign on it, because no code can reach them. */
    const issued = await sendLink(card)
    expect(issued).toMatchObject({ codeAvailable: false, delivery: { outcome: 'unavailable' } })
    const code = await send('POST', `/public/estimates/${issued.token}/request-otp`, null)
    expect(code.statusCode, code.body).toBe(503)

    // Not stuck: the estimate is with the customer, and the counter can take the answer.
    expect((await estimateRow(card)).status).toBe('sent')
    await ok(
      200,
      send('POST', `/estimates/${card.estimateId}/sign-on-behalf`, 'advisor', { note: 'Customer agreed by phone at the counter.', method: 'phone' }),
    )
    await finishFromApproval(card)
    expect(await estimateRow(card)).toMatchObject({ status: 'approved', customer_signature_channel: 'staff_on_behalf' })
    expect(gateway.texts).toHaveLength(sentBefore)
  })
})

describe('the customer’s answer, sent again or changed', () => {
  it('keeps a decline, holds the card at estimate, and refuses an approval after it', async () => {
    const card = await cardWithEstimate(nextNumber())
    const { token } = await sendLink(card)
    const challengeId = await proveThePhone(card, token)

    const first = await ok<Signed>(200, answer(card, token, challengeId, 'reject'))
    expect(first.estimateStatus).toBe('rejected')
    const again = await ok(200, answer(card, token, challengeId, 'reject'))
    expect(again).toEqual(repeatOf(first))

    const changed = await send('POST', `/public/estimates/${token}/sign`, null, {
      action: 'approve', signatureShape: 'typed', fullName: card.customerName, consent: true, challengeId,
    })
    expect(changed.statusCode, changed.body).toBe(410)
    expect(changed.json()).toMatchObject({ error: { code: 'link_used', messages: { ar: expect.stringMatching(/سبق استخدام/) } } })

    expect((await estimateRow(card)).status).toBe('rejected')
    expect(await evidence(card)).toHaveLength(1)
    expect(await stageOf(card)).toBe('estimate')
    expect((await send('POST', `/jobs/${card.jobId}/transition`, 'manager', { to: 'repair' })).statusCode).toBe(422)
  })

  it('answers a repeated approval with the first one, and refuses a decline or another selection after it', async () => {
    const card = await cardWithEstimate(nextNumber())
    const { token } = await sendLink(card)
    const challengeId = await proveThePhone(card, token)
    const first = await ok<Signed>(200, answer(card, token, challengeId, 'approve'))
    const signedAt = (await estimateRow(card)).customer_signed_at

    expect(await ok(200, answer(card, token, challengeId, 'approve'))).toEqual(repeatOf(first))
    expect((await answer(card, token, challengeId, 'reject')).statusCode).toBe(410)
    expect((await answer(card, token, challengeId, 'approve', { acceptedLineIds: [ulid()] })).statusCode).toBe(410)
    // The link alone does not read the answer back: the verified code has to match.
    expect((await answer(card, token, ulid(), 'approve')).statusCode).toBe(410)

    expect((await estimateRow(card)).customer_signed_at).toEqual(signedAt)
    expect(await evidence(card)).toHaveLength(1)
  })

  it.each([
    ['approve', 'approve'],
    ['reject', 'reject'],
    ['approve', 'reject'],
  ] as const)('two presses at once (%s and %s) record one answer', async (one, two) => {
    const card = await cardWithEstimate(nextNumber())
    const { token } = await sendLink(card)
    const challengeId = await proveThePhone(card, token)
    const both = await Promise.all([answer(card, token, challengeId, one), answer(card, token, challengeId, two)])
    const statuses = both.map((response) => response.statusCode).sort()
    expect(statuses, both.map((response) => response.body).join('\n')).toEqual(one === two ? [200, 200] : [200, 410])
    if (one === two) expect(repeatOf(both[0]!.json() as Signed)).toEqual(repeatOf(both[1]!.json() as Signed))
    else expect(both.find((response) => response.statusCode === 410)!.json()).toMatchObject({ error: { code: 'link_used' } })
    expect(await evidence(card)).toHaveLength(1)
  })

  /* The gap the race above only sometimes lands in, held open: the second press
   * has read an unspent link when the first one commits. */
  it.each([
    ['approve', 'approve'],
    ['reject', 'reject'],
    ['approve', 'reject'],
  ] as const)('a press overtaken by another (%s, then %s) is told about the answer, not a changed estimate', async (first, second) => {
    const card = await cardWithEstimate(nextNumber())
    const { token } = await sendLink(card)
    const challengeId = await proveThePhone(card, token)

    let recorded: Signed | undefined
    between.reads = async () => {
      recorded = await ok<Signed>(200, answer(card, token, challengeId, first))
    }
    const overtaken = await answer(card, token, challengeId, second)

    expect(recorded).toBeDefined()
    if (first === second) {
      expect(overtaken.statusCode, overtaken.body).toBe(200)
      expect(overtaken.json()).toEqual(repeatOf(recorded!))
    } else {
      expect(overtaken.statusCode, overtaken.body).toBe(410)
      expect(overtaken.json()).toMatchObject({ error: { code: 'link_used' } })
    }
    expect(await evidence(card)).toHaveLength(1)
  })

  it.each(['approve', 'reject', 'request_changes'] as const)('tells a repeated %s nothing the shop has done since', async (action) => {
    const card = await cardWithEstimate(nextNumber())
    const { token } = await sendLink(card)
    const challengeId = await proveThePhone(card, token)
    const first = await ok<Signed>(200, answer(card, token, challengeId, action))

    await admin`update estimates set total_halalas = total_halalas + 77700, status = 'draft' where id = ${card.estimateId}`
    expect(await ok(200, answer(card, token, challengeId, action))).toEqual(repeatOf(first))
    await admin`update estimates set total_halalas = total_halalas - 77700, status = ${first.estimateStatus!} where id = ${card.estimateId}`

    if (action === 'approve') {
      await ok(200, send('POST', `/estimates/${card.estimateId}/approve`, 'manager', {}))
      expect(await ok(200, answer(card, token, challengeId, action))).toEqual(repeatOf(first))
    }
  })

  it.each([
    ['the link has expired', 'expires_at'],
    ['a few minutes have passed', 'used_at'],
  ] as const)('does not repeat the answer once %s', async (_, column) => {
    for (const action of ['approve', 'request_changes'] as const) {
      const card = await cardWithEstimate(nextNumber())
      const { token } = await sendLink(card)
      const challengeId = await proveThePhone(card, token)
      await ok(200, answer(card, token, challengeId, action))
      await ok(200, answer(card, token, challengeId, action))
      await admin`update approval_links set ${admin(column)} = now() - interval '3 minutes' where estimate_id = ${card.estimateId}`
      await linkUsed(answer(card, token, challengeId, action))
    }
  })

  it('refuses a repeat that differs in any field', async () => {
    const drawn = { signatureShape: 'drawn', signatureSvgPath: 'M0 0L10 10', fullName: undefined, consent: undefined }

    const typed = await cardWithEstimate(nextNumber())
    const typedLink = await sendLink(typed)
    const typedCode = await proveThePhone(typed, typedLink.token)
    await ok(200, answer(typed, typedLink.token, typedCode, 'reject'))
    // Another estimate declined under another code is no part of this answer.
    const other = await cardWithEstimate(nextNumber())
    const otherLink = await sendLink(other)
    await ok(200, answer(other, otherLink.token, await proveThePhone(other, otherLink.token), 'reject', { reasonCategory: 'trust' }))
    for (const changed of [
      { fullName: 'Somebody Else' },
      { reasonCategory: 'trust' },
      { reason: 'Another reason' },
      drawn,
      { signatureSvgPath: 'M0 0L10 10' },
    ]) {
      await linkUsed(answer(typed, typedLink.token, typedCode, 'reject', changed))
    }
    await ok(200, answer(typed, typedLink.token, typedCode, 'reject'))

    const signed = await cardWithEstimate(nextNumber())
    const signedLink = await sendLink(signed)
    const signedCode = await proveThePhone(signed, signedLink.token)
    await ok(200, answer(signed, signedLink.token, signedCode, 'approve', drawn))
    await linkUsed(answer(signed, signedLink.token, signedCode, 'approve', { ...drawn, signatureSvgPath: 'M0 0L99 99' }))
    await linkUsed(answer(signed, signedLink.token, signedCode, 'approve', { ...drawn, fullName: 'Somebody Else' }))
    await linkUsed(answer(signed, signedLink.token, signedCode, 'approve', { ...drawn, reasonCategory: 'cost' }))
    await ok(200, answer(signed, signedLink.token, signedCode, 'approve', drawn))
  })

  it('never reads back another workshop’s evidence', async () => {
    const card = await cardWithEstimate(nextNumber())
    const { token } = await sendLink(card)
    const challengeId = await proveThePhone(card, token)

    /* The link is spent, and the only evidence naming it belongs to another
     * workshop: the worst a mix-up could leave. */
    const [link] = await admin<{ id: string }[]>`
      update approval_links set used_at = now(), consumed_by_action = 'approve' where estimate_id = ${card.estimateId} returning id`
    const other = ulid()
    await admin`insert into organizations (id, name, slug) values (${other}, 'Other Workshop', ${`other-${other.toLowerCase()}`})`
    const plant = (orgId: string, branchId: string | null) => admin`
      insert into approval_evidence (id, org_id, branch_id, approval_link_id, estimate_id, estimate_version, signature_shape, full_name, action, challenge_id)
      values (${ulid()}, ${orgId}, ${branchId}, ${link!.id}, ${card.estimateId}, 1, 'typed', ${card.customerName}, 'approve', ${challengeId})`
    await plant(other, null)
    await linkUsed(answer(card, token, challengeId, 'approve'))
    // The same row in the link's own workshop is read back, so the refusal above was the workshop.
    await plant(SEED.orgId, SEED.mainBranchId)
    await ok(200, answer(card, token, challengeId, 'approve'))
  })

  it('still says the estimate changed when the shop revised it and nobody answered', async () => {
    const card = await cardWithEstimate(nextNumber())
    const { token } = await sendLink(card)
    const challengeId = await proveThePhone(card, token)
    await admin`update estimates set notes = 'Revised by the shop' where id = ${card.estimateId}`
    const refused = await answer(card, token, challengeId, 'approve')
    expect(refused.statusCode, refused.body).toBe(410)
    expect(refused.json()).toMatchObject({ error: { messages: { en: expect.stringMatching(/estimate changed/) } } })
    expect(await evidence(card)).toHaveLength(0)
  })
})

describe('when the link cannot be used', () => {
  it('says an expired link expired, in both languages, and a new one works', async () => {
    const card = await cardWithEstimate(nextNumber())
    const { token } = await sendLink(card)
    await admin`update approval_links set expires_at = now() - interval '1 minute' where estimate_id = ${card.estimateId}`

    for (const response of [
      await send('GET', `/public/estimates/${token}`, null),
      await send('POST', `/public/estimates/${token}/request-otp`, null),
      await answer(card, token, ulid(), 'approve'),
    ]) {
      expect(response.statusCode, response.body).toBe(410)
      expect(response.json()).toMatchObject({
        error: { code: 'link_expired', messages: { en: expect.stringMatching(/expired/), ar: expect.stringMatching(/انتهت صلاحية/) } },
      })
    }

    await sendLink(card)
    const fresh = tokenInText(card.phone)
    expect(fresh).not.toBe(token)
    await ok(200, answer(card, fresh, await proveThePhone(card, fresh), 'approve'))
    expect((await estimateRow(card)).customer_signed_at).not.toBeNull()
  })

  it('reports a delivery the provider refused, and sending again goes through', async () => {
    const card = await cardWithEstimate(nextNumber())
    gateway.failNext()
    const failed = await sendLink(card)
    expect(failed.delivery.outcome).toBe('failed')
    expect((await estimateRow(card)).status).toBe('sent')

    const retried = await sendLink(card)
    expect(retried.delivery.outcome).toBe('accepted')
    expect(tokenInText(card.phone)).toBe(retried.token)
    // The failed attempt's link no longer opens; only the one that arrived does.
    expect((await send('GET', `/public/estimates/${failed.token}`, null)).statusCode).not.toBe(200)
  })

  it('says WhatsApp is the problem when the provider carries SMS only', async () => {
    const card = await cardWithEstimate(nextNumber())
    expect((await sendLink(card, 'whatsapp')).delivery.outcome).toBe('channel_unavailable')
    expect((await sendLink(card)).delivery.outcome).toBe('accepted')
  })

  it('texts nothing to a number that is not on the test list: neither the link nor the code', async () => {
    const card = await cardWithEstimate(REAL_CUSTOMER)
    const sentBefore = gateway.texts.length

    const issued = await sendLink(card)
    expect(issued.delivery.outcome).toBe('test_blocked')
    // The link can be read but not signed there, and the screen is told so.
    expect(issued.codeAvailable).toBe(false)
    /* Pressed twice each: the second one gets the same reason, not the resend
     * wait, because no code was made. */
    for (const ask of [
      () => send('POST', `/public/estimates/${issued.token}/request-otp`, null),
      () => send('POST', `/estimates/${card.estimateId}/request-approval-otp`, 'advisor'),
      () => send('POST', '/auth/request-otp', null, { channel: 'sms', destination: ANOTHER_CUSTOMER }),
    ]) {
      for (const response of [await ask(), await ask()]) {
        expect(response.statusCode, response.body).toBe(503)
        expect(response.json()).toMatchObject({ error: { messages: { ar: expect.stringMatching(/بيئة اختبار/) } } })
      }
    }
    const [challenges] = await admin<{ count: number }[]>`
      select count(*)::int as count from otp_challenges where destination in (${REAL_CUSTOMER}, ${ANOTHER_CUSTOMER})`
    expect(challenges!.count).toBe(0)

    expect(gateway.texts).toHaveLength(sentBefore)
    expect(gateway.texts.every((text) => TEST_NUMBERS.includes(text.to))).toBe(true)
  })
})

describe('a number a test environment may not text', () => {
  const REGISTERED = '+966555000997'
  const UNKNOWN = '+966555000996'
  const BLOCKED_CUSTOMER = { userId: ulid(), customerId: '' }
  let caseId = ''

  beforeAll(async () => {
    const customer = await customerWithCar(REGISTERED)
    BLOCKED_CUSTOMER.customerId = customer.customerId
    await admin`insert into users (id, org_id, branch_id, email, phone, name, role, customer_id, status)
                values (${BLOCKED_CUSTOMER.userId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`blocked-${ulid().toLowerCase()}@fixture.test`},
                        ${REGISTERED}, 'Blocked Customer', 'customer', ${customer.customerId}, 'active')`

    const references = {
      policyNo: 'MTR-7048821',
      claimRef: 'CLM-2026-704812',
      najmRef: 'RD26704455',
      lossDate: new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10),
    }
    const opened = await ok<{ _id: string }>(
      201,
      send('POST', '/repair-cases', 'accountant', {
        ...references,
        insurerName: 'Wadi Cooperative Insurance',
        insurerNameAr: 'الوادي للتأمين التعاوني',
        vehicleMake: 'Toyota Camry',
        vehicleYear: 2023,
        vehiclePlate: 'RKB 7821',
        vehicleVin: '4T1B11HK5PU704821',
        policyVin: '4T1B11HK5PU704821',
        policyPlate: 'RKB 7821',
        holderName: 'Policy Holder',
        holderIdLast4: '4471',
        holderPhone: REGISTERED,
        deductibleHalalas: 50_000,
      }),
    )
    caseId = opened._id
    await ok(200, send('POST', `/repair-cases/${caseId}/confirm-references`, 'accountant', references))
    await ok(200, send('POST', `/repair-cases/${caseId}/verify-holder`, 'accountant', { idLast4: '4471' }))
  }, 60_000)

  /** What the caller is told, without the request's own id. */
  const refusal = async (response: ReturnType<typeof send>) => {
    const refused = await response
    expect(refused.statusCode, refused.body).toBe(503)
    const { requestId: _, ...error } = (refused.json() as { error: Record<string, unknown> }).error
    expect(error).toMatchObject({ messages: { ar: expect.stringMatching(/بيئة اختبار/), en: expect.stringMatching(/test environment/) } })
    return error
  }
  const codesFor = async (phone: string) => {
    const [row] = await admin<{ count: number }[]>`select count(*)::int as count from otp_challenges where destination = ${phone}`
    return row!.count
  }

  it.each([
    [
      'registration',
      () =>
        send('POST', '/public/customers/register', null, {
          garageId: SEED.orgId,
          name: 'New Customer',
          phone: REGISTERED,
          email: 'blocked-registration@fixture.test',
          password: `Aa1!${ulid()}`,
        }),
    ],
    ['resend', () => send('POST', '/public/customers/resend-otp', null, { phone: REGISTERED })],
    [
      'customer PIN',
      async () => {
        const bearer = await harness.token('customer', { sub: BLOCKED_CUSTOMER.userId, customerId: BLOCKED_CUSTOMER.customerId })
        return send('POST', '/auth/customer/pin/request-otp', null, undefined, { authorization: `Bearer ${bearer}` })
      },
    ],
    ['repair case', () => send('POST', `/repair-cases/${caseId}/consent-otp/request`, 'accountant')],
  ])('%s: refused with the reason both times, and no code is made', async (_, ask) => {
    const sentBefore = gateway.texts.length
    expect(await refusal(ask())).toEqual(await refusal(ask()))
    expect(await codesFor(REGISTERED)).toBe(0)
    expect(gateway.texts).toHaveLength(sentBefore)
  })

  it('leaves no pending account behind a refused registration', async () => {
    const [row] = await admin<{ count: number }[]>`
      select count(*)::int as count from users where email = 'blocked-registration@fixture.test'`
    expect(row!.count).toBe(0)
  })

  it('refuses a registered number and an unknown one in the same words', async () => {
    for (const ask of [
      (phone: string) => send('POST', '/auth/request-otp', null, { channel: 'sms', destination: phone, purpose: 'login' }),
      (phone: string) => send('POST', '/public/customers/resend-otp', null, { phone }),
    ]) {
      expect(await refusal(ask(REGISTERED))).toEqual(await refusal(ask(UNKNOWN)))
    }
    expect(await codesFor(UNKNOWN)).toBe(0)
  })
})

describe('production', () => {
  it('does not start with a test list set', async () => {
    await expect(
      buildApp({
        db: harness.handle.db,
        env: { ...harness.env, APP_ENV: 'production' },
        integrationConfig: loadIntegrationConfig({ MESSAGING_TEST_RECIPIENTS: TEST_NUMBERS[0] }),
      }),
    ).rejects.toThrow(/MESSAGING_TEST_RECIPIENTS must be empty/)
  })
})
