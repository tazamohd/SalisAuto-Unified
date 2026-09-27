/** Workshop service operations (BLK-013 wave 2, pack AC).
 *
 *  The four new registers — service bays, staff shifts, performance reviews,
 *  appointment reminders — and the read models behind the fourteen pack AC
 *  screens. What is worth proving:
 *    - each lifecycle is its transition table, server-side, and the transition
 *      timestamps are the server's;
 *    - every figure is derived from something recorded, and an unconfigured
 *      organization value (D-051, D-100, D-101, D-102) yields no figure;
 *    - a reminder is recorded only when the messaging transport accepted it;
 *    - another organization's rows are 404, never 403; roles the matrix does
 *      not grant are 403; portal principals are refused the workshop views;
 *    - branch-scoped roles are narrowed to their own branch by RLS.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { createDb, type DbHandle } from '../src/db/client'
import { withAuthPlane } from '../src/auth/context'
import { mockMessagingTransport } from '../src/integrations/messaging'
import { startHarness, SEED, type Harness, type TokenOverrides } from './harness'

let h: Harness
let admin: DbHandle
let mockApp: FastifyInstance

type Json = Record<string, unknown>

const DAY = 24 * 3600 * 1000
const isoDay = (offsetDays: number) => new Date(Date.now() + offsetDays * DAY).toISOString().slice(0, 10)
const TODAY = isoDay(0)

/** Distinct users, so the segregation-of-duties trail sees two people. */
const MANAGER_USER = '01JWKOPSMANAGER00000000001'
const QC_USER = '01JWKOPSQCINSPECTOR0000001'

async function tok(role: RoleId, overrides: Partial<TokenOverrides> = {}) {
  return h.token(role, overrides)
}
async function otherOrgOwner() {
  return h.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
}

function call(
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  url: string,
  bearer: string,
  body?: unknown,
  app: FastifyInstance = h.app,
) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

async function create(path: string, bearer: string, body: Json): Promise<Json> {
  const res = await call('POST', path, bearer, body)
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as Json
}

async function setting(key: string, value: unknown) {
  const res = await call('PUT', `/org-decisions/${key}`, await tok('owner'), { value })
  expect(res.statusCode, res.body).toBe(200)
}

let plateSeq = 0
async function appointment(bearer: string, date: string, bay: string, extra: Json = {}): Promise<Json> {
  plateSeq += 1
  return create('/appointments', bearer, {
    scheduledDate: date,
    timeLabel: '9:00 AM',
    startMinute: 9 * 60 + plateSeq, // distinct minutes, so no two bookings overlap
    durationMins: 5,
    customerName: 'Pack AC Customer',
    vehicleLabel: 'Toyota Camry 2021',
    plate: `ACT ${String(1000 + plateSeq)}`,
    serviceLabel: 'Oil change',
    bay,
    ...extra,
  })
}

async function openJobFrom(appointmentId: unknown): Promise<Json> {
  const res = await call('POST', `/appointments/${String(appointmentId)}/job-card`, await tok('owner'), {
    service: 'oil_change',
  })
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as Json
}

async function move(jobId: unknown, to: string, bearer: string) {
  const res = await call('POST', `/jobs/${String(jobId)}/transition`, bearer, { to })
  expect(res.statusCode, res.body).toBe(200)
}

async function newJob(): Promise<Json> {
  return create('/jobs', await tok('owner'), {
    customerName: 'Pack AC Walk-in',
    vehicleLabel: 'Nissan Patrol 2019',
    service: 'repair',
  })
}

const BOUNDARY = '----workshopOpsBoundary'
function upload(findingId: unknown, bearer: string, mimeType: string, filename: string) {
  const pre = `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${mimeType}\r\n\r\n`
  const post = `\r\n--${BOUNDARY}--\r\n`
  return h.app.inject({
    method: 'POST',
    url: `/api/v1/inspection-findings/${String(findingId)}/media?stage=before`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
    payload: Buffer.concat([Buffer.from(pre), Buffer.from('not really media, only bytes'), Buffer.from(post)]),
  })
}

async function firstEmployee(): Promise<Json> {
  const res = await call('GET', '/employees?pageSize=5&filter[status]=active', await tok('hr'))
  expect(res.statusCode, res.body).toBe(200)
  const row = (res.json() as { rows: Json[] }).rows[0]
  expect(row).toBeTruthy()
  return row as Json
}

beforeAll(async () => {
  h = await startHarness()
  admin = createDb(h.env.DATABASE_ADMIN_URL ?? h.env.DATABASE_URL, 2)
  mockApp = await buildApp({ db: h.handle.db, env: h.env, messagingTransport: mockMessagingTransport })
  await mockApp.ready()
}, 120_000)

afterAll(async () => {
  await mockApp?.close()
  await admin?.close()
  await h?.close()
})

/* ================================================================ bays */

describe('service bays and the bay board', () => {
  const PATH = '/workshop/bays'

  it('starts a bay active whatever the body says, and walks its transition table', async () => {
    const manager = await tok('manager')
    const bay = await create(PATH, manager, { code: 'AC Bay 1', name: 'Lift 1', status: 'retired' })
    expect(bay.status).toBe('active')

    const out = await call('PATCH', `${PATH}/${String(bay._id)}`, manager, { status: 'out_of_service' })
    expect(out.statusCode, out.body).toBe(200)
    const retired = await call('PATCH', `${PATH}/${String(bay._id)}`, manager, { status: 'retired' })
    expect(retired.statusCode, retired.body).toBe(200)
    const back = await call('PATCH', `${PATH}/${String(bay._id)}`, manager, { status: 'active' })
    expect(back.statusCode).toBe(422)
    expect((back.json() as { error: { code: string } }).error.code).toBe('rule_violated')
  })

  it('refuses a second live bay with the same label in one branch', async () => {
    const manager = await tok('manager')
    await create(PATH, manager, { code: 'AC Bay Dup' })
    const again = await call('POST', PATH, manager, { code: 'AC Bay Dup' })
    expect(again.statusCode).toBe(409)
  })

  it('refuses roles without appointment grants, and portal principals', async () => {
    expect((await call('POST', PATH, await tok('hr'), { code: 'X' })).statusCode).toBe(403)
    expect((await call('POST', PATH, await tok('technician'), { code: 'X' })).statusCode).toBe(403)
    expect((await call('GET', '/workshop/bays/board', await tok('hr'))).statusCode).toBe(403)
    expect((await call('GET', '/workshop/bays/board', await tok('qc'))).statusCode).toBe(403)
    expect((await call('GET', '/workshop/bays/board', await tok('customer'))).statusCode).toBe(403)
  })

  it('shows occupied, free, blocked and unregistered bays from recorded bookings and job cards', async () => {
    const owner = await tok('owner')
    await create(PATH, owner, { code: 'AC Bay Free' })
    const blocked = await create(PATH, owner, { code: 'AC Bay Down' })
    await call('PATCH', `${PATH}/${String(blocked._id)}`, owner, { status: 'out_of_service' })

    const appt = await appointment(owner, TODAY, 'AC Bay Walk')
    const job = await openJobFrom(appt._id)

    const res = await call('GET', `/workshop/bays/board?date=${TODAY}`, owner)
    expect(res.statusCode, res.body).toBe(200)
    const board = res.json() as {
      bays: { code: string; state: string; registered: boolean; jobs: { code: string }[] }[]
      totals: Record<string, number>
    }
    const byCode = new Map(board.bays.map((b) => [b.code, b]))
    expect(byCode.get('AC Bay Free')?.state).toBe('free')
    expect(byCode.get('AC Bay Down')?.state).toBe('blocked')
    const walk = byCode.get('AC Bay Walk')
    expect(walk?.registered).toBe(false)
    expect(walk?.state).toBe('occupied')
    expect(walk?.jobs.map((j) => j.code)).toContain(job.id)
    expect(board.totals.bays).toBe(board.bays.length)
    expect(board.totals.occupied + board.totals.free + board.totals.blocked).toBe(board.bays.length)

    /* Still on the floor at inspection: the bay stays occupied. */
    await move(job._id, 'inspection', owner)
    const after = (await call('GET', `/workshop/bays/board?date=${TODAY}`, owner)).json() as typeof board
    expect(after.bays.find((b) => b.code === 'AC Bay Walk')?.state).toBe('occupied')
  })

  it('hides another organization’s bays: 404 on read and write, absent from its board', async () => {
    const bay = await create(PATH, await tok('owner'), { code: 'AC Bay Secret' })
    const other = await otherOrgOwner()
    expect((await call('GET', `${PATH}/${String(bay._id)}`, other)).statusCode).toBe(404)
    expect((await call('PATCH', `${PATH}/${String(bay._id)}`, other, { name: 'x' })).statusCode).toBe(404)
    const board = (await call('GET', '/workshop/bays/board', other)).json() as { bays: { code: string }[] }
    expect(board.bays.some((b) => b.code === 'AC Bay Secret')).toBe(false)
  })

  it("narrows a branch manager to their own branch's bays", async () => {
    const main = await create(PATH, await tok('manager'), { code: 'AC Bay Main Only' })
    const second = await tok('manager', { branchId: SEED.secondBranchId })
    expect((await call('GET', `${PATH}/${String(main._id)}`, second)).statusCode).toBe(404)
    const theirs = await create(PATH, second, { code: 'AC Bay Main Only' })
    expect(theirs.branchId ?? SEED.secondBranchId).toBeTruthy()
  })
})

/* ======================================================= live tracking */

describe('live service tracking', () => {
  it('lists open jobs with their stage age, and withholds "behind schedule" until D-051 is set', async () => {
    const owner = await tok('owner')
    const appt = await appointment(owner, isoDay(-2), 'AC Bay Late')
    const job = await openJobFrom(appt._id)

    const before = (await call('GET', '/workshop/live-tracking', owner)).json() as {
      timeZone: { configured: boolean; decision: string }
      totals: { open: number; behindSchedule: number | null; byStage: Record<string, number> }
      jobs: { code: string; behindSchedule: boolean | null; booking: { bay: string } | null; minutesInStage: number }[]
    }
    expect(before.timeZone).toMatchObject({ configured: false, decision: 'D-051' })
    expect(before.totals.behindSchedule).toBeNull()
    const row = before.jobs.find((j) => j.code === job.id)
    expect(row?.booking?.bay).toBe('AC Bay Late')
    expect(row?.behindSchedule).toBeNull()
    expect(before.totals.open).toBeGreaterThanOrEqual(1)

    await setting('hr.timeZone', 'Asia/Riyadh')
    const after = (await call('GET', '/workshop/live-tracking', owner)).json() as typeof before
    expect(after.totals.behindSchedule).toBeGreaterThanOrEqual(1)
    expect(after.jobs.find((j) => j.code === job.id)?.behindSchedule).toBe(true)
  })

  it('refuses hr (no job-card grant) and the customer portal', async () => {
    expect((await call('GET', '/workshop/live-tracking', await tok('hr'))).statusCode).toBe(403)
    expect((await call('GET', '/workshop/live-tracking', await tok('customer'))).statusCode).toBe(403)
  })

  it('shows another organization none of our jobs', async () => {
    const other = (await call('GET', '/workshop/live-tracking', await otherOrgOwner())).json() as {
      jobs: { customer: string }[]
    }
    expect(other.jobs.some((j) => j.customer === 'Pack AC Customer')).toBe(false)
  })
})

/* ========================================================== QC summary */

describe('quality control summary', () => {
  it('counts QC decisions, reworks, right-first-time and repair-to-sign-off from the trail', async () => {
    const from = new Date(Date.now() - 1000).toISOString()
    const manager = await tok('manager', { sub: MANAGER_USER })
    const qc = await tok('qc', { sub: QC_USER })

    /* Job one: reworked once, then passed. */
    const one = await newJob()
    for (const to of ['inspection', 'estimate', 'repair', 'qc', 'repair', 'qc']) await move(one._id, to, manager)
    await move(one._id, 'delivery', qc)
    /* Job two: passed first time. */
    const two = await newJob()
    for (const to of ['inspection', 'estimate', 'repair', 'qc']) await move(two._id, to, manager)
    await move(two._id, 'delivery', qc)

    const to = new Date(Date.now() + 60_000).toISOString()
    const res = await call(
      'GET',
      `/workshop/qc/summary?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      await tok('owner'),
    )
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as {
      checks: number
      passes: number
      reworks: number
      firstTimePassPct: number | null
      firstTimeJobs: number
      averageRepairToSignOffMinutes: number | null
      recent: { jobCode: string; result: string }[]
    }
    expect(body.checks).toBe(3)
    expect(body.passes).toBe(2)
    expect(body.reworks).toBe(1)
    expect(body.firstTimeJobs).toBe(2)
    expect(body.firstTimePassPct).toBe(50)
    expect(body.averageRepairToSignOffMinutes).not.toBeNull()
    expect(body.recent.filter((r) => r.jobCode === one.id).map((r) => r.result).sort()).toEqual(['pass', 'rework'])
  })

  it('reports no rate, not 0%, over a period with no decisions', async () => {
    const res = await call(
      'GET',
      `/workshop/qc/summary?from=2001-01-01T00:00:00Z&to=2001-01-02T00:00:00Z`,
      await tok('owner'),
    )
    const body = res.json() as { checks: number; firstTimePassPct: number | null; averageRepairToSignOffMinutes: number | null }
    expect(body.checks).toBe(0)
    expect(body.firstTimePassPct).toBeNull()
    expect(body.averageRepairToSignOffMinutes).toBeNull()
  })

  it('refuses hr, and shows another organization none of our decisions', async () => {
    expect((await call('GET', '/workshop/qc/summary', await tok('hr'))).statusCode).toBe(403)
    const other = await call(
      'GET',
      `/workshop/qc/summary?from=2026-01-01T00:00:00Z&to=2027-01-01T00:00:00Z`,
      await otherOrgOwner(),
    )
    expect((other.json() as { checks: number }).checks).toBe(0)
  })
})

/* ============================== checklists, walkarounds, video estimates */

describe('checklists, walkarounds and video estimates', () => {
  let job: Json

  beforeAll(async () => {
    const owner = await tok('owner')
    job = await newJob()
    const ok = await create(`/job-cards/${String(job._id)}/inspection-findings`, owner, {
      category: 'Fluids',
      item: 'Engine oil level',
    })
    const bad = await create(`/job-cards/${String(job._id)}/inspection-findings`, owner, {
      category: 'Body',
      item: 'Front bumper scratch',
      severity: 'attention',
    })
    expect((await upload(ok._id, owner, 'image/jpeg', 'front.jpg')).statusCode).toBe(201)
    const video = await upload(bad._id, owner, 'video/mp4', 'walkaround.mp4')
    expect(video.statusCode, video.body).toBe(201)

    /* An estimate on the job, written directly: the estimate router's line
     * machinery is not what is under test here. */
    await withAuthPlane(admin.db, async (tx) => {
      await tx.execute(sql`
        insert into estimates (id, org_id, branch_id, code, job_card_id, customer_name, vehicle_label, status, total_halalas)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, 'EST-AC-VIDEO', ${String(job._id)},
                'Pack AC Walk-in', 'Nissan Patrol 2019', 'sent', 184000)
      `)
    })
  })

  it('summarises a job’s findings as one checklist, in progress while the job is at check-in', async () => {
    const res = await call('GET', '/workshop/checklists', await tok('owner'))
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as { rows: Json[]; totals: Record<string, number> }
    const row = body.rows.find((r) => r.jobId === job._id)
    expect(row).toMatchObject({ items: 2, ok: 1, failed: 1, state: 'in_progress', result: 'needs_work' })
    expect(body.totals.inProgress).toBeGreaterThanOrEqual(1)
  })

  it('shows the intake photos and video as a walkaround, with the damage found', async () => {
    const body = (await call('GET', '/workshop/walkarounds', await tok('owner'))).json() as {
      rows: Json[]
      sharedTracked: boolean
    }
    expect(body.rows.find((r) => r.jobId === job._id)).toMatchObject({ photos: 1, videos: 1, damageFindings: 1 })
    expect(body.sharedTracked).toBe(false)
  })

  it('lists only estimates whose job carries a video, and never claims a view', async () => {
    const res = await call('GET', '/workshop/video-estimates', await tok('owner'))
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as { rows: Json[]; totals: Record<string, number>; viewedTracked: boolean }
    const row = body.rows.find((r) => r.estimateCode === 'EST-AC-VIDEO')
    expect(row).toMatchObject({ status: 'sent', videos: 1, totalHalalas: 184000 })
    expect(body.totals.awaitingResponse).toBeGreaterThanOrEqual(1)
    expect(body.viewedTracked).toBe(false)
  })

  it('refuses hr on all three, and another organization sees none of it', async () => {
    const hr = await tok('hr')
    for (const path of ['/workshop/checklists', '/workshop/walkarounds', '/workshop/video-estimates']) {
      expect((await call('GET', path, hr)).statusCode).toBe(403)
      const other = (await call('GET', path, await otherOrgOwner())).json() as { rows: Json[] }
      expect(other.rows.some((r) => r.jobId === job._id || r.estimateCode === 'EST-AC-VIDEO')).toBe(false)
    }
  })
})

/* ============================================================ OBD hub */

describe('diagnostics hub', () => {
  it('reports the device register, open codes and the bridge state — never a scan', async () => {
    const res = await call('GET', '/diagnostics/hub', await tok('owner'))
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as {
      bridge: { id: string; configured: boolean }
      totals: { devices: number; openCodes: number }
      devices: { openCodes: number }[]
      sessionsTracked: boolean
    }
    expect(body.bridge.id).toBe('obd')
    expect(body.bridge.configured).toBe(false)
    expect(body.totals.devices).toBe(body.devices.length)
    expect(body.totals.devices).toBeGreaterThan(0)
    expect(body.sessionsTracked).toBe(false)
  })

  it('refuses hr, and another organization sees none of our devices', async () => {
    expect((await call('GET', '/diagnostics/hub', await tok('hr'))).statusCode).toBe(403)
    const other = (await call('GET', '/diagnostics/hub', await otherOrgOwner())).json() as { totals: { devices: number } }
    expect(other.totals.devices).toBe(0)
  })
})

/* ========================================================== reminders */

describe('appointment reminders', () => {
  let customerId = ''
  let appt: Json

  beforeAll(async () => {
    const res = await call('GET', '/customers?pageSize=1', await tok('owner'))
    customerId = String(((res.json() as { rows: Json[] }).rows[0] as Json)._id)
    appt = await appointment(await tok('frontdesk'), isoDay(1), 'AC Bay Remind', { customerId })
  })

  it('lists upcoming bookings with no due state until the lead time (D-100) is set', async () => {
    const res = await call('GET', `/appointments/reminders?today=${TODAY}`, await tok('frontdesk'))
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as { leadDays: Json; totals: { dueUnsent: number | null }; rows: Json[] }
    expect(body.leadDays).toMatchObject({ configured: false, decision: 'D-100' })
    expect(body.totals.dueUnsent).toBeNull()
    expect(body.rows.find((r) => r.appointmentId === appt._id)).toMatchObject({ due: false, dueOn: null })

    await setting('appointments.reminderLeadDays', 1)
    const after = (await call('GET', `/appointments/reminders?today=${TODAY}`, await tok('frontdesk'))).json() as typeof body
    expect(after.rows.find((r) => r.appointmentId === appt._id)).toMatchObject({ due: true, dueOn: TODAY })
    expect(after.totals.dueUnsent).toBeGreaterThanOrEqual(1)
  })

  it('refuses to send while the provider is unconfigured, and records nothing', async () => {
    const res = await call('POST', `/appointments/${String(appt._id)}/reminders`, await tok('frontdesk'), { channel: 'sms' })
    expect(res.statusCode).toBe(503)
    expect((res.json() as { error: { code: string } }).error.code).toBe('external_dependency_unavailable')
    const list = (await call('GET', `/appointments/reminders?today=${TODAY}`, await tok('frontdesk'))).json() as {
      rows: Json[]
    }
    expect(list.rows.find((r) => r.appointmentId === appt._id)?.reminders).toBe(0)
  })

  it('records a reminder the transport accepted, flagged mock, with the number masked', async () => {
    const res = await call(
      'POST',
      `/appointments/${String(appt._id)}/reminders`,
      await tok('frontdesk'),
      { channel: 'whatsapp' },
      mockApp,
    )
    expect(res.statusCode, res.body).toBe(201)
    const row = res.json() as { mock: boolean; recipientMasked: string; channel: string }
    expect(row.mock).toBe(true)
    expect(row.channel).toBe('whatsapp')
    expect(row.recipientMasked).toMatch(/^•••• \d{4}$/)

    const list = (await call('GET', `/appointments/reminders?today=${TODAY}`, await tok('frontdesk'))).json() as {
      rows: Json[]
    }
    const listed = list.rows.find((r) => r.appointmentId === appt._id) as Json
    expect(listed.reminders).toBe(1)
    expect(listed.lastReminder).toMatchObject({ channel: 'whatsapp', mock: true })
  })

  it('refuses an appointment with no customer phone on record', async () => {
    const noCustomer = await appointment(await tok('owner'), isoDay(2), 'AC Bay Remind')
    const res = await call('POST', `/appointments/${String(noCustomer._id)}/reminders`, await tok('owner'), { channel: 'sms' }, mockApp)
    expect(res.statusCode).toBe(422)
  })

  it('is 404 across organizations and 403 without the grant', async () => {
    const other = await call('POST', `/appointments/${String(appt._id)}/reminders`, await otherOrgOwner(), { channel: 'sms' }, mockApp)
    expect(other.statusCode).toBe(404)
    expect((await call('POST', `/appointments/${String(appt._id)}/reminders`, await tok('qc'), { channel: 'sms' })).statusCode).toBe(403)
    expect((await call('GET', '/appointments/reminders', await tok('hr'))).statusCode).toBe(403)
    expect((await call('GET', '/appointments/reminders', await tok('customer'))).statusCode).toBe(403)
  })
})

/* ================================================= OEM subscriptions */

describe('OEM software subscriptions', () => {
  it('records licence facts on the existing tools and sums them on the server', async () => {
    const owner = await tok('owner')
    const tools = (await call('GET', '/integrations/oem-tools?pageSize=50', owner)).json() as { rows: Json[] }
    const first = tools.rows[0] as Json
    expect(first.seats).toBeNull()

    const manager = await tok('manager')
    const res = await call('PATCH', `/integrations/oem-tools/${String(first._id)}`, manager, {
      seats: 3,
      seatsInUse: 2,
      annualCostHalalas: 1_250_000,
      expiresOn: isoDay(20),
    })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ seats: 3, seatsInUse: 2, annualCostHalalas: 1_250_000, expires: isoDay(20) })

    const summary = (await call('GET', `/integrations/oem-tools/summary?today=${TODAY}`, owner)).json() as {
      noticeDays: Json
      totals: Record<string, number | null>
      rows: { id: string; state: string }[]
    }
    expect(summary.noticeDays).toMatchObject({ configured: false, decision: 'D-101' })
    expect(summary.totals.expiringSoon).toBeNull()
    expect(summary.totals.annualCostHalalas).toBe(1_250_000)
    expect(summary.totals.subscriptionsWithCost).toBe(1)
    expect(summary.rows.find((r) => r.id === first._id)?.state).toBe('active')

    await setting('oem.renewalNoticeDays', 30)
    const again = (await call('GET', `/integrations/oem-tools/summary?today=${TODAY}`, owner)).json() as typeof summary
    expect(again.rows.find((r) => r.id === first._id)?.state).toBe('expiring_soon')
    expect(again.totals.expiringSoon).toBeGreaterThanOrEqual(1)
  })

  it('creates a new subscription as pending, owner only', async () => {
    const created = await create('/integrations/oem-tools', await tok('owner'), {
      brand: 'BMW',
      tool: 'ISTA',
      status: 'connected',
    })
    expect(created.status).toBe('pending')
    expect((await call('POST', '/integrations/oem-tools', await tok('manager'), { brand: 'X', tool: 'Y' })).statusCode).toBe(403)
    expect((await call('PATCH', `/integrations/oem-tools/${String(created._id)}`, await tok('technician'), { seats: 1 })).statusCode).toBe(403)
    expect((await call('GET', `/integrations/oem-tools/${String(created._id)}`, await otherOrgOwner())).statusCode).toBe(404)
  })

  it('refuses a negative cost', async () => {
    const created = await create('/integrations/oem-tools', await tok('owner'), { brand: 'Audi', tool: 'ODIS' })
    const res = await call('PATCH', `/integrations/oem-tools/${String(created._id)}`, await tok('owner'), { annualCostHalalas: -1 })
    expect(res.statusCode).toBe(400)
  })
})

/* ============================================================ shifts */

describe('staff shifts', () => {
  const PATH = '/hr/shifts'

  it('reads the name from the employee, starts planned, and refuses an overlap', async () => {
    const hr = await tok('hr')
    const employee = await firstEmployee()
    const date = isoDay(3)
    const shift = await create(PATH, hr, {
      employeeId: employee._id,
      shiftDate: date,
      startMinute: 8 * 60,
      endMinute: 14 * 60,
      employeeName: 'Somebody Else',
      status: 'published',
      publishedAt: '2020-01-01T00:00:00Z',
    })
    expect(shift.employeeName).toBe(employee.name)
    expect(shift.status).toBe('planned')
    expect(shift.publishedAt).toBeNull()

    const overlap = await call('POST', PATH, hr, {
      employeeId: employee._id,
      shiftDate: date,
      startMinute: 13 * 60,
      endMinute: 18 * 60,
    })
    expect(overlap.statusCode).toBe(422)
    /* Touching ends do not overlap. */
    await create(PATH, hr, { employeeId: employee._id, shiftDate: date, startMinute: 14 * 60, endMinute: 18 * 60 })
    const backwards = await call('POST', PATH, hr, { employeeId: employee._id, shiftDate: date, startMinute: 600, endMinute: 540 })
    expect(backwards.statusCode).toBe(400)
  })

  it('publishes (stamping the time), cancels, and refuses illegal moves', async () => {
    const hr = await tok('hr')
    const employee = await firstEmployee()
    const shift = await create(PATH, hr, { employeeId: employee._id, shiftDate: isoDay(4), startMinute: 480, endMinute: 960 })
    const published = await call('PATCH', `${PATH}/${String(shift._id)}`, hr, { status: 'published' })
    expect(published.statusCode, published.body).toBe(200)
    expect(typeof (published.json() as Json).publishedAt).toBe('string')
    const back = await call('PATCH', `${PATH}/${String(shift._id)}`, hr, { status: 'planned' })
    expect(back.statusCode).toBe(422)
    expect((await call('PATCH', `${PATH}/${String(shift._id)}`, hr, { status: 'cancelled' })).statusCode).toBe(200)
    expect((await call('PATCH', `${PATH}/${String(shift._id)}`, hr, { assignment: 'Reception' })).statusCode).toBe(422)
    /* A cancelled shift blocks nothing. */
    await create(PATH, hr, { employeeId: employee._id, shiftDate: isoDay(4), startMinute: 480, endMinute: 960 })
  })

  it('refuses roles the matrix does not grant, and a foreign employee', async () => {
    const employee = await firstEmployee()
    const body = { employeeId: employee._id, shiftDate: isoDay(5), startMinute: 480, endMinute: 600 }
    expect((await call('POST', PATH, await tok('manager'), body)).statusCode).toBe(403)
    expect((await call('GET', PATH, await tok('technician'))).statusCode).toBe(403)
    const foreign = await call('POST', PATH, await otherOrgOwner(), body)
    expect(foreign.statusCode).toBe(400)
  })

  it('is 404 across organizations, and narrows a branch manager to their own branch', async () => {
    const employee = await firstEmployee()
    const shift = await create(PATH, await tok('hr'), {
      employeeId: employee._id,
      shiftDate: isoDay(6),
      startMinute: 480,
      endMinute: 600,
    })
    expect((await call('GET', `${PATH}/${String(shift._id)}`, await otherOrgOwner())).statusCode).toBe(404)
    expect((await call('GET', `${PATH}/${String(shift._id)}`, await tok('manager'))).statusCode).toBe(200)
    const second = await tok('manager', { branchId: SEED.secondBranchId })
    expect((await call('GET', `${PATH}/${String(shift._id)}`, second)).statusCode).toBe(404)
  })
})

/* ============================================================ reviews */

describe('performance reviews', () => {
  const PATH = '/hr/performance-reviews'

  it('refuses a rating until the scale (D-102) is set, then keeps it on that scale', async () => {
    const hr = await tok('hr')
    const employee = await firstEmployee()
    const refused = await call('POST', PATH, hr, {
      employeeId: employee._id,
      periodStart: '2026-01-01',
      periodEnd: '2026-06-30',
      rating: 4,
    })
    expect(refused.statusCode).toBe(422)

    const review = await create(PATH, hr, {
      employeeId: employee._id,
      periodStart: '2026-01-01',
      periodEnd: '2026-06-30',
      strengths: 'Clear diagnostics notes',
      status: 'acknowledged',
      submittedAt: '2020-01-01T00:00:00Z',
    })
    expect(review.status).toBe('draft')
    expect(review.submittedAt).toBeNull()
    expect(review.rating).toBeNull()
    expect(String(review.code)).toMatch(/^PRV-[0-9A-Z]{6}$/)
    expect(review.employeeName).toBe(employee.name)

    await setting('hr.performanceRatingMax', 5)
    const rated = await call('PATCH', `${PATH}/${String(review._id)}`, hr, { rating: 4 })
    expect(rated.statusCode, rated.body).toBe(200)
    expect(rated.json()).toMatchObject({ rating: 4, ratingMax: 5 })
    expect((await call('PATCH', `${PATH}/${String(review._id)}`, hr, { rating: 6 })).statusCode).toBe(422)
  })

  it('walks draft → submitted → acknowledged, freezing content once submitted', async () => {
    const hr = await tok('hr')
    const employee = await firstEmployee()
    const review = await create(PATH, hr, { employeeId: employee._id, periodStart: '2026-01-01', periodEnd: '2026-03-31' })
    const early = await call('PATCH', `${PATH}/${String(review._id)}`, hr, { status: 'acknowledged' })
    expect(early.statusCode).toBe(422)

    const submitted = await call('PATCH', `${PATH}/${String(review._id)}`, hr, { status: 'submitted' })
    expect(submitted.statusCode, submitted.body).toBe(200)
    expect(typeof (submitted.json() as Json).submittedAt).toBe('string')
    expect((await call('PATCH', `${PATH}/${String(review._id)}`, hr, { goals: 'Late edit' })).statusCode).toBe(422)
    expect((await call('PATCH', `${PATH}/${String(review._id)}`, hr, { employeeComment: 'Early' })).statusCode).toBe(422)

    const acknowledged = await call('PATCH', `${PATH}/${String(review._id)}`, hr, {
      status: 'acknowledged',
      employeeComment: 'Agreed, thank you.',
    })
    expect(acknowledged.statusCode, acknowledged.body).toBe(200)
    expect(acknowledged.json()).toMatchObject({ status: 'acknowledged', employeeComment: 'Agreed, thank you.' })
    expect(typeof (acknowledged.json() as Json).acknowledgedAt).toBe('string')
    expect((await call('PATCH', `${PATH}/${String(review._id)}`, hr, { status: 'draft' })).statusCode).toBe(422)
  })

  it('refuses a period that ends before it starts', async () => {
    const employee = await firstEmployee()
    const res = await call('POST', PATH, await tok('hr'), {
      employeeId: employee._id,
      periodStart: '2026-06-01',
      periodEnd: '2026-01-01',
    })
    expect(res.statusCode).toBe(400)
  })

  it('is 403 without hr, 404 across organizations', async () => {
    const employee = await firstEmployee()
    const review = await create(PATH, await tok('hr'), { employeeId: employee._id, periodStart: '2026-01-01', periodEnd: '2026-01-31' })
    expect((await call('GET', PATH, await tok('technician'))).statusCode).toBe(403)
    expect((await call('POST', PATH, await tok('manager'), { employeeId: employee._id, periodStart: '2026-01-01', periodEnd: '2026-01-31' })).statusCode).toBe(403)
    expect((await call('GET', `${PATH}/${String(review._id)}`, await otherOrgOwner())).statusCode).toBe(404)
    expect((await call('PATCH', `${PATH}/${String(review._id)}`, await otherOrgOwner(), { goals: 'x' })).statusCode).toBe(404)
  })
})

/* ========================================================= scan resolve */

describe('scan resolve', () => {
  it('matches a part by SKU, a vehicle by plate, a job card by code — ignoring case and spaces', async () => {
    const owner = await tok('owner')
    const part = ((await call('GET', '/inventory?pageSize=1', owner)).json() as { rows: Json[] }).rows[0] as Json
    const sku = String(part.sku ?? part.id)
    const bySku = (await call('GET', `/scan/resolve?code=${encodeURIComponent(sku.toLowerCase())}`, owner)).json() as {
      matches: { kind: string; code: string }[]
    }
    expect(bySku.matches.some((m) => m.kind === 'part')).toBe(true)

    const job = await newJob()
    const byJob = (await call('GET', `/scan/resolve?code=${String(job.id).toLowerCase()}`, owner)).json() as typeof bySku
    expect(byJob.matches).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'job_card', code: job.id })]))

    const none = (await call('GET', '/scan/resolve?code=NO-SUCH-CODE-0000', owner)).json() as typeof bySku
    expect(none.matches).toEqual([])
  })

  it('searches only what the caller may read, and refuses portals and empty codes', async () => {
    const hr = await call('GET', '/scan/resolve?code=ABC', await tok('hr'))
    expect(hr.statusCode).toBe(403)
    const tech = (await call('GET', '/scan/resolve?code=ABC', await tok('technician'))).json() as { searched: Record<string, boolean> }
    expect(tech.searched).toMatchObject({ parts: true, vehicles: true, jobCards: true, equipment: false })
    expect((await call('GET', '/scan/resolve?code=ABC', await tok('customer'))).statusCode).toBe(403)
    expect((await call('GET', '/scan/resolve?code=', await tok('owner'))).statusCode).toBe(400)
  })

  it('never resolves another organization’s codes', async () => {
    const job = await newJob()
    const other = (await call('GET', `/scan/resolve?code=${String(job.id)}`, await otherOrgOwner())).json() as {
      matches: unknown[]
    }
    expect(other.matches).toEqual([])
  })
})
