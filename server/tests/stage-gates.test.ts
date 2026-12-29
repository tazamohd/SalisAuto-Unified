/** Workshop flow phase 2: the stage gates and the automatic moves, end to end.
 *
 *  The gate rule itself is pure and proven in `packages/contract/test/
 *  stage-gates.test.ts`. This file proves the server counts the right facts,
 *  refuses the move with the gate's field, honours a garage that switched a
 *  gate off, and moves the card by itself when the event that finishes its
 *  stage happens — never past a gate, and never when the card is elsewhere.
 *
 *  Two facts are written as the database owner rather than through their own
 *  routes, because those routes are proven in their own suites and need
 *  infrastructure this one does not: the customer's signature (an SMS code,
 *  `estimate-otp.test.ts`) and the delivery sign-off (a signature upload,
 *  `delivery-signoff.test.ts`).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { ulid } from 'ulid'
import { presetOrgDecisions, startHarness, SEED, type Harness } from './harness'
import { recordBefore } from './stage-records'
import { withTenant } from '../src/db/tenant'
import { publicPrincipal } from '../src/services/approval-link-service'
import { autoAdvanceJob } from '../src/modules/stage-gates/stage-gates.service'
import { testPlate } from './plates'

let harness: Harness
let admin: ReturnType<typeof postgres>
let owner: string
let manager: string

const API = '/api/v1'
const LINE = { description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas: 40000 }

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

const move = (jobId: string, to: string, token = owner) => send('POST', `/jobs/${jobId}/transition`, token, { to })
const stageOf = async (jobId: string) => ((await send('GET', `/jobs/${jobId}`, owner)).json() as { stage: string }).stage

/** The move, with the records its gate needs made first. */
const moveRecorded = async (jobId: string, to: string) =>
  send('POST', `/jobs/${jobId}/transition`, owner, { to, ...(await recordBefore(harness.app, owner, jobId, to)) })

/** A job card opened and walked to `stage` along legal edges, with the gates
 *  each edge needs satisfied the way a garage would satisfy them. */
async function jobAt(stage: 'inspection' | 'estimate' | 'repair' | 'qc' | 'delivery'): Promise<{ jobId: string; customerName: string }> {
  const customerName = `Gate customer ${ulid()}`
  const created = await send('POST', '/jobs', owner, {
    customerName,
    vehiclePlate: testPlate(), vehicleLabel: 'Toyota Camry 2022',
    service: 'repair',
  })
  expect(created.statusCode, created.body).toBe(201)
  const jobId = (created.json() as { _id: string })._id
  expect((await moveRecorded(jobId, 'inspection')).statusCode).toBe(200)
  if (stage === 'inspection') return { jobId, customerName }
  expect((await moveRecorded(jobId, 'estimate')).statusCode).toBe(200)
  if (stage === 'estimate') return { jobId, customerName }

  const estimateId = await estimateFor(jobId, customerName)
  await signAsCustomer(estimateId)
  // The shop's approval completes the pair: the card moves to repair by itself.
  expect((await send('POST', `/estimates/${estimateId}/approve`, manager, {})).statusCode).toBe(200)
  expect(await stageOf(jobId)).toBe('repair')
  if (stage === 'repair') return { jobId, customerName }
  await finishAllLines(jobId)
  expect((await move(jobId, 'qc')).statusCode).toBe(200)
  if (stage === 'qc') return { jobId, customerName }
  await recordQc(jobId, 'pass')
  expect((await move(jobId, 'delivery', manager)).statusCode).toBe(200)
  return { jobId, customerName }
}

type WorkLines = { rows: { lineId: string; done: boolean }[] }

/** Marks every approved line on the card done, as the technician does. */
async function finishAllLines(jobId: string): Promise<void> {
  const lines = (await send('GET', `/jobs/${jobId}/work-lines`, owner)).json() as WorkLines
  for (const line of lines.rows) {
    const done = await send('POST', `/jobs/${jobId}/work-lines/${line.lineId}/done`, owner, {})
    expect(done.statusCode, done.body).toBe(200)
  }
}

/** One QC attempt on the garage's checklist: every item passed for a pass,
 *  the first item failed (with the reason) for a return. */
async function recordQc(jobId: string, result: 'pass' | 'return', notes = 'Brake judder on the test drive') {
  const { items } = (await send('GET', '/workshop/qc-checklist', manager)).json() as { items: { key: string }[] }
  const recorded = await send('POST', `/jobs/${jobId}/qc-result`, manager, {
    result,
    items: items.map((item, index) => ({ key: item.key, passed: result === 'pass' || index > 0 })),
    ...(result === 'return' ? { notes } : {}),
  })
  expect(recorded.statusCode, recorded.body).toBe(201)
  return recorded
}

async function estimateFor(jobId: string, customerName: string): Promise<string> {
  const created = await send('POST', '/estimates', owner, {
    jobCardId: jobId,
    customerName,
    vehicleLabel: 'Toyota Camry 2022',
    lines: [LINE],
  })
  expect(created.statusCode, created.body).toBe(201)
  const estimateId = (created.json() as { _id: string })._id
  /* SAL-11: a decision may only be made on a quote that was put forward, so the
   * estimate is sent before anything approves or declines it — the order the
   * workflow actually runs in. */
  const sent = await send('PATCH', `/estimates/${estimateId}`, owner, { status: 'sent' })
  expect(sent.statusCode, sent.body).toBe(200)
  return estimateId
}

/** The customer's signature, as `POST /estimates/:id/otp/verify` records it. */
async function signAsCustomer(estimateId: string): Promise<void> {
  await admin`update estimates set customer_signed_at = now(), customer_signature_channel = 'sms' where id = ${estimateId}`
}

/** The delivery sign-off row, as `POST /job-cards/:id/delivery-signoff` records it. */
async function signOffDelivery(jobId: string, customerName: string): Promise<void> {
  await admin`
    insert into delivery_signoffs (id, org_id, branch_id, job_card_id, signed_by_name, agreed_at, storage_key, mime_type, size_bytes)
    select ${ulid()}, org_id, branch_id, id, ${customerName}, now(), ${`test/${ulid()}`}, 'image/png', 1
    from job_cards where id = ${jobId}
  `
}

async function issuedInvoiceFor(jobId: string, customerName: string): Promise<string> {
  const created = await send('POST', '/invoices', owner, { jobCardId: jobId, customerName, dueDate: '2031-12-31', lines: [LINE] })
  expect(created.statusCode, created.body).toBe(201)
  const invoiceId = (created.json() as { _id: string })._id
  const issued = await send('POST', `/invoices/${invoiceId}/issue`, owner)
  expect(issued.statusCode, issued.body).toBe(200)
  return invoiceId
}

async function payInFull(invoiceId: string): Promise<void> {
  const invoice = (await send('GET', `/invoices/${invoiceId}`, owner)).json() as { balanceHalalas: number }
  const paid = await send('POST', `/invoices/${invoiceId}/payments`, owner, { amountHalalas: invoice.balanceHalalas, method: 'Cash' }, {
    'idempotency-key': `gate-${invoiceId}`,
  })
  expect(paid.statusCode, paid.body).toBe(201)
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

describe('estimate → repair waits for the shop and the customer (D-215)', () => {
  it('refuses repair on an estimate nobody approved or signed', async () => {
    const { jobId, customerName } = await jobAt('estimate')
    await estimateFor(jobId, customerName)
    const refused = await move(jobId, 'repair')
    expect(refused.statusCode).toBe(422)
    expect(refused.json()).toMatchObject({ error: { field: 'customerApproval' } })
  })

  it('still refuses when only the shop approved, then moves by itself when the customer signs', async () => {
    const { jobId, customerName } = await jobAt('estimate')
    const estimateId = await estimateFor(jobId, customerName)
    expect((await send('POST', `/estimates/${estimateId}/approve`, manager, {})).statusCode).toBe(200)
    expect(await stageOf(jobId)).toBe('estimate')
    expect((await move(jobId, 'repair')).statusCode).toBe(422)

    await signAsCustomer(estimateId)
    expect((await move(jobId, 'repair')).statusCode).toBe(200)
  })

  it('moves the card to repair by itself when the shop approves an estimate the customer signed', async () => {
    const { jobId, customerName } = await jobAt('estimate')
    const estimateId = await estimateFor(jobId, customerName)
    await signAsCustomer(estimateId)
    expect((await send('POST', `/estimates/${estimateId}/approve`, manager, {})).statusCode).toBe(200)
    expect(await stageOf(jobId)).toBe('repair')
  })
})

describe('a customer’s own action moves the card', () => {
  it('runs the move under a system context the approval link’s principal could not write with', async () => {
    const { jobId, customerName } = await jobAt('estimate')
    const estimateId = await estimateFor(jobId, customerName)
    expect((await send('POST', `/estimates/${estimateId}/approve`, manager, {})).statusCode).toBe(200)
    await signAsCustomer(estimateId)
    const [{ branch_id: branchId }] = await admin<{ branch_id: string | null }[]>`select branch_id from job_cards where id = ${jobId}`

    // The principal `POST /public/estimates/:token/sign` runs under.
    const moved = await withTenant(harness.handle.db, publicPrincipal(SEED.orgId, branchId), (tx) =>
      autoAdvanceJob(tx, publicPrincipal(SEED.orgId, branchId), jobId, 'estimate', 'repair', 'estimate approved and signed', {}),
    )
    expect(moved?.after.stage).toBe('repair')
    expect(await stageOf(jobId)).toBe('repair')

    // Audited as the system's move, with the trigger named.
    const [audit] = await admin<{ actor_id: string; reason: string }[]>`
      select actor_id, reason from audit_log
      where entity = 'job_card' and entity_id = ${jobId} and action = 'transition'
      order by id desc limit 1
    `
    expect(audit).toMatchObject({ actor_id: 'workshop-flow', reason: 'automatic: estimate approved and signed' })
  })
})

describe('inspection → estimate waits for findings under review (D-214)', () => {
  it('refuses while a finding waits on a supervisor check', async () => {
    const { jobId } = await jobAt('inspection')
    await admin`
      insert into inspection_findings (id, org_id, branch_id, job_card_id, category, item, severity, review_status, check_requested_by, check_requested_at)
      select ${ulid()}, org_id, branch_id, id, 'Brakes', 'Front pads worn', 'urgent', 'check_requested', ${SEED.techUserId}, now()
      from job_cards where id = ${jobId}
    `
    const refused = await move(jobId, 'estimate')
    expect(refused.statusCode).toBe(422)
    expect(refused.json()).toMatchObject({ error: { field: 'findingsReviewed' } })

    await admin`
      update inspection_findings
      set review_status = 'supervisor_approved', supervisor_decided_by = ${SEED.systemUserId}, supervisor_decided_at = now()
      where job_card_id = ${jobId}
    `
    expect((await moveRecorded(jobId, 'estimate')).statusCode).toBe(200)
  })
})

describe('repair → qc waits for the work to stop (D-216)', () => {
  it('refuses while a hold is open, and moves once it is released', async () => {
    const { jobId } = await jobAt('repair')
    const hold = await send('POST', `/jobs/${jobId}/holds`, owner, { reason: 'parts', note: 'Pads on order' })
    expect(hold.statusCode, hold.body).toBe(201)
    const refused = await move(jobId, 'qc')
    expect(refused.statusCode).toBe(422)
    expect(refused.json()).toMatchObject({ error: { field: 'workDone' } })

    const holdId = (hold.json() as { id: string }).id
    expect((await send('POST', `/job-holds/${holdId}/release`, owner, {})).statusCode).toBe(200)
    await finishAllLines(jobId)
    expect((await move(jobId, 'qc')).statusCode).toBe(200)
  })

  it('refuses quality check until every approved line is marked done', async () => {
    const { jobId } = await jobAt('repair')
    const lines = (await send('GET', `/jobs/${jobId}/work-lines`, owner)).json() as WorkLines
    expect(lines.rows.length).toBeGreaterThan(0)
    expect(lines.rows.every((line) => !line.done)).toBe(true)

    const refused = await move(jobId, 'qc')
    expect(refused.statusCode).toBe(422)
    expect((refused.json() as { error: { message: string } }).error.message).toMatch(/not marked done/)

    await finishAllLines(jobId)
    expect((await move(jobId, 'qc')).statusCode).toBe(200)
  })

  it('names the work the customer declined, and drops it once it is quoted again and approved', async () => {
    const { jobId, customerName } = await jobAt('estimate')
    const refused = await send('POST', '/estimates', owner, {
      jobCardId: jobId,
      customerName,
      vehicleLabel: 'Toyota Camry 2022',
      lines: [LINE, { ...LINE, description: 'Rear pads' }],
    })
    expect(refused.statusCode, refused.body).toBe(201)
    const refusedId = (refused.json() as { _id: string })._id
    expect((await send('PATCH', `/estimates/${refusedId}`, owner, { status: 'sent' })).statusCode).toBe(200)
    const rejected = await send('POST', `/estimates/${refusedId}/reject`, manager, { reason: 'Only the front ones' })
    expect(rejected.statusCode, rejected.body).toBe(200)

    type Declined = { declined: { description: string }[] }
    const names = async () =>
      ((await send('GET', `/jobs/${jobId}/work-lines`, owner)).json() as Declined).declined.map((row) => row.description)
    expect((await names()).sort()).toEqual(['Brake pads', 'Rear pads'])

    /* The next estimate asks for the brake pads alone, and is approved. */
    const estimateId = await estimateFor(jobId, customerName)
    await signAsCustomer(estimateId)
    expect((await send('POST', `/estimates/${estimateId}/approve`, manager, {})).statusCode).toBe(200)
    expect(await names()).toEqual(['Rear pads'])
  })

  it('takes a line staff decline off the work, and still names the refusal', async () => {
    const { jobId, customerName } = await jobAt('estimate')
    const made = await send('POST', '/estimates', owner, {
      jobCardId: jobId,
      customerName,
      vehicleLabel: 'Toyota Camry 2022',
      lines: [LINE, { ...LINE, description: 'Rear pads' }],
    })
    expect(made.statusCode, made.body).toBe(201)
    const estimateId = (made.json() as { _id: string })._id
    expect((await send('PATCH', `/estimates/${estimateId}`, owner, { status: 'sent' })).statusCode).toBe(200)
    const lines = ((await send('GET', `/estimates/${estimateId}/lines`, owner)).json() as {
      rows: { id: string; description: string }[]
    }).rows
    const rear = lines.find((line) => line.description === 'Rear pads')!
    const no = await send('POST', `/estimates/${estimateId}/lines/${rear.id}/decline`, manager, { reasonCategory: 'cost' })
    expect(no.statusCode, no.body).toBe(201)
    await signAsCustomer(estimateId)
    expect((await send('POST', `/estimates/${estimateId}/approve`, manager, {})).statusCode).toBe(200)

    const read = async () =>
      (await send('GET', `/jobs/${jobId}/work-lines`, owner)).json() as {
        rows: { description: string }[]
        declined: { description: string }[]
      }
    /* The technician is asked for the approved line only, and told about the
     * refusal. */
    expect((await read()).rows.map((row) => row.description)).toEqual([LINE.description])
    expect((await read()).declined.map((row) => row.description)).toEqual(['Rear pads'])

    /* The same words on a line that was already there do not answer for it. */
    await admin`update declined_jobs set description = ${LINE.description} where estimate_line_id = ${rear.id}`
    expect((await read()).declined.map((row) => row.description)).toEqual([LINE.description])
  })

  it('drops the refusal when the customer changes their mind and the line goes back on', async () => {
    const { jobId, customerName } = await jobAt('estimate')
    const rearLine = { ...LINE, description: 'Rear pads' }
    const made = await send('POST', '/estimates', owner, {
      jobCardId: jobId,
      customerName,
      vehicleLabel: 'Toyota Camry 2022',
      lines: [LINE, rearLine],
    })
    const estimateId = (made.json() as { _id: string })._id
    expect((await send('PATCH', `/estimates/${estimateId}`, owner, { status: 'sent' })).statusCode).toBe(200)
    const { rows } = (await send('GET', `/estimates/${estimateId}/lines`, owner)).json() as {
      rows: { id: string; description: string }[]
    }
    const rear = rows.find((line) => line.description === 'Rear pads')!
    expect((await send('POST', `/estimates/${estimateId}/lines/${rear.id}/decline`, manager, {})).statusCode).toBe(201)
    const back = await send('PATCH', `/estimates/${estimateId}`, owner, { lines: [LINE, rearLine] })
    expect(back.statusCode, back.body).toBe(200)
    await signAsCustomer(estimateId)
    expect((await send('POST', `/estimates/${estimateId}/approve`, manager, {})).statusCode).toBe(200)

    const work = (await send('GET', `/jobs/${jobId}/work-lines`, owner)).json() as {
      rows: { description: string }[]
      declined: unknown[]
    }
    expect(work.rows.map((row) => row.description).sort()).toEqual(['Brake pads', 'Rear pads'])
    expect(work.declined).toEqual([])
  })

  it('lets a line be taken back, and only marks lines while the card is at repair', async () => {
    const { jobId } = await jobAt('repair')
    const [line] = ((await send('GET', `/jobs/${jobId}/work-lines`, owner)).json() as WorkLines).rows
    const done = (await send('POST', `/jobs/${jobId}/work-lines/${line!.lineId}/done`, owner, { note: 'pads 4mm' })).json() as WorkLines
    expect(done.rows.find((row) => row.lineId === line!.lineId)?.done).toBe(true)
    const undone = (await send('POST', `/jobs/${jobId}/work-lines/${line!.lineId}/undone`, owner, {})).json() as WorkLines
    expect(undone.rows.find((row) => row.lineId === line!.lineId)?.done).toBe(false)

    expect((await send('POST', `/jobs/${jobId}/work-lines/${ulid()}/done`, owner, {})).statusCode).toBe(404)

    await finishAllLines(jobId)
    expect((await move(jobId, 'qc')).statusCode).toBe(200)
    const late = await send('POST', `/jobs/${jobId}/work-lines/${line!.lineId}/undone`, owner, {})
    expect(late.statusCode).toBe(422)
  })

  it('allows supplementary work to go back to the estimate, and holds repair while it is open', async () => {
    const { jobId, customerName } = await jobAt('repair')
    expect((await move(jobId, 'estimate')).statusCode).toBe(200)

    // The first estimate is still approved and signed; the new one is not.
    const supplementary = await estimateFor(jobId, customerName)
    const held = await move(jobId, 'repair')
    expect(held.statusCode).toBe(422)
    expect((held.json() as { error: { message: string } }).error.message).toMatch(/still open/)

    await signAsCustomer(supplementary)
    expect((await send('POST', `/estimates/${supplementary}/approve`, manager, {})).statusCode).toBe(200)
    expect(await stageOf(jobId)).toBe('repair')
  })
})

describe('delivery → invoiced → closed follows the money (D-217, D-218)', () => {
  it('refuses invoiced with no issued invoice, then moves by itself when one is issued', async () => {
    const { jobId, customerName } = await jobAt('delivery')
    const refused = await move(jobId, 'invoiced')
    expect(refused.statusCode).toBe(422)
    expect(refused.json()).toMatchObject({ error: { field: 'invoiceIssued' } })

    await issuedInvoiceFor(jobId, customerName)
    expect(await stageOf(jobId)).toBe('invoiced')
  })

  it('stays invoiced when paid but not signed off, and closes once signed off', async () => {
    const { jobId, customerName } = await jobAt('delivery')
    const invoiceId = await issuedInvoiceFor(jobId, customerName)
    expect((await move(jobId, 'closed')).json()).toMatchObject({ error: { field: 'paidAndSignedOff' } })

    await payInFull(invoiceId)
    expect(await stageOf(jobId)).toBe('invoiced')
    const unsigned = await move(jobId, 'closed')
    expect(unsigned.statusCode).toBe(422)
    expect((unsigned.json() as { error: { message: string } }).error.message).toMatch(/signed off/)

    await signOffDelivery(jobId, customerName)
    expect((await move(jobId, 'closed')).statusCode).toBe(200)
  })

  it('closes by itself when the payment lands after the sign-off', async () => {
    const { jobId, customerName } = await jobAt('delivery')
    const invoiceId = await issuedInvoiceFor(jobId, customerName)
    await signOffDelivery(jobId, customerName)
    await payInFull(invoiceId)
    expect(await stageOf(jobId)).toBe('closed')
  })
})

describe('quality check is recorded before the card leaves it (D-219)', () => {
  it('refuses delivery with no recorded pass, and allows it after one', async () => {
    const { jobId } = await jobAt('qc')
    const refused = await move(jobId, 'delivery', manager)
    expect(refused.statusCode).toBe(422)
    expect(refused.json()).toMatchObject({ error: { field: 'qcRecorded' } })

    const pass = await recordQc(jobId, 'pass')
    expect(pass.json()).toMatchObject({ result: 'pass', passed: true })
    expect((await move(jobId, 'delivery', manager)).statusCode).toBe(200)
  })

  it('sends the car back to repair only on a recorded return with its reason', async () => {
    const { jobId } = await jobAt('qc')
    expect((await move(jobId, 'repair', manager)).statusCode).toBe(422)

    const returned = await recordQc(jobId, 'return')
    const body = returned.json() as { result: string; notes: string; checklist: { key: string; passed: boolean }[] }
    expect(body).toMatchObject({ result: 'return', notes: 'Brake judder on the test drive' })
    expect(body.checklist.some((item) => !item.passed)).toBe(true)
    expect((await move(jobId, 'repair', manager)).statusCode).toBe(200)

    // Back at QC, the earlier return does not stand for a pass. Asked of a QC
    // inspector: the manager who sent it back counts, for segregation of
    // duties, as having moved it through repair.
    await finishAllLines(jobId)
    expect((await move(jobId, 'qc')).statusCode).toBe(200)
    const inspector = await harness.token('qc')
    const refused = await move(jobId, 'delivery', inspector)
    expect(refused.statusCode, refused.body).toBe(422)
    expect(refused.json()).toMatchObject({ error: { field: 'qcRecorded' } })
  })

  it('refuses a pass with an item not passed, an item missing, or a return with no reason', async () => {
    const { jobId } = await jobAt('qc')
    const { items } = (await send('GET', '/workshop/qc-checklist', manager)).json() as { items: { key: string }[] }
    expect(items.length).toBe(7)

    const partial = await send('POST', `/jobs/${jobId}/qc-result`, manager, {
      result: 'pass',
      items: items.map((item, index) => ({ key: item.key, passed: index > 0 })),
    })
    expect(partial.statusCode).toBe(422)
    const missing = await send('POST', `/jobs/${jobId}/qc-result`, manager, {
      result: 'pass',
      items: items.slice(1).map((item) => ({ key: item.key, passed: true })),
    })
    expect(missing.statusCode).toBe(400)
    const noReason = await send('POST', `/jobs/${jobId}/qc-result`, manager, {
      result: 'return',
      items: items.map((item) => ({ key: item.key, passed: false })),
    })
    expect(noReason.statusCode).toBe(400)
  })

  it('keeps the road test with the check, and refuses an odometer below the check-in reading', async () => {
    const { jobId } = await jobAt('qc')
    await admin`update job_cards set odometer_km = 48210 where id = ${jobId}`
    const { items } = (await send('GET', '/workshop/qc-checklist', manager)).json() as { items: { key: string }[] }
    const pass = (extra: Record<string, unknown>) =>
      send('POST', `/jobs/${jobId}/qc-result`, manager, {
        result: 'pass',
        items: items.map((item) => ({ key: item.key, passed: true })),
        ...extra,
      })

    const below = await pass({ roadTestM: 6400, odometerAfterKm: 48209 })
    expect(below.statusCode, below.body).toBe(422)
    expect(below.json()).toMatchObject({ error: { field: 'odometerAfterKm' } })
    expect((await pass({ roadTestM: 0 })).statusCode).toBe(400)
    expect((await pass({ roadTestM: 6450 })).statusCode).toBe(400)
    expect((await pass({ odometerAfterKm: -1 })).statusCode).toBe(400)

    const recorded = await pass({ roadTestM: 6400, odometerAfterKm: 48216, notes: 'No squeal under braking' })
    expect(recorded.statusCode, recorded.body).toBe(201)
    expect(recorded.json()).toMatchObject({ roadTestM: 6400, odometerAfterKm: 48216, notes: 'No squeal under braking' })

    const { rows } = (await send('GET', `/quality-control?filter[jobCardId]=${jobId}`, manager)).json() as {
      rows: { roadTestM: number; odometerAfterKm: number }[]
    }
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ roadTestM: 6400, odometerAfterKm: 48216 })
    // Named, not only identified: the screen shows who checked the car. (The
    // harness signs tokens for people it does not store, so name a real one.)
    const [user] = await admin`select id, name from users where id = ${SEED.techUserId}`
    await admin`update quality_control set inspected_by = ${user!.id} where job_card_id = ${jobId}`
    const again = (await send('GET', `/quality-control?filter[jobCardId]=${jobId}`, manager)).json() as {
      rows: { inspectedByName: string }[]
    }
    expect(again.rows[0]!.inspectedByName).toBe(user!.name)

    // The reading stays on the check; the vehicle's own history is not moved.
    expect(await admin`select 1 from odometer_readings where job_card_id = ${jobId} and km = 48216`).toHaveLength(0)
  })

  it('has no figure, not a zero, when no road test was recorded', async () => {
    const { jobId } = await jobAt('qc')
    expect((await recordQc(jobId, 'pass')).json()).toMatchObject({ roadTestM: null, odometerAfterKm: null })
  })

  it('checks the garage’s own list when it has set one', async () => {
    await presetOrgDecisions(harness.env, {
      'workshop.qcChecklist': [
        { key: 'road_test', label: 'Road test', labelAr: 'تجربة على الطريق' },
        { key: 'torque_wheels', label: 'Wheel torque' },
      ],
    })
    const { items, configured } = (await send('GET', '/workshop/qc-checklist', manager)).json() as {
      configured: boolean
      items: { key: string }[]
    }
    expect(configured).toBe(true)
    expect(items.map((item) => item.key)).toEqual(['road_test', 'torque_wheels'])
    const { jobId } = await jobAt('qc')
    await recordQc(jobId, 'pass')
    expect((await move(jobId, 'delivery', manager)).statusCode).toBe(200)
    await admin`delete from org_decisions where key = 'workshop.qcChecklist'`
  })
})

describe('who sees the work lines', () => {
  it('hides a card from a technician it is not assigned to', async () => {
    const { jobId } = await jobAt('repair')
    const technician = await harness.token('technician', { sub: SEED.techUserId })
    expect((await send('GET', `/jobs/${jobId}/work-lines`, technician)).statusCode).toBe(404)
  })
})

describe('a garage that switched a gate off', () => {
  it('lets repair start without a signed estimate', async () => {
    await presetOrgDecisions(harness.env, { 'workshop.gateCustomerApproval': false })
    const { jobId } = await jobAt('estimate')
    expect((await move(jobId, 'repair')).statusCode).toBe(200)
  })
})
