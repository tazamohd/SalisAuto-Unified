/** A card leaves check-in only with its intake recorded, and inspection only
 *  with a result on every checklist point (D-230, D-231). Proves the server
 *  counts from its own records, names what is missing in both languages, takes
 *  a manager's exception as an act of its own, and never lets an ordinary
 *  reason or an automatic move past the gate. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { ulid } from 'ulid'
import { startHarness, type Harness } from './harness'
import { recordBefore, recordInspection } from './stage-records'
import { testPlate } from './plates'

let harness: Harness
let admin: ReturnType<typeof postgres>
let owner: string
let manager: string

type Refusal = { error: { field: string; messages: { en: string; ar: string } } }

function send(method: 'GET' | 'POST' | 'PUT' | 'PATCH', url: string, token: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const move = (jobId: string, to: string, token = owner, extra: Record<string, unknown> = {}) =>
  send('POST', `/jobs/${jobId}/transition`, token, { to, ...extra })
const stageOf = async (jobId: string) => ((await send('GET', `/jobs/${jobId}`, owner)).json() as { stage: string }).stage
const auditOf = (jobId: string, action: string) => admin<{ actor_id: string; reason: string | null; after: Record<string, unknown> }[]>`
  select actor_id, reason, after from audit_log
  where entity = 'job_card' and entity_id = ${jobId} and action = ${action} order by id`

async function openCard(extra: Record<string, unknown> = {}): Promise<string> {
  const body = { customerName: `Gate customer ${ulid()}`, vehiclePlate: testPlate(), vehicleLabel: 'Toyota Camry 2022', service: 'repair', ...extra }
  const created = await send('POST', '/jobs', owner, body)
  expect(created.statusCode, created.body).toBe(201)
  return (created.json() as { _id: string })._id
}

async function cardAt(stage: 'inspection' | 'estimate'): Promise<string> {
  const jobId = await openCard()
  for (const to of stage === 'inspection' ? ['inspection'] : ['inspection', 'estimate']) {
    const moved = await move(jobId, to, owner, await recordBefore(harness.app, owner, jobId, to))
    expect(moved.statusCode, moved.body).toBe(200)
  }
  return jobId
}

async function finding(jobId: string, category: string, item: string, severity: string): Promise<string> {
  const added = await send('POST', `/job-cards/${jobId}/inspection-findings`, owner, { category, item, severity })
  expect(added.statusCode, added.body).toBe(201)
  return (added.json() as { _id: string })._id
}

beforeAll(async () => {
  harness = await startHarness()
  admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
  owner = await harness.token('owner')
  manager = await harness.token('manager')
}, 120_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await harness?.close()
})

describe('check-in → inspection needs the intake (D-230)', () => {
  it('names what is missing in both languages, and an ordinary reason waives nothing', async () => {
    const jobId = await openCard()
    const refused = await move(jobId, 'inspection', owner, { reason: 'the customer is in a hurry' })
    expect(refused.statusCode).toBe(422)
    const { error } = refused.json() as Refusal
    expect(error.field).toBe('checkInComplete')
    for (const item of ['Odometer Reading', 'Fuel Level', "Customer's complaint"]) expect(error.messages.en).toContain(item)
    for (const item of ['قراءة العداد', 'مستوى الوقود', 'شكوى العميل']) expect(error.messages.ar).toContain(item)
    expect(await stageOf(jobId)).toBe('checkin')
  })

  it('counts the complaint the card was opened with, and what the same request records', async () => {
    const jobId = await openCard({ complaint: 'Brakes squeal' })
    const half = await move(jobId, 'inspection', owner, { intake: { odometerKm: 0 } })
    expect((half.json() as Refusal).error.messages.en).toBe(
      'Complete the check-in before the inspection. Still missing: Fuel Level.',
    )
    expect((await move(jobId, 'inspection', owner, { intake: { odometerKm: 0, fuelLevel: 'empty' } })).statusCode).toBe(200)
  })
})

describe('inspection → estimate needs every point (D-231)', () => {
  it('counts distinct points from the records, whatever the caller claims', async () => {
    const jobId = await cardAt('inspection')
    await recordInspection(harness.app, owner, jobId, ['Seats', 'Battery'])
    // The same point again, and a point that is not on the list, fill no gap.
    for (const item of ['Oil Level', 'Cup holder']) await finding(jobId, 'Engine & Transmission', item, 'ok')
    const refused = await move(jobId, 'estimate', owner, { reason: 'all 21 done' })
    expect(refused.statusCode).toBe(422)
    const { error } = refused.json() as Refusal
    expect(error.field).toBe('inspectionComplete')
    expect(error.messages.en).toContain('2 still missing: Battery, Seats.')
    expect(error.messages.ar).toContain('البطارية، المقاعد')

    // Not applicable is a result.
    await finding(jobId, 'Body & Interior', 'Seats', 'na')
    await finding(jobId, 'Electrical & Lighting', 'Battery', 'na')
    expect((await move(jobId, 'estimate')).statusCode).toBe(200)
    expect(await auditOf(jobId, 'override')).toHaveLength(0)
  })

  it('is not moved past by creating or approving an estimate early', async () => {
    const jobId = await openCard()
    const created = await send('POST', '/estimates', owner, {
      jobCardId: jobId,
      customerName: 'Early quote',
      vehicleLabel: 'Toyota Camry 2022',
      lines: [{ description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas: 40000 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    const estimateId = (created.json() as { _id: string })._id
    expect((await send('PATCH', `/estimates/${estimateId}`, owner, { status: 'sent' })).statusCode).toBe(200)
    await admin`update estimates set customer_signed_at = now(), customer_signature_channel = 'sms' where id = ${estimateId}`
    expect((await send('POST', `/estimates/${estimateId}/approve`, manager, {})).statusCode).toBe(200)
    expect(await stageOf(jobId)).toBe('checkin')
  })
})

describe('the exception', () => {
  it('lets a manager move on, with its own reason and its own audit entry', async () => {
    const jobId = await openCard()
    const moved = await move(jobId, 'inspection', manager, {
      reason: 'towed in',
      exception: { reason: 'Ignition dead, odometer unreadable' },
    })
    expect(moved.statusCode, moved.body).toBe(200)
    const [override] = await auditOf(jobId, 'override')
    expect(override).toMatchObject({
      reason: 'Ignition dead, odometer unreadable',
      after: { gate: 'checkInComplete', stage: 'inspection' },
    })
    expect(String(override!.after.waived)).toContain('Odometer Reading')
    expect((await auditOf(jobId, 'transition'))[0]).toMatchObject({ reason: 'towed in' })

    const quoted = await move(jobId, 'estimate', manager, { exception: { reason: 'Customer wants the quote only' } })
    expect(quoted.statusCode, quoted.body).toBe(200)
    expect(await auditOf(jobId, 'override')).toHaveLength(2)
  })

  it('writes no override entry when nothing had to be waived', async () => {
    const jobId = await openCard()
    const moved = await move(jobId, 'inspection', manager, {
      ...(await recordBefore(harness.app, owner, jobId, 'inspection')),
      exception: { reason: 'Not needed after all' },
    })
    expect(moved.statusCode, moved.body).toBe(200)
    expect(await auditOf(jobId, 'override')).toHaveLength(0)
  })

  it('needs a reason, a role above ordinary edit, and one of the two steps', async () => {
    const jobId = await openCard()
    expect((await move(jobId, 'inspection', manager, { exception: { reason: '   ' } })).statusCode).toBe(400)
    for (const role of ['advisor', 'frontdesk'] as const) {
      const refused = await move(jobId, 'inspection', await harness.token(role), { exception: { reason: 'In a hurry' } })
      expect(refused.statusCode, `${role}: ${refused.body}`).toBe(403)
    }
    expect(await stageOf(jobId)).toBe('checkin')

    const quoted = await cardAt('estimate')
    const refused = await move(quoted, 'repair', manager, { exception: { reason: 'Customer said yes by phone' } })
    expect(refused.statusCode).toBe(400)
    expect(await stageOf(quoted)).toBe('estimate')
  })

  it('does not pass a finding still waiting for its check', async () => {
    const jobId = await cardAt('inspection')
    const findingId = await finding(jobId, 'Brakes & Suspension', 'Brake Pads', 'urgent')
    await admin`
      update inspection_findings
      set review_status = 'check_requested', check_requested_by = created_by, check_requested_at = now()
      where id = ${findingId}`
    const refused = await move(jobId, 'estimate', manager, { exception: { reason: 'Quote now' } })
    expect(refused.statusCode).toBe(422)
    expect(refused.json()).toMatchObject({ error: { field: 'findingsReviewed' } })
  })
})

describe('a garage that switched the two gates off', () => {
  it('moves the card with nothing recorded', async () => {
    const keys = ['workshop.gateCheckInComplete', 'workshop.gateInspectionComplete']
    for (const key of keys) {
      const set = await send('PUT', `/org-decisions/${key}`, owner, { value: false })
      expect(set.statusCode, set.body).toBe(200)
    }
    const jobId = await openCard()
    expect((await move(jobId, 'inspection')).statusCode).toBe(200)
    expect((await move(jobId, 'estimate')).statusCode).toBe(200)
  })
})
