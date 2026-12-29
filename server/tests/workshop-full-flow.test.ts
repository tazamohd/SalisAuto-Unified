/** Workshop flow phase 8: one job card, check-in to closed, with every gate on.
 *
 *  `stage-gates.test.ts` proves each gate in isolation and writes two facts
 *  (the customer's signature, the delivery sign-off) as the database owner.
 *  This file proves the same flow end to end: every step goes through its
 *  own route, by the role that takes it at a garage. The walk presets nothing —
 *  no gate is switched off, and no row is written behind a route's back; only
 *  the two tests about a switched-off gate set one, and put it back.
 *
 *    advisor     opens the card, checks it in, records a finding and asks for
 *                a supervisor check, drafts the estimate, prices the finding
 *                onto it, sends the approval link, captures the delivery
 *                sign-off, issues the gate pass
 *    manager     decides the finding, approves the estimate, assigns the bay
 *    customer    opens the link, proves the phone with the SMS code, signs
 *    technician  marks every approved line done, hands over to QC
 *    qc          records the pass and releases the car to delivery
 *    accountant  raises the invoice from the estimate, issues it, takes payment
 *
 *  The customer signs before the shop approves. Through the link that is the
 *  only order: a link is never issued on an approved estimate, and approving
 *  moves the version a link is bound to.
 *
 *  The three automatic moves — the estimate approved and signed, the invoice
 *  issued, the payment and the sign-off both in — are asserted in the audit
 *  trail under the `workshop-flow` system actor, not the person whose action
 *  triggered them.
 *
 *  Phase 6 on the same walk: the gate pass is refused while the invoice is
 *  open (D-221) and issued once it is paid, and the close writes the vehicle's
 *  `last_service_at`. The hand close by a manager has its own test below.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { recordInspection } from './stage-records'
import { ulid } from 'ulid'
import { memoryTransport, type MemoryTransport } from '../src/auth/otp'
import { insertUser, presetOrgDecisions, startHarness, SEED, type Harness } from './harness'
import { asOrg } from './signing-fixtures'

let harness: Harness
let admin: ReturnType<typeof postgres>
let sms: MemoryTransport

const API = '/api/v1'
const LINE = { description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas: 40000 }

/** One token per role that takes a step; the technician is the seeded user
 *  who maps to a `technicians` row, so the own-scope RLS policy sees the card
 *  once it is assigned to him. */
const tokens = {} as Record<'advisor' | 'manager' | 'technician' | 'qc' | 'accountant', string>
const ACTOR = {
  advisor: '01JFULLFLOWADVISOR00000001',
  manager: '01JFULLFLOWMANAGER00000001',
  technician: SEED.techUserId,
  qc: '01JFULLFLOWQCINSPECTOR0001',
  system: 'workshop-flow',
} as const
let saeedTechId: string

type Role = keyof typeof tokens
type Stage = 'checkin' | 'inspection' | 'estimate' | 'repair' | 'qc' | 'delivery' | 'invoiced' | 'closed'

function send(method: 'GET' | 'POST' | 'PATCH', url: string, role: Role | null, body?: unknown, headers: Record<string, string> = {}) {
  return harness.app.inject({
    method,
    url: `${API}${url}`,
    headers: {
      ...(role ? { authorization: `Bearer ${tokens[role]}` } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers,
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const BOUNDARY = '----workshopFullFlowBoundary'
/** A one-file multipart body, the way `delivery-signoff.test.ts` and
 *  `inspection-findings.test.ts` build one. The bytes are a PNG signature
 *  header: the routes check the declared type and size, not the pixels. */
function upload(url: string, role: Role) {
  const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const head = `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="evidence.png"\r\nContent-Type: image/png\r\n\r\n`
  return harness.app.inject({
    method: 'POST',
    url: `${API}${url}`,
    headers: { authorization: `Bearer ${tokens[role]}`, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
    payload: Buffer.concat([Buffer.from(head), bytes, Buffer.from(`\r\n--${BOUNDARY}--\r\n`)]),
  })
}

const move = (card: Card, to: Stage, role: Role, extra: Record<string, unknown> = {}) =>
  send('POST', `/jobs/${card.jobId}/transition`, role, { to, ...extra })
const stageOf = async (card: Card): Promise<string> =>
  ((await send('GET', `/jobs/${card.jobId}`, 'manager')).json() as { stage: string }).stage

/** What the walk has created so far for one card. */
interface Card {
  jobId: string
  vehicleId: string
  customerName: string
  phone: string
  findingId?: string
  estimateId?: string
  invoiceId?: string
}

/* ── The steps, in the order a garage takes them ───────────────────────── */

/** Each card gets its own customer, so each has its own phone for the approval code. */
let cardsOpened = 0

/** The advisor registers the customer and the car and opens the card. */
async function openCard(): Promise<Card> {
  const stamp = ulid()
  const customerName = `Full flow ${stamp}`
  const customer = await send('POST', '/customers', 'advisor', {
    name: customerName,
    phone: `+9665${String(Date.now()).slice(-5)}${String(++cardsOpened).padStart(3, '0')}`,
  })
  expect(customer.statusCode, customer.body).toBe(201)
  const customerId = (customer.json() as { _id: string })._id
  const vehicle = await send('POST', '/vehicles', 'advisor', {
    plate: `FF${stamp.slice(-8)}`,
    plateOther: true,
    makeModel: 'Toyota Camry 2022',
    customerId,
    mileageKm: 48213,
  })
  expect(vehicle.statusCode, vehicle.body).toBe(201)
  const vehicleId = (vehicle.json() as { _id: string })._id
  const job = await send('POST', '/jobs', 'advisor', {
    customerId,
    vehicleId,
    customerName,
    vehicleLabel: 'Toyota Camry 2022',
    service: 'repair',
    complaint: 'Grinding noise when braking.',
  })
  expect(job.statusCode, job.body).toBe(201)
  // The phone the approval code goes to, exactly as the customer row stores it.
  const [row] = await admin<{ phone: string }[]>`select phone from customers where id = ${customerId}`
  return { jobId: (job.json() as { _id: string })._id, vehicleId, customerName, phone: row!.phone }
}

async function checkIn(card: Card): Promise<void> {
  const intake = { odometerKm: 48_213, fuelLevel: 'half' }
  const moved = await move(card, 'inspection', 'advisor', { intake })
  expect(moved.statusCode, moved.body).toBe(200)
}

/** A finding with its photo, sent to a supervisor: worth telling the customer? */
async function findingAwaitingCheck(card: Card): Promise<void> {
  const finding = await send('POST', `/job-cards/${card.jobId}/inspection-findings`, 'advisor', {
    category: 'Brakes',
    categoryAr: 'الفرامل',
    item: 'Front discs scored',
    itemAr: 'أقراص أمامية مخدوشة',
    severity: 'urgent',
  })
  expect(finding.statusCode, finding.body).toBe(201)
  card.findingId = (finding.json() as { _id: string })._id
  const photo = await upload(`/inspection-findings/${card.findingId}/media?stage=before`, 'advisor')
  expect(photo.statusCode, photo.body).toBe(201)
  const asked = await send('POST', `/inspection-findings/${card.findingId}/request-check`, 'advisor', { note: 'Tell the customer?' })
  expect(asked.statusCode, asked.body).toBe(200)
}

/** A different person from the one who asked decides it (segregation of duties). */
async function supervisorDecides(card: Card): Promise<void> {
  const decided = await send('POST', `/inspection-findings/${card.findingId}/supervisor-decision`, 'manager', { decision: 'approve' })
  expect(decided.statusCode, decided.body).toBe(200)
}

async function toEstimate(card: Card): Promise<void> {
  await recordInspection(harness.app, tokens.advisor, card.jobId)
  const moved = await move(card, 'estimate', 'advisor')
  expect(moved.statusCode, moved.body).toBe(200)
}

/** The estimate, opened from the card, with the approved finding priced onto it. */
async function draftEstimate(card: Card): Promise<void> {
  const created = await send('POST', '/estimates', 'advisor', {
    jobCardId: card.jobId,
    customerName: card.customerName,
    vehicleLabel: 'Toyota Camry 2022',
    lines: [LINE],
  })
  expect(created.statusCode, created.body).toBe(201)
  card.estimateId = (created.json() as { _id: string })._id
  const released = await send('POST', `/inspection-findings/${card.findingId}/advisor-release`, 'advisor', {
    estimateId: card.estimateId,
    customerNote: 'The front discs are scored and should be replaced with the pads.',
    lineDescription: 'Front brake discs',
    lineDescriptionAr: 'أقراص الفرامل الأمامية',
    lineKind: 'part',
    priceHalalas: 15000,
    costHalalas: 10000,
  })
  expect(released.statusCode, released.body).toBe(200)
  /* SAL-11: the quote is priced first and put forward second — a decision may
   * only be made on an estimate that was sent to the customer, so the estimate
   * goes to `sent` here, before the customer is asked to sign it. */
  const sent = await send('PATCH', `/estimates/${card.estimateId}`, 'advisor', { status: 'sent' })
  expect(sent.statusCode, sent.body).toBe(200)
}

/** The link goes to the customer's phone; they prove it with the SMS code and sign. */
async function customerSigns(card: Card): Promise<void> {
  const issued = await send('POST', `/estimates/${card.estimateId}/issue-approval-link`, 'advisor', {})
  expect(issued.statusCode, issued.body).toBe(201)
  const token = encodeURIComponent((issued.json() as { token: string }).token)

  const page = await send('GET', `/public/estimates/${token}`, null)
  expect(page.statusCode, page.body).toBe(200)
  expect((page.json() as { lines: unknown[] }).lines).toHaveLength(2)

  sms.clear()
  const requested = await send('POST', `/public/estimates/${token}/request-otp`, null)
  expect(requested.statusCode, requested.body).toBe(202)
  const { challengeId } = requested.json() as { challengeId: string }
  const code = sms.codeFor(card.phone)
  expect(code).toMatch(/^\d{6}$/)
  const verified = await send('POST', `/public/estimates/${token}/verify-otp`, null, { challengeId, code })
  expect(verified.statusCode, verified.body).toBe(200)

  const signed = await send('POST', `/public/estimates/${token}/sign`, null, {
    action: 'approve',
    signatureShape: 'typed',
    fullName: card.customerName,
    consent: true,
    challengeId,
  })
  expect(signed.statusCode, signed.body).toBe(200)
  // The customer's acceptance; the shop's approval is still its own step.
  expect((signed.json() as { estimateStatus: string }).estimateStatus).not.toBe('approved')
}

async function shopApproves(card: Card): Promise<void> {
  const approved = await send('POST', `/estimates/${card.estimateId}/approve`, 'manager', {})
  expect(approved.statusCode, approved.body).toBe(200)
}

async function assignSaeed(card: Card): Promise<void> {
  const assigned = await send('POST', `/jobs/${card.jobId}/assign`, 'manager', { techId: saeedTechId })
  expect(assigned.statusCode, assigned.body).toBe(200)
}

/** The technician marks every approved line done — the estimate's line and the finding's. */
async function finishWork(card: Card, lineCount = 2): Promise<void> {
  const lines = await send('GET', `/jobs/${card.jobId}/work-lines`, 'technician')
  expect(lines.statusCode, lines.body).toBe(200)
  const rows = (lines.json() as { rows: { lineId: string; done: boolean }[] }).rows
  expect(rows).toHaveLength(lineCount)
  for (const line of rows) {
    const done = await send('POST', `/jobs/${card.jobId}/work-lines/${line.lineId}/done`, 'technician', {})
    expect(done.statusCode, done.body).toBe(200)
  }
}

async function toQc(card: Card): Promise<void> {
  const moved = await move(card, 'qc', 'technician')
  expect(moved.statusCode, moved.body).toBe(200)
}

async function qcPasses(card: Card): Promise<void> {
  const list = await send('GET', '/workshop/qc-checklist', 'qc')
  expect(list.statusCode, list.body).toBe(200)
  const { items } = list.json() as { items: { key: string }[] }
  const recorded = await send('POST', `/jobs/${card.jobId}/qc-result`, 'qc', {
    result: 'pass',
    items: items.map((item) => ({ key: item.key, passed: true })),
  })
  expect(recorded.statusCode, recorded.body).toBe(201)
}

async function toDelivery(card: Card): Promise<void> {
  const moved = await move(card, 'delivery', 'qc')
  expect(moved.statusCode, moved.body).toBe(200)
}

/** The invoice is raised from the approved estimate and issued. */
async function invoiceIssued(card: Card): Promise<void> {
  const dueDate = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10)
  const raised = await send('POST', `/estimates/${card.estimateId}/invoice`, 'accountant', { dueDate }, {
    'idempotency-key': `full-flow-invoice-${card.estimateId}`,
  })
  expect(raised.statusCode, raised.body).toBe(201)
  card.invoiceId = (raised.json() as { _id: string })._id
  const issued = await send('POST', `/invoices/${card.invoiceId}/issue`, 'accountant')
  expect(issued.statusCode, issued.body).toBe(200)
}

async function paidInFull(card: Card): Promise<void> {
  const invoice = (await send('GET', `/invoices/${card.invoiceId}`, 'accountant')).json() as { balanceHalalas: number }
  expect(invoice.balanceHalalas).toBeGreaterThan(0)
  const paid = await send('POST', `/invoices/${card.invoiceId}/payments`, 'accountant', {
    amountHalalas: invoice.balanceHalalas,
    method: 'Cash',
  }, { 'idempotency-key': `full-flow-payment-${card.invoiceId}` })
  expect(paid.statusCode, paid.body).toBe(201)
}

/** The exit code the customer shows at the barrier (phase 6, D-221). */
const issueGatePass = (card: Card) => send('POST', `/job-cards/${card.jobId}/gate-pass`, 'advisor', {})

async function lastServiceAt(card: Card): Promise<Date | null> {
  const [row] = await admin<{ last_service_at: Date | null }[]>`select last_service_at from vehicles where id = ${card.vehicleId}`
  return row?.last_service_at ?? null
}

async function deliverySignedOff(card: Card): Promise<void> {
  const signed = await upload(`/job-cards/${card.jobId}/delivery-signoff`, 'advisor')
  expect(signed.statusCode, signed.body).toBe(201)
}

/** A card walked through the real routes to `stage`, every gate satisfied the way the walk satisfies it. */
async function cardAt(stage: Exclude<Stage, 'checkin' | 'closed'>): Promise<Card> {
  const card = await openCard()
  await checkIn(card)
  await findingAwaitingCheck(card)
  if (stage === 'inspection') return card
  await supervisorDecides(card)
  await toEstimate(card)
  await draftEstimate(card)
  if (stage === 'estimate') return card
  await customerSigns(card)
  await shopApproves(card)
  expect(await stageOf(card)).toBe('repair')
  await assignSaeed(card)
  if (stage === 'repair') return card
  await finishWork(card)
  await toQc(card)
  if (stage === 'qc') return card
  await qcPasses(card)
  await toDelivery(card)
  if (stage === 'delivery') return card
  await invoiceIssued(card)
  expect(await stageOf(card)).toBe('invoiced')
  return card
}

function expectGate(response: { statusCode: number; body: string; json: () => unknown }, field: string): void {
  expect(response.statusCode, response.body).toBe(422)
  expect(response.json()).toMatchObject({ error: { field } })
}

beforeAll(async () => {
  sms = memoryTransport()
  harness = await startHarness({ otpTransport: sms })
  admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
  tokens.advisor = await harness.token('advisor', { sub: ACTOR.advisor })
  tokens.manager = await harness.token('manager', { sub: ACTOR.manager })
  tokens.technician = await harness.token('technician', { sub: SEED.techUserId })
  tokens.qc = await harness.token('qc', { sub: ACTOR.qc })
  tokens.accountant = await harness.token('accountant')
  const [saeed] = await admin<{ id: string }[]>`
    select id from technicians where user_id = ${SEED.techUserId} and deleted_at is null limit 1
  `
  if (!saeed) throw new Error('the seed carries no technician row for the demo technician user')
  saeedTechId = saeed.id
  // Every gate on: the garage has decided nothing, and unset means on (D-214..D-220).
  const [decided] = await admin<{ n: number }[]>`
    select count(*)::int as n from org_decisions where org_id = ${SEED.orgId} and key like 'workshop.gate%'
  `
  expect(decided?.n).toBe(0)
}, 120_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await harness?.close()
})

describe('one job card, check-in to closed, every gate on', () => {
  it('walks every stage through its own route and role, and the system makes the three automatic moves', async () => {
    const card = await openCard()
    expect(await stageOf(card)).toBe('checkin')

    await checkIn(card)
    expect(await stageOf(card)).toBe('inspection')

    // The finding waits on a supervisor; the estimate waits on the finding.
    await findingAwaitingCheck(card)
    expectGate(await move(card, 'estimate', 'advisor'), 'findingsReviewed')
    await supervisorDecides(card)
    await toEstimate(card)
    expect(await stageOf(card)).toBe('estimate')

    await draftEstimate(card)
    await customerSigns(card)
    // Signed by the customer, not yet approved by the shop: the card waits.
    expect(await stageOf(card)).toBe('estimate')
    await shopApproves(card)
    expect(await stageOf(card)).toBe('repair')

    await assignSaeed(card)
    await finishWork(card)
    await toQc(card)
    expect(await stageOf(card)).toBe('qc')

    await qcPasses(card)
    await toDelivery(card)
    expect(await stageOf(card)).toBe('delivery')

    await invoiceIssued(card)
    expect(await stageOf(card)).toBe('invoiced')

    // The car does not leave while the invoice is open (D-221).
    expectGate(await issueGatePass(card), 'gatePassRequiresPayment')

    await paidInFull(card)
    // Paid, not yet handed over: the card stays invoiced until the sign-off.
    expect(await stageOf(card)).toBe('invoiced')
    const pass = await issueGatePass(card)
    expect(pass.statusCode, pass.body).toBe(201)
    expect((pass.json() as { code: string }).code).toMatch(/^[0-9A-Z]+$/)

    expect(await lastServiceAt(card)).toBeNull()
    await deliverySignedOff(card)
    expect(await stageOf(card)).toBe('closed')

    // The closed card is the vehicle's latest service, written by the system's close.
    const serviced = await lastServiceAt(card)
    expect(serviced).not.toBeNull()
    expect(Math.abs(serviced!.getTime() - Date.now())).toBeLessThan(60_000)
    const [vehicleAudit] = await admin<{ actor_id: string | null; reason: string | null }[]>`
      select actor_id, reason from audit_log where entity = 'vehicle' and entity_id = ${card.vehicleId} and action = 'update'
      order by ts desc, id desc limit 1
    `
    expect(vehicleAudit).toMatchObject({ actor_id: ACTOR.system })
    expect(vehicleAudit?.reason).toMatch(/closed/)

    const trail = await admin<{ actor_id: string | null; reason: string | null; after: { stage: string } }[]>`
      select actor_id, reason, after from audit_log
      where entity = 'job_card' and entity_id = ${card.jobId} and action = 'transition'
      order by ts, id
    `
    expect(trail.map((row) => [row.after.stage, row.actor_id, row.reason])).toEqual([
      ['inspection', ACTOR.advisor, null],
      ['estimate', ACTOR.advisor, null],
      ['repair', ACTOR.system, 'automatic: estimate approved and signed'],
      ['qc', ACTOR.technician, null],
      ['delivery', ACTOR.qc, null],
      ['invoiced', ACTOR.system, 'automatic: invoice issued'],
      ['closed', ACTOR.system, 'automatic: delivery signed off'],
    ])

    // QC was passed by the inspector, not by the technician who did the work.
    const [job] = await admin<{ qc_passed_by: string | null; status: string }[]>`
      select qc_passed_by, status from job_cards where id = ${card.jobId}
    `
    expect(job).toMatchObject({ qc_passed_by: ACTOR.qc, status: 'delivered' })
  })
})

describe('one job card, check-in to closed, without one text message', () => {
  it('takes a line the staff declined and a signature recorded on the customer’s behalf', async () => {
    /* Whoever signs for a customer must be a real account (0187's FK). */
    await asOrg(harness.handle, SEED.orgId, async (tx) => {
      for (const role of ['advisor', 'manager'] as const) {
        await insertUser(tx, { id: ACTOR[role], role, name: `Full flow ${role}`, branchId: SEED.mainBranchId })
      }
    })
    sms.clear()
    const card = await openCard()
    await checkIn(card)
    await findingAwaitingCheck(card)
    await supervisorDecides(card)
    await toEstimate(card)
    await draftEstimate(card)

    /* The customer said no to one line at the desk; the manager declines it. */
    const lines = await admin<{ id: string; description: string }[]>`
      select id, description from estimate_lines where estimate_id = ${card.estimateId!} and deleted_at is null
    `
    expect(lines).toHaveLength(2)
    const discs = lines.find((line) => line.description === 'Front brake discs')!
    const decline = { reasonCategory: 'cost', reasonNotes: 'Will replace the discs next visit.' }
    const url = `/estimates/${card.estimateId}/lines/${discs.id}/decline`
    expect((await send('POST', url, 'advisor', decline)).statusCode).toBe(403)
    const declined = await send('POST', url, 'manager', decline)
    expect(declined.statusCode, declined.body).toBe(201)
    const list = await send('GET', `/declined-jobs?estimateId=${card.estimateId}`, 'advisor')
    expect(list.statusCode, list.body).toBe(200)
    expect((list.json() as { rows: unknown[] }).rows).toMatchObject([
      { estimateLineId: discs.id, jobCardId: card.jobId, status: 'declined', ...decline },
    ])

    await shopApproves(card)
    expect(await stageOf(card)).toBe('estimate')
    /* Whoever approved may not also sign for the customer. */
    const consent = { note: 'Customer agreed in person at the service desk.', method: 'in_person' }
    const own = await send('POST', `/estimates/${card.estimateId}/sign-on-behalf`, 'manager', consent)
    expect(own.statusCode, own.body).toBe(403)
    const signed = await send('POST', `/estimates/${card.estimateId}/sign-on-behalf`, 'advisor', consent)
    expect(signed.statusCode, signed.body).toBe(200)
    expect(await stageOf(card)).toBe('repair')

    await assignSaeed(card)
    await finishWork(card, 1)
    await toQc(card)
    await qcPasses(card)
    await toDelivery(card)
    await invoiceIssued(card)
    /* The invoice charges the kept line only: 400.00 and 15% VAT. */
    const invoice = (await send('GET', `/invoices/${card.invoiceId}`, 'accountant')).json() as { balanceHalalas: number }
    expect(invoice.balanceHalalas).toBe(46_000)
    await paidInFull(card)
    await deliverySignedOff(card)
    expect(await stageOf(card)).toBe('closed')

    expect(sms.codeFor(card.phone)).toBeUndefined()
    expect(sms.messagesFor(card.phone)).toEqual([])
  })
})

describe('each gate refuses its move with its own field (422)', () => {
  it('inspection → estimate waits for the finding under review (findingsReviewed)', async () => {
    const card = await cardAt('inspection')
    expectGate(await move(card, 'estimate', 'advisor'), 'findingsReviewed')
    expect(await stageOf(card)).toBe('inspection')
  })

  it('estimate → repair waits for the shop’s approval after the customer signed (customerApproval)', async () => {
    const card = await cardAt('estimate')
    expectGate(await move(card, 'repair', 'advisor'), 'customerApproval')
    await customerSigns(card)
    expectGate(await move(card, 'repair', 'advisor'), 'customerApproval')
    expect(await stageOf(card)).toBe('estimate')
  })

  it('repair → qc waits for every approved line to be done (workDone)', async () => {
    const card = await cardAt('repair')
    expectGate(await move(card, 'qc', 'technician'), 'workDone')
    expect(await stageOf(card)).toBe('repair')
  })

  it('qc → delivery waits for a recorded pass (qcRecorded)', async () => {
    const card = await cardAt('qc')
    expectGate(await move(card, 'delivery', 'qc'), 'qcRecorded')
    expect(await stageOf(card)).toBe('qc')
  })

  it('delivery → invoiced waits for an issued invoice (invoiceIssued)', async () => {
    const card = await cardAt('delivery')
    expectGate(await move(card, 'invoiced', 'manager'), 'invoiceIssued')
    expect(await stageOf(card)).toBe('delivery')
  })

  it('invoiced → closed waits for payment in full and the sign-off (paidAndSignedOff)', async () => {
    const card = await cardAt('invoiced')
    expectGate(await move(card, 'closed', 'manager'), 'paidAndSignedOff')
    await paidInFull(card)
    expectGate(await move(card, 'closed', 'manager'), 'paidAndSignedOff')
    expect(await stageOf(card)).toBe('invoiced')
  })
})

describe('a gate the garage switched off', () => {
  it('lets the move through that the gate would have refused', async () => {
    const card = await cardAt('repair')
    expectGate(await move(card, 'qc', 'technician'), 'workDone')

    await presetOrgDecisions(harness.env, { 'workshop.gateWorkDone': false })
    try {
      const moved = await move(card, 'qc', 'technician')
      expect(moved.statusCode, moved.body).toBe(200)
      expect(await stageOf(card)).toBe('qc')
    } finally {
      await admin`delete from org_decisions where org_id = ${SEED.orgId} and key = 'workshop.gateWorkDone'`
    }
  })
})

describe('closing a card by hand (phase 6)', () => {
  /* With every gate on, a card walked through the real routes never needs a
   * hand close: the payment and the sign-off each move it to closed by
   * themselves, whichever lands last. The hand close is for the garage that
   * switched the paid-and-signed-off gate (D-218) off, so that is where the
   * successful close is proven; the refusals are proven with the gate on. */
  it('refuses a technician and the QC inspector, holds an advisor and a manager to the gate, and lets the manager close once the garage switched it off', async () => {
    const card = await cardAt('invoiced')

    // Edit without approve (`jobcards: 've'`) cannot close a card.
    const byTechnician = await move(card, 'closed', 'technician')
    expect(byTechnician.statusCode, byTechnician.body).toBe(403)
    // The QC inspector holds approve to pass QC, not to sign the job off.
    const byQc = await move(card, 'closed', 'qc')
    expect(byQc.statusCode, byQc.body).toBe(403)
    // An advisor and a manager may, but not past the gate.
    expectGate(await move(card, 'closed', 'advisor'), 'paidAndSignedOff')
    expectGate(await move(card, 'closed', 'manager'), 'paidAndSignedOff')
    expect(await lastServiceAt(card)).toBeNull()

    await presetOrgDecisions(harness.env, { 'workshop.gatePaidAndSignedOff': false })
    try {
      const closed = await send('POST', `/jobs/${card.jobId}/transition`, 'manager', { to: 'closed', reason: 'Collected on account' })
      expect(closed.statusCode, closed.body).toBe(200)
      expect(await stageOf(card)).toBe('closed')
      expect(await lastServiceAt(card)).not.toBeNull()

      const [audit] = await admin<{ actor_id: string | null; reason: string | null }[]>`
        select actor_id, reason from audit_log
        where entity = 'job_card' and entity_id = ${card.jobId} and action = 'transition'
        order by ts desc, id desc limit 1
      `
      expect(audit).toMatchObject({ actor_id: ACTOR.manager, reason: 'Collected on account' })
    } finally {
      await admin`delete from org_decisions where org_id = ${SEED.orgId} and key = 'workshop.gatePaidAndSignedOff'`
    }
  })
})
