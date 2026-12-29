/** `POST /jobs/:id/cancel`: a card opened by mistake is withdrawn with a
 *  reason, once, by someone who may remove a card — and only while nothing has
 *  been done on it. Whatever was open on it closes with it, and it leaves the
 *  lists of open work. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { ulid } from 'ulid'
import { principalId, SEED, startHarness, type Harness } from './harness'
import { recordBefore } from './stage-records'
import { testPlate } from './plates'

let harness: Harness
let admin: ReturnType<typeof postgres>
let owner: string
let manager: string

const REASON = 'Opened twice for the same visit'
const LINE = { description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas: 40000 }

function send(method: 'GET' | 'POST' | 'PUT' | 'PATCH', url: string, token: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const cancel = (jobId: string, token = manager, reason: unknown = REASON) =>
  send('POST', `/jobs/${jobId}/cancel`, token, { reason })

async function openCard(): Promise<{ jobId: string; code: string }> {
  const body = { customerName: `Cancel ${ulid()}`, vehiclePlate: testPlate(), vehicleLabel: 'Toyota Camry 2022', service: 'repair' }
  const created = await send('POST', '/jobs', owner, body)
  expect(created.statusCode, created.body).toBe(201)
  const job = created.json() as { _id: string; id: string }
  return { jobId: job._id, code: job.id }
}

async function sentEstimate(jobId: string): Promise<string> {
  const created = await send('POST', '/estimates', owner, {
    jobCardId: jobId,
    customerName: 'Cancel',
    vehicleLabel: 'Toyota Camry 2022',
    lines: [LINE],
  })
  expect(created.statusCode, created.body).toBe(201)
  const id = (created.json() as { _id: string })._id
  expect((await send('PATCH', `/estimates/${id}`, owner, { status: 'sent' })).statusCode).toBe(200)
  return id
}

const setStage = (jobId: string, stage: string, status = 'in_progress') =>
  admin`update job_cards set stage = ${stage}, status = ${status} where id = ${jobId}`

async function expectRefused(jobId: string, field: string): Promise<void> {
  const refused = await cancel(jobId)
  expect(refused.statusCode, refused.body).toBe(422)
  const { error } = refused.json() as { error: { field: string; messages: { en: string; ar: string } } }
  expect(error.field).toBe(field)
  expect(error.messages.ar).toMatch(/[\u0600-\u06FF]/)
  const [row] = await admin<{ status: string }[]>`select status from job_cards where id = ${jobId}`
  expect(row!.status).not.toBe('cancelled')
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

describe('work on a cancelled card', () => {
  it('cannot be assigned or timed', async () => {
    const { jobId } = await openCard()
    const [tech] = await admin<{ id: string }[]>`
      select id from technicians where user_id = ${SEED.techUserId} and deleted_at is null limit 1`
    expect((await send('POST', `/jobs/${jobId}/assign`, owner, { techId: tech!.id })).statusCode).toBe(200)
    expect((await cancel(jobId)).statusCode).toBe(200)

    const assigned = await send('POST', `/jobs/${jobId}/assign`, owner, { techId: tech!.id })
    expect(assigned.statusCode, assigned.body).toBe(422)
    expect((assigned.json() as { error: { field: string } }).error.field).toBe('status')

    const technician = await harness.token('technician', { sub: SEED.techUserId })
    expect([201, 409]).toContain((await send('POST', '/time-clock/clock-in', technician)).statusCode)
    const timed = await send('POST', '/job-timer/start', technician, { jobCardId: jobId })
    expect(timed.statusCode, timed.body).toBe(422)
    expect((timed.json() as { error: { field: string } }).error.field).toBe('status')
  })
})

describe('who may cancel, and with what', () => {
  it('is refused to every role that cannot remove a card, and to another tenant', async () => {
    const { jobId } = await openCard()
    for (const role of ['advisor', 'technician', 'qc', 'frontdesk', 'accountant', 'parts', 'callcenter'] as const) {
      expect((await cancel(jobId, await harness.token(role))).statusCode, role).toBe(403)
    }
    const neighbour = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await cancel(jobId, neighbour)).statusCode).toBe(404)
  })

  it('needs a reason', async () => {
    const { jobId } = await openCard()
    for (const reason of [undefined, '', '   ']) {
      expect((await send('POST', `/jobs/${jobId}/cancel`, manager, { reason })).statusCode).toBe(400)
    }
  })
})

describe('cancelling', () => {
  it('records the reason once, reads it back, and answers a repeat without a second entry', async () => {
    const { jobId, code } = await openCard()
    expect((await send('GET', `/jobs/${jobId}/cancellation`, manager)).statusCode).toBe(404)
    const done = await cancel(jobId)
    expect(done.statusCode, done.body).toBe(200)
    expect(done.json()).toMatchObject({ id: code, st: 'cancelled', stage: 'checkin' })
    expect((await cancel(jobId, owner, 'A second reason')).statusCode).toBe(200)

    const audit = await admin`select reason from audit_log where entity_id = ${jobId} and action = 'cancel'`
    expect(audit.map((row) => row.reason)).toEqual([REASON])
    const read = await send('GET', `/jobs/${jobId}/cancellation`, await harness.token('advisor'))
    expect(read.statusCode, read.body).toBe(200)
    expect(read.json()).toMatchObject({ reason: REASON, cancelledAt: expect.any(String) })
    const customer = await harness.token('customer', { customerId: ulid() })
    expect((await send('GET', `/jobs/${jobId}/cancellation`, customer)).statusCode).toBe(403)
  })

  it('closes the estimate, its link, holds, part requests, offers and the bay together', async () => {
    const { jobId } = await openCard()
    const estimateId = await sentEstimate(jobId)
    const org = SEED.orgId
    const expires = new Date(Date.now() + 86_400_000)
    await admin`
      insert into approval_links (id, org_id, estimate_id, estimate_version, token_hash, expires_at)
      select ${ulid()}, org_id, id, version, ${`${ulid()}${ulid()}`}, ${expires} from estimates where id = ${estimateId}`
    await admin`insert into job_holds (id, org_id, job_card_id, reason) values (${ulid()}, ${org}, ${jobId}, 'parts')`
    const asker = SEED.techUserId
    const request = (status: string, requestedBy: string, decidedBy: string | null) => {
      const id = ulid()
      return admin`
        insert into job_part_requests (id, org_id, code, job_card_id, job_code, technician_name, requested_by, description, qty, reason, status, decided_by, decided_at)
        values (${id}, ${org}, ${id}, ${jobId}, 'X', 'Tech', ${requestedBy}, 'Filter', 1, 'Worn', ${status}, ${decidedBy}, ${decidedBy ? new Date() : null})`
    }
    await request('requested', asker, null)
    await request('approved', asker, principalId('owner'))
    await request('requested', principalId('manager'), null)
    const [tech] = await admin<{ id: string }[]>`select id from technicians where org_id = ${org} and deleted_at is null limit 1`
    expect((await send('POST', `/jobs/${jobId}/assign`, owner, { techId: tech!.id })).statusCode).toBe(200)
    const [bay] = await admin<{ id: string }[]>`
      select id from service_bays b where org_id = ${org} and deleted_at is null and status <> 'blocked'
        and not exists (select 1 from job_cards j where j.bay_id = b.id) limit 1`
    if (bay) expect((await send('PUT', `/jobs/${jobId}/bay`, owner, { bayId: bay.id })).statusCode).toBe(200)

    const done = await cancel(jobId)
    expect(done.statusCode, done.body).toBe(200)

    const [state] = await admin`
      select (select status from estimates where id = ${estimateId}) as estimate,
             (select count(*)::int from declined_jobs where estimate_id = ${estimateId}) as declined_work,
             (select consumed_by_action from approval_links where estimate_id = ${estimateId}) as link,
             (select count(*)::int from job_holds where job_card_id = ${jobId} and released_at is null) as holds,
             (select count(*)::int from job_part_requests where job_card_id = ${jobId} and deleted_at is null and status in ('requested','approved')) as requests,
             (select count(*)::int from job_part_requests where job_card_id = ${jobId} and deleted_at is null and status = 'declined') as declined,
             (select count(*)::int from job_assignment_offers where job_card_id = ${jobId} and superseded_at is null) as offers,
             (select bay_id from job_cards where id = ${jobId}) as bay`
    expect(state).toEqual({ estimate: 'rejected', declined_work: 0, link: 'revoked', holds: 0, requests: 0, declined: 2, offers: 0, bay: null })
  })

  it('lets nothing more happen on the card', async () => {
    const { jobId } = await openCard()
    const complete = await recordBefore(harness.app, owner, jobId, 'inspection')
    expect((await cancel(jobId)).statusCode).toBe(200)
    const moved = await send('POST', `/jobs/${jobId}/transition`, manager, { to: 'inspection', ...complete })
    expect(moved.statusCode).toBe(422)
    expect(moved.json()).toMatchObject({ error: { field: 'status', messages: { ar: expect.stringContaining('أُلغيت') } } })
    const quote = { jobCardId: jobId, customerName: 'Cancel', vehicleLabel: 'Toyota Camry 2022', lines: [LINE] }
    expect((await send('POST', '/estimates', owner, quote)).statusCode).toBe(422)
    expect((await send('POST', '/invoices', owner, { ...quote, dueDate: '2031-12-31' })).statusCode).toBe(422)
    expect((await send('POST', `/jobs/${jobId}/holds`, owner, { reason: 'parts' })).statusCode).toBe(422)
  })

  it('closes an approved or expired estimate, so neither can be signed or reopened', async () => {
    for (const status of ['approved', 'expired']) {
      const { jobId } = await openCard()
      const estimateId = await sentEstimate(jobId)
      await admin`update estimates set status = ${status} where id = ${estimateId}`
      expect((await cancel(jobId)).statusCode).toBe(200)

      const signed = await send('POST', `/estimates/${estimateId}/sign-on-behalf`, owner, { method: 'phone', note: 'Agreed by phone' })
      expect(signed.statusCode, signed.body).toBe(422)
      expect(signed.body).toMatch(/rejected/i)
      expect((await send('PATCH', `/estimates/${estimateId}`, owner, { status: 'draft' })).statusCode).toBe(422)
      const [row] = await admin`select status, customer_signed_at from estimates where id = ${estimateId}`
      expect(row).toEqual({ status: 'rejected', customer_signed_at: null })
    }
  })

  it('takes no more inspection findings', async () => {
    const { jobId } = await openCard()
    const finding = { category: 'Brakes', item: 'Brake pads', severity: 'ok' }
    const saved = await send('POST', `/job-cards/${jobId}/inspection-findings`, owner, finding)
    expect(saved.statusCode, saved.body).toBe(201)
    const id = (saved.json() as { _id: string })._id
    expect((await cancel(jobId)).statusCode).toBe(200)
    expect((await send('POST', `/job-cards/${jobId}/inspection-findings`, owner, finding)).statusCode).toBe(422)
    expect((await send('PATCH', `/inspection-findings/${id}`, owner, { severity: 'attention' })).statusCode).toBe(422)
    expect((await send('POST', `/inspection-findings/${id}/request-check`, owner, {})).statusCode).toBe(422)
  })

  it('leaves the open-work counts and the stuck-card list', async () => {
    const stages = async () => {
      const report = (await send('GET', '/reports/workshop', manager)).json() as { jobs: { byStage: { stage: string; count: number }[] } }
      return report.jobs.byStage.find((row) => row.stage === 'repair')?.count ?? 0
    }
    const stuck = async () => (await send('GET', '/workshop/stuck-jobs', manager)).body
    const { jobId, code } = await openCard()
    const before = await stages()
    await setStage(jobId, 'repair')
    await admin`update job_cards set stage_entered_at = now() - interval '30 days' where id = ${jobId}`
    expect(await stages()).toBe(before + 1)
    expect(await stuck()).toContain(code)
    expect((await cancel(jobId)).statusCode).toBe(200)
    expect(await stages()).toBe(before)
    expect(await stuck()).not.toContain(code)
  })
})

describe('a card something was done on is kept', () => {
  it('refuses from quality check on', async () => {
    const { jobId } = await openCard()
    for (const stage of ['qc', 'delivery', 'invoiced', 'closed']) {
      await setStage(jobId, stage)
      await expectRefused(jobId, 'stage')
    }
  })

  it('refuses a signed estimate', async () => {
    const { jobId } = await openCard()
    const estimateId = await sentEstimate(jobId)
    await admin`update estimates set customer_signed_at = now(), customer_signature_channel = 'sms' where id = ${estimateId}`
    await expectRefused(jobId, 'signedEstimates')
    // Refused before anything was closed.
    const [row] = await admin`select status from estimates where id = ${estimateId}`
    expect(row!.status).toBe('sent')
  })

  it('refuses an invoice, and a payment on it, at any branch', async () => {
    const { jobId } = await openCard()
    await setStage(jobId, 'delivery', 'completed')
    const created = await send('POST', '/invoices', owner, { jobCardId: jobId, customerName: 'Cancel', dueDate: '2031-12-31', lines: [LINE] })
    expect(created.statusCode, created.body).toBe(201)
    const invoiceId = (created.json() as { _id: string })._id
    await setStage(jobId, 'repair')
    await expectRefused(jobId, 'invoices')
    /* A branch manager cannot see another branch's invoice; it still counts. */
    const [branch] = await admin<{ id: string }[]>`
      select id from branches where org_id = ${SEED.orgId} and id <> (select coalesce(branch_id, '') from job_cards where id = ${jobId}) limit 1`
    if (branch) {
      await admin`update invoices set branch_id = ${branch.id} where id = ${invoiceId}`
      await expectRefused(jobId, 'invoices')
    }
    await admin`
      insert into payments (id, org_id, invoice_id, amount_halalas, method, paid_on)
      values (${ulid()}, ${SEED.orgId}, ${invoiceId}, 100, 'Cash', now())`
    await expectRefused(jobId, 'payments')
  })

  it('refuses a live timer', async () => {
    const { jobId } = await openCard()
    await setStage(jobId, 'repair')
    const [tech] = await admin<{ id: string; user_id: string }[]>`
      select id, user_id from technicians where org_id = ${SEED.orgId} and deleted_at is null and user_id is not null limit 1`
    await admin`
      insert into job_time_entries (id, org_id, job_card_id, technician_id, technician_name, user_id, job_code, status, started_at)
      values (${ulid()}, ${SEED.orgId}, ${jobId}, ${tech!.id}, 'Tech', ${tech!.user_id}, 'X', 'running', now())`
    await expectRefused(jobId, 'liveTimers')
  })

  it('waits for a part being issued at the same moment, then refuses', async () => {
    const { jobId } = await openCard()
    const requestId = ulid()
    await admin`
      insert into job_part_requests (id, org_id, code, job_card_id, job_code, technician_name, requested_by, description, qty, reason, status, decided_by, decided_at)
      values (${requestId}, ${SEED.orgId}, ${requestId}, ${jobId}, 'X', 'Tech', ${SEED.techUserId}, 'Filter', 1, 'Worn', 'approved', ${principalId('owner')}, now())`
    const [part] = await admin<{ id: string }[]>`select id from parts where org_id = ${SEED.orgId} limit 1`
    const movementId = ulid()
    let cancelling: ReturnType<typeof cancel> | undefined
    await admin.begin(async (tx) => {
      await tx`
        insert into inventory_movements (id, org_id, part_id, type, qty, delta, ref)
        values (${movementId}, ${SEED.orgId}, ${part!.id}, 'out', 1, -1, ${requestId})`
      await tx`
        update job_part_requests set status = 'issued', issued_by = ${principalId('manager')}, issued_at = now(),
          issued_part_id = ${part!.id}, issued_part_sku = 'X', movement_id = ${movementId}
        where id = ${requestId}`
      cancelling = cancel(jobId)
      void cancelling.catch(() => undefined)
      await new Promise((resolve) => setTimeout(resolve, 500))
    })
    const refused = await cancelling!
    expect(refused.statusCode, refused.body).toBe(422)
    expect(refused.json()).toMatchObject({ error: { field: 'issuedParts' } })
  })

  it('refuses parts already taken from stock for the card', async () => {
    const { jobId, code } = await openCard()
    const [part] = await admin<{ id: string }[]>`select id from parts where org_id = ${SEED.orgId} limit 1`
    await admin`
      insert into inventory_movements (id, org_id, part_id, type, qty, delta, ref)
      values (${ulid()}, ${SEED.orgId}, ${part!.id}, 'out', 1, -1, ${code})`
    await expectRefused(jobId, 'issuedParts')
  })
})
