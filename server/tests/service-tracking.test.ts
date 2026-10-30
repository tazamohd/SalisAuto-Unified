/** Customer notification on every job move, and the live ETA (CC-08) —
 *  `notifications/service-moves.ts`, driven through the job-timer and
 *  job-transition routes.
 *
 *  What each group proves:
 *
 *  - One notification per event: start, each kind of pause, work finished and
 *    ready for delivery each file exactly one inbox row, and a replayed move
 *    (same source) files none.
 *  - Channel: the customer's portal profile picks WhatsApp over SMS, the MM-08
 *    per-event opt-out stops the external message but not the inbox row, and an
 *    unconfigured transport is recorded as `unavailable`, never as sent.
 *  - ETA: now + expected - worked while running, none while paused, and a
 *    pause shifts the estimate later by the length of the pause.
 *
 *  Time is made deterministic by backdating through SQL, never by sleeping.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { jobEtaMs, serviceMoveForPauseReason, serviceMoveMessage } from '@salis/contract/rules'
import type { DbHandle } from '../src/db/client'
import {
  MessagingUnavailable,
  type MessagingDispatch,
  type MessagingTransport,
} from '../src/integrations/messaging'
import { SEED, startHarness, type Harness, presetOrgDecisions } from './harness'

let harness: Harness
const sent: MessagingDispatch[] = []
let transportMode: 'mock' | 'unconfigured' = 'mock'

const transport: MessagingTransport = {
  name: 'test',
  configured: true,
  async dispatch(message) {
    if (transportMode === 'unconfigured') throw new MessagingUnavailable(['UNIFONIC_APP_SID'])
    sent.push(message)
    return { dispatchedAt: new Date().toISOString(), mock: true }
  },
}

type Tx = Parameters<Parameters<DbHandle['db']['transaction']>[0]>[0]

async function asOrg<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return fn(tx)
  })
}

async function rows<T>(query: ReturnType<typeof sql>): Promise<T[]> {
  return (await asOrg((tx) => tx.execute(query))) as unknown as T[]
}

function call(method: 'GET' | 'POST' | 'PUT', url: string, token: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

interface World {
  techToken: string
  jobId: string
  jobCode: string
  customerId: string
}

let manager: string

/** A technician, a customer, and a job for them. `prefs` is the customer's
 *  portal profile: which external channel they switched on. */
async function newWorld(options: {
  expectedMinutes?: number | null
  prefs?: { sms?: boolean; whatsapp?: boolean } | null
}): Promise<World> {
  const techId = ulid()
  const techSub = ulid()
  const customerId = ulid()
  const jobId = ulid()
  const jobCode = `JOB-${ulid().slice(-8)}`
  const phone = `+9665${Math.floor(Math.random() * 1e8).toString().padStart(8, '0')}`
  await asOrg(async (tx) => {
    /* 0138 (ownership reference integrity) refuses a technician whose user is
     * not in `users` — the `own`/`assigned` data scopes key off that column —
     * so the login row comes first. */
    await tx.execute(sql`
      insert into users (id, org_id, branch_id, email, name, role)
      values (${techSub}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`${techSub.toLowerCase()}@tracking.test`}, 'Tracking Tech', 'technician')`)
    await tx.execute(sql`
      insert into technicians (id, org_id, branch_id, name, user_id)
      values (${techId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Tracking Tech', ${techSub})`)
    await tx.execute(sql`
      insert into customers (id, org_id, branch_id, name, phone)
      values (${customerId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Tracking Customer', ${phone})`)
    /* 0118 (CC-02) records who set an expected duration, when, and from what
     * source, and its CHECKs refuse a minute count without the other three. */
    const expected = options.expectedMinutes ?? null
    await tx.execute(sql`
      insert into job_cards
        (id, org_id, branch_id, code, customer_id, customer_name, vehicle_label, service, status, stage, priority,
         assigned_tech_id, expected_minutes, expected_source, expected_set_by, expected_set_at)
      values
        (${jobId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${jobCode}, ${customerId}, 'Tracking Customer', 'Test Vehicle',
         'oil_change', 'in_progress', 'repair', 'medium', ${techId}, ${expected},
         ${expected === null ? null : 'manual'}, ${expected === null ? null : techSub},
         ${expected === null ? null : sql`now()`})`)
    if (options.prefs) {
      const userId = ulid()
      await tx.execute(sql`
        insert into users (id, org_id, branch_id, email, name, role, customer_id)
        values (${userId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`${userId}@example.test`}, 'Portal User', 'customer', ${customerId})`)
      await tx.execute(sql`
        insert into portal_contact_prefs (id, org_id, branch_id, user_id, preferred_language, notify_sms, notify_whatsapp)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${userId}, 'en',
                ${options.prefs.sms ?? false}, ${options.prefs.whatsapp ?? false})`)
    }
  })
  const techToken = await harness.token('technician', { sub: techSub, name: 'Tracking Tech' })
  return { techToken, jobId, jobCode, customerId }
}

async function inbox(customerId: string) {
  return rows<{ title: string; category: string }>(
    sql`select title, category from customer_notifications where customer_id = ${customerId} order by created_at, id`,
  )
}

async function moves(jobId: string) {
  return rows<{ event: string; source_ref: string; external_channel: string | null; external_outcome: string | null }>(
    sql`select event, source_ref, external_channel, external_outcome from job_service_moves where job_card_id = ${jobId} order by created_at, id`,
  )
}

async function eta(jobId: string) {
  const [row] = await rows<{ eta_ms: number | null; eta_paused: boolean; now_ms: number }>(
    sql`select (extract(epoch from eta_at) * 1000)::float8 as eta_ms, eta_paused,
               (extract(epoch from now()) * 1000)::float8 as now_ms
          from job_cards where id = ${jobId}`,
  )
  return row as { eta_ms: number | null; eta_paused: boolean; now_ms: number }
}

async function backdateAllTimers(jobId: string, minutes: number) {
  await asOrg((tx) =>
    tx.execute(sql`
      update job_time_entries set started_at = started_at - make_interval(mins => ${minutes}::int) where job_card_id = ${jobId}`),
  )
}

async function backdateOpenPause(jobId: string, minutes: number) {
  await asOrg((tx) =>
    tx.execute(sql`
      update job_pauses set started_at = started_at - make_interval(mins => ${minutes}::int)
       where job_time_entry_id in (select id from job_time_entries where job_card_id = ${jobId})`),
  )
}

beforeAll(async () => {
  harness = await startHarness({ messagingTransport: transport })
  /* This suite's subject is not recording QC; cards leave quality check
   * without a recorded attempt (gate D-219, proven in stage-gates.test.ts). */
  await presetOrgDecisions(harness.env, { 'workshop.gateQcRecorded': false })
  manager = await harness.token('manager', { sub: ulid() })
  await call('PUT', '/job-timer/settings', manager, { requireOpenShift: false })
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('the pure rules', () => {
  it('maps pause reasons to the customer-facing moves', () => {
    expect(serviceMoveForPauseReason('waiting_parts')).toBe('waiting_parts')
    expect(serviceMoveForPauseReason('waiting_approval')).toBe('waiting_approval')
    expect(serviceMoveForPauseReason('prayer')).toBe('paused')
    expect(serviceMoveForPauseReason('waiting_customer')).toBe('paused')
  })

  it('states no ETA while paused or without an expected duration', () => {
    expect(jobEtaMs({ expectedMinutes: 60, workedMinutes: 10, paused: true, nowMs: 0 })).toBeNull()
    expect(jobEtaMs({ expectedMinutes: null, workedMinutes: 10, paused: false, nowMs: 0 })).toBeNull()
    expect(jobEtaMs({ expectedMinutes: 60, workedMinutes: 10, paused: false, nowMs: 0 })).toBe(50 * 60_000)
    expect(jobEtaMs({ expectedMinutes: 60, workedMinutes: 90, paused: false, nowMs: 0 })).toBe(0)
  })

  it('has wording in both languages for the job code', () => {
    expect(serviceMoveMessage('started', 'en', 'J1').body).toContain('J1')
    expect(serviceMoveMessage('ready_for_delivery', 'ar', 'J1').title).toMatch(/[؀-ۿ]/)
  })
})

describe('one notification per event', () => {
  it('files one inbox row for a start and none for a second timer on the same job', async () => {
    const w = await newWorld({ expectedMinutes: 120 })
    const started = await call('POST', '/job-timer/start', w.techToken, { jobCardId: w.jobId })
    expect(started.statusCode, started.body).toBe(201)
    expect((await inbox(w.customerId)).map((r) => r.title)).toEqual([serviceMoveMessage('started', 'ar', w.jobCode).title])
    expect(await moves(w.jobId)).toHaveLength(1)

    await call('POST', '/job-timer/stop', w.techToken, {})
    await call('POST', '/job-timer/start', w.techToken, { jobCardId: w.jobId })
    expect(await inbox(w.customerId)).toHaveLength(1)
    expect(await moves(w.jobId)).toHaveLength(1)
  })

  it('files one row per pause, with waiting-for-parts and waiting-for-approval as their own moves', async () => {
    const w = await newWorld({ expectedMinutes: 120 })
    await call('POST', '/job-timer/start', w.techToken, { jobCardId: w.jobId })

    for (const [reasonCode, note] of [
      ['prayer', undefined],
      ['waiting_parts', 'brake pads on order'],
      ['waiting_approval', 'customer approving extra work'],
    ] as const) {
      const paused = await call('POST', '/job-timer/pause', w.techToken, { reasonCode, note })
      expect(paused.statusCode, paused.body).toBe(200)
      const resumed = await call('POST', '/job-timer/resume', w.techToken, {})
      expect(resumed.statusCode, resumed.body).toBe(200)
    }

    const events = (await moves(w.jobId)).map((m) => m.event)
    expect(events).toEqual(['started', 'paused', 'waiting_parts', 'waiting_approval'])
    expect(await inbox(w.customerId)).toHaveLength(4)
  })

  it('files work finished and ready for delivery once each, on the stage transitions', async () => {
    const w = await newWorld({ expectedMinutes: 60 })
    const qc = await call('POST', `/jobs/${w.jobId}/transition`, manager, { to: 'qc' })
    expect(qc.statusCode, qc.body).toBe(200)
    expect((await moves(w.jobId)).map((m) => m.event)).toEqual(['work_finished'])

    const back = await call('POST', `/jobs/${w.jobId}/transition`, manager, { to: 'repair' })
    expect(back.statusCode, back.body).toBe(200)
    await call('POST', `/jobs/${w.jobId}/transition`, manager, { to: 'qc' })
    expect((await moves(w.jobId)).map((m) => m.event)).toEqual(['work_finished'])
    expect(await inbox(w.customerId)).toHaveLength(1)
  })

  it('files nothing for a job with no customer on record', async () => {
    const w = await newWorld({ expectedMinutes: 60 })
    await asOrg((tx) => tx.execute(sql`update job_cards set customer_id = null where id = ${w.jobId}`))
    const started = await call('POST', '/job-timer/start', w.techToken, { jobCardId: w.jobId })
    expect(started.statusCode, started.body).toBe(201)
    expect(await moves(w.jobId)).toHaveLength(0)
  })
})

describe('the customer channel', () => {
  it('prefers WhatsApp over SMS and sends exactly one external message', async () => {
    sent.length = 0
    const w = await newWorld({ prefs: { sms: true, whatsapp: true } })
    await call('POST', '/job-timer/start', w.techToken, { jobCardId: w.jobId })
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ channel: 'whatsapp' })
    expect(await moves(w.jobId)).toMatchObject([{ external_channel: 'whatsapp', external_outcome: 'sent_mock' }])
  })

  it('uses SMS when only SMS is on, and the inbox alone when neither is', async () => {
    sent.length = 0
    const sms = await newWorld({ prefs: { sms: true } })
    await call('POST', '/job-timer/start', sms.techToken, { jobCardId: sms.jobId })
    expect(sent.map((m) => m.channel)).toEqual(['sms'])

    sent.length = 0
    const none = await newWorld({ prefs: null })
    await call('POST', '/job-timer/start', none.techToken, { jobCardId: none.jobId })
    expect(sent).toHaveLength(0)
    expect(await moves(none.jobId)).toMatchObject([{ external_channel: null, external_outcome: 'no_channel' }])
    expect(await inbox(none.customerId)).toHaveLength(1)
  })

  it('honours the MM-08 opt-out for the service event: no message, inbox row kept', async () => {
    sent.length = 0
    const w = await newWorld({ prefs: { sms: true } })
    await asOrg((tx) =>
      tx.execute(sql`
        insert into customer_notification_preferences (id, org_id, branch_id, customer_id, channel, event, enabled)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${w.customerId}, 'sms', 'service', false)`),
    )
    await call('POST', '/job-timer/start', w.techToken, { jobCardId: w.jobId })
    expect(sent).toHaveLength(0)
    expect(await moves(w.jobId)).toMatchObject([{ external_channel: 'sms', external_outcome: 'opted_out' }])
    expect(await inbox(w.customerId)).toHaveLength(1)
  })

  it('records an unconfigured provider as unavailable, never as sent', async () => {
    transportMode = 'unconfigured'
    try {
      const w = await newWorld({ prefs: { whatsapp: true } })
      const started = await call('POST', '/job-timer/start', w.techToken, { jobCardId: w.jobId })
      expect(started.statusCode, started.body).toBe(201)
      expect(await moves(w.jobId)).toMatchObject([{ external_outcome: 'unavailable' }])
    } finally {
      transportMode = 'mock'
    }
  })
})

describe('live ETA', () => {
  it('is now + expected - worked while running, and the customer reads it on the job', async () => {
    const w = await newWorld({ expectedMinutes: 120 })
    await call('POST', '/job-timer/start', w.techToken, { jobCardId: w.jobId })
    await backdateAllTimers(w.jobId, 30)
    // Any later mutation recomputes; a pause then resume is the cheapest one.
    await call('POST', '/job-timer/pause', w.techToken, { reasonCode: 'prayer' })
    await call('POST', '/job-timer/resume', w.techToken, {})
    const after = await eta(w.jobId)
    expect(after.eta_paused).toBe(false)
    const remainingMs = (after.eta_ms as number) - after.now_ms
    // 120 expected - ~30 worked = ~90 minutes, to the minute.
    expect(Math.abs(remainingMs - 90 * 60_000)).toBeLessThan(2 * 60_000)

    const read = await call('GET', `/jobs?limit=200`, manager)
    const row = (read.json().rows as Array<{ id: string; etaAt: string | null; etaPaused: boolean; expectedMinutes: number }>).find(
      (r) => r.id === w.jobCode,
    )
    expect(row).toMatchObject({ etaPaused: false, expectedMinutes: 120 })
    expect(row?.etaAt).toBeTruthy()
  })

  it('has no ETA while paused, and a pause shifts it later by the pause length', async () => {
    const w = await newWorld({ expectedMinutes: 120 })
    await call('POST', '/job-timer/start', w.techToken, { jobCardId: w.jobId })
    await backdateAllTimers(w.jobId, 30)
    await call('POST', '/job-timer/pause', w.techToken, { reasonCode: 'prayer' })
    const whilePaused = await eta(w.jobId)
    expect(whilePaused.eta_paused).toBe(true)
    expect(whilePaused.eta_ms).toBeNull()

    // The pause has lasted 20 minutes: its start, and the work's start with it,
    // moved back so that worked time stays at 30 minutes (50 clocked - 20 paused).
    await backdateAllTimers(w.jobId, 20)
    await backdateOpenPause(w.jobId, 20)
    await call('POST', '/job-timer/resume', w.techToken, {})
    const resumed = await eta(w.jobId)
    expect(resumed.eta_paused).toBe(false)
    const remainingMs = (resumed.eta_ms as number) - resumed.now_ms
    // Still ~90 minutes of work owed from now. Before the pause the ETA was
    // start + 120 = 90 minutes after the 30-minute mark; the 20-minute pause
    // pushed the finish 20 minutes later in wall-clock terms.
    expect(Math.abs(remainingMs - 90 * 60_000)).toBeLessThan(2 * 60_000)
    const beforePauseFinishFromNow = 90 * 60_000 - 20 * 60_000
    expect(remainingMs).toBeGreaterThan(beforePauseFinishFromNow + 15 * 60_000)
  })

  it('gives no ETA when the job has no expected duration', async () => {
    const w = await newWorld({ expectedMinutes: null })
    await call('POST', '/job-timer/start', w.techToken, { jobCardId: w.jobId })
    const state = await eta(w.jobId)
    expect(state.eta_ms).toBeNull()
    expect(state.eta_paused).toBe(false)
  })
})
