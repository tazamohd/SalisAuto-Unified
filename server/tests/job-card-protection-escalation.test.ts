/** MVP fix list item 8 — a job card past QC cannot be deleted, and a job card
 *  that stays at one stage too long is escalated, on the real database.
 *
 *  - **Delete.** DELETE and bulk-delete refuse a card at `delivery`,
 *    `invoiced` or `closed` with 409 in both languages, and the card is still
 *    there afterwards. A card still in the workshop deletes as before.
 *  - **The stage clock.** Every stage move restarts `stage_entered_at` and
 *    clears `stage_escalated_at`.
 *  - **The list.** `GET /workshop/stuck-jobs` returns the cards past their
 *    stage's threshold (the default, or the garage's own; 0 switches a stage
 *    off), and nothing from another organization.
 *  - **The escalation.** One notification and one audit row per stay, however
 *    many ticks run; a new stay is escalated again.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { STUCK_JOB_DEFAULT_MINUTES } from '@salis/contract'
import { createDb, type DbHandle } from '../src/db/client'
import { jobCards } from '../src/db/schema'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import { escalateStuckJobsForOrg, markEscalated, readStuckJobs, runStuckJobTick } from '../src/jobs/stuck-jobs'
import { createNotifier, type EventTarget, type Notifier } from '../src/notifications/events'
import type { NotificationEvent } from '../src/notifications/notify'
import { createMockPushTransport } from '../src/notifications/push'
import { moveJobStage } from '../src/modules/stage-gates/stage-gates.service'
import { SEED, startHarness, type Harness } from './harness'
import { testPlate } from './plates'

let harness: Harness

type Tx = Parameters<Parameters<DbHandle['db']['transaction']>[0]>[0]

async function asOrg<T>(orgId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return fn(tx)
  })
}

async function rows<T>(tx: Tx, query: ReturnType<typeof sql>): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

const tokens: Record<string, string> = {}

function call(method: 'GET' | 'POST' | 'DELETE' | 'PUT', url: string, bearer: string, payload?: object) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(payload ? { 'content-type': 'application/json' } : {}) },
    ...(payload ? { payload } : {}),
  })
}

const STATUS_FOR: Record<string, string> = {
  checkin: 'pending',
  inspection: 'in_progress',
  estimate: 'in_progress',
  repair: 'in_progress',
  qc: 'in_progress',
  delivery: 'completed',
  invoiced: 'completed',
  closed: 'delivered',
}

/** A card at `stage`, which entered that stage `minutesAgo` minutes ago. */
async function insertJob(input: { stage: string; minutesAgo?: number; orgId?: string; branchId?: string }) {
  const id = ulid()
  const code = `ESC${id.slice(-7)}`
  const orgId = input.orgId ?? SEED.orgId
  await asOrg(orgId, (tx) =>
    tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage, stage_entered_at)
      values (${id}, ${orgId}, ${input.branchId ?? SEED.mainBranchId}, ${code}, 'Escalation Fixture', 'Toyota Hilux 2020',
              'repair', ${STATUS_FOR[input.stage]}, ${input.stage},
              now() - make_interval(mins => ${input.minutesAgo ?? 0}))
    `),
  )
  return { id, code }
}

async function readJob(id: string) {
  const [row] = await asOrg(SEED.orgId, (tx) =>
    rows<{ deleted_at: string | null; stage_entered_at: string; stage_escalated_at: string | null; stage: string }>(
      tx,
      sql`select deleted_at, stage_entered_at, stage_escalated_at, stage from job_cards where id = ${id}`,
    ),
  )
  return row
}

/** Rows the notifier filed in the inbox, read past RLS so the test sees what
 *  really committed. */
async function filedStuck(jobCode: string): Promise<number> {
  const admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 1)
  try {
    return await admin.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
      const result = await tx.execute(
        sql`select count(*)::int as n from notifications where org_id = ${SEED.orgId} and title = 'A job is stuck at its stage' and message = ${jobCode}`,
      )
      const rows = result as unknown as Array<{ n: number }>
      return rows[0]?.n ?? 0
    })
  } finally {
    await admin.close()
  }
}

function recordingNotifier(): Notifier & { sent: Array<{ target: EventTarget; event: NotificationEvent }> } {
  const sent: Array<{ target: EventTarget; event: NotificationEvent }> = []
  const real = createNotifier({ db: harness.handle.db, push: createMockPushTransport() })
  return {
    sent,
    emit: real.emit,
    fileInTx: real.fileInTx,
    async deliver(entry) {
      sent.push({ target: entry.target, event: entry.event })
      await real.deliver(entry)
    },
  }
}

beforeAll(async () => {
  harness = await startHarness()
  tokens.owner = await harness.token('owner')
  tokens.manager = await harness.token('manager')
  tokens.customer = await harness.token('customer')
  tokens.foreignOwner = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
}, 180_000)

afterAll(async () => {
  await harness?.close()
})

/* ─────────────────────────────────────────────────────────────── delete */

describe('deleting a job card past QC', () => {
  for (const stage of ['delivery', 'invoiced', 'closed']) {
    it(`refuses DELETE on a card at ${stage}, in both languages, and leaves it in place`, async () => {
      const job = await insertJob({ stage })
      const res = await call('DELETE', `/jobs/${job.id}`, tokens.owner!)
      expect(res.statusCode).toBe(409)
      const body = res.json()
      expect(JSON.stringify(body)).toContain('A job card that has passed quality check cannot be deleted.')
      expect(JSON.stringify(body)).toContain('لا يمكن حذف أمر عمل اجتاز فحص الجودة.')
      expect((await readJob(job.id))?.deleted_at).toBeNull()
    })
  }

  it('refuses bulk-delete when any card in the set is past QC, and deletes none of them', async () => {
    const open = await insertJob({ stage: 'repair' })
    const done = await insertJob({ stage: 'delivery' })
    const res = await call('POST', '/jobs/bulk-delete', tokens.owner!, { ids: [open.id, done.id] })
    expect(res.statusCode).toBe(409)
    expect((await readJob(open.id))?.deleted_at).toBeNull()
    expect((await readJob(done.id))?.deleted_at).toBeNull()
  })

  it('still deletes a card that is in the workshop', async () => {
    const job = await insertJob({ stage: 'repair' })
    const res = await call('DELETE', `/jobs/${job.id}`, tokens.owner!)
    expect(res.statusCode).toBe(204)
    expect((await readJob(job.id))?.deleted_at).not.toBeNull()
  })
})

/* ────────────────────────────────────────────────────────── stage clock */

describe('the stage clock', () => {
  it('restarts when the stage moves and clears the escalation', async () => {
    const job = await insertJob({ stage: 'estimate', minutesAgo: 600 })
    await asOrg(SEED.orgId, (tx) => tx.execute(sql`update job_cards set stage_escalated_at = now() where id = ${job.id}`))
    const before = await readJob(job.id)
    expect(before?.stage_escalated_at).not.toBeNull()

    const principal = systemPrincipal(SEED.orgId, SEED.systemUserId)
    await withTenant(harness.handle.db, principal, async (tx) => {
      const [row] = await tx.select().from(jobCards).where(eq(jobCards.id, job.id))
      await moveJobStage(tx, principal, row!, 'inspection', { meta: {} })
    })

    const after = await readJob(job.id)
    expect(after?.stage).toBe('inspection')
    expect(after?.stage_escalated_at).toBeNull()
    expect(new Date(after!.stage_entered_at).getTime()).toBeGreaterThan(new Date(before!.stage_entered_at).getTime())
    expect(Date.now() - new Date(after!.stage_entered_at).getTime()).toBeLessThan(60_000)
  })

  it('starts when a card opens', async () => {
    const res = await call('POST', '/jobs', tokens.owner!, {
      customerName: 'Clock Fixture',
      vehiclePlate: testPlate(), vehicleLabel: 'Kia Sportage 2022',
      service: 'repair',
      stage: 'checkin',
      status: 'pending',
      priority: 'medium',
    })
    expect(res.statusCode).toBe(201)
    const id = res.json()._id as string
    const row = await readJob(id)
    expect(Date.now() - new Date(row!.stage_entered_at).getTime()).toBeLessThan(60_000)
  })
})

/* ─────────────────────────────────────────────────────────── stuck list */

describe('GET /workshop/stuck-jobs', () => {
  it('lists a card past its stage default and not one within it', async () => {
    const qcDefault = STUCK_JOB_DEFAULT_MINUTES.qc
    const stuck = await insertJob({ stage: 'qc', minutesAgo: qcDefault + 30 })
    const fresh = await insertJob({ stage: 'qc', minutesAgo: 10 })
    const closed = await insertJob({ stage: 'closed', minutesAgo: 100_000 })

    const res = await call('GET', '/workshop/stuck-jobs', tokens.manager!)
    expect(res.statusCode).toBe(200)
    const list = res.json().rows as Array<{ jobCardId: string; thresholdMinutes: number; overdueMinutes: number; stage: string }>
    const hit = list.find((row) => row.jobCardId === stuck.id)
    expect(hit).toBeTruthy()
    expect(hit!.stage).toBe('qc')
    expect(hit!.thresholdMinutes).toBe(qcDefault)
    expect(hit!.overdueMinutes).toBeGreaterThanOrEqual(29)
    expect(list.some((row) => row.jobCardId === fresh.id)).toBe(false)
    expect(list.some((row) => row.jobCardId === closed.id)).toBe(false)
  })

  it("follows the garage's own threshold, and 0 switches a stage off", async () => {
    const job = await insertJob({ stage: 'delivery', minutesAgo: 120 })
    const listed = async () =>
      ((await call('GET', '/workshop/stuck-jobs', tokens.manager!)).json().rows as Array<{ jobCardId: string; thresholdMinutes: number }>).find(
        (row) => row.jobCardId === job.id,
      )

    expect(await listed()).toBeUndefined()

    const set = await call('PUT', '/org-decisions/workshop.stuckDeliveryMinutes', tokens.owner!, { value: 60 })
    expect(set.statusCode).toBe(200)
    expect((await listed())?.thresholdMinutes).toBe(60)

    const off = await call('PUT', '/org-decisions/workshop.stuckDeliveryMinutes', tokens.owner!, { value: 0 })
    expect(off.statusCode).toBe(200)
    expect(await listed()).toBeUndefined()
  })

  it("does not show another organization's cards", async () => {
    const job = await insertJob({ stage: 'qc', minutesAgo: 10_000 })
    const res = await call('GET', '/workshop/stuck-jobs', tokens.foreignOwner!)
    expect(res.statusCode).toBe(200)
    expect((res.json().rows as Array<{ jobCardId: string }>).some((row) => row.jobCardId === job.id)).toBe(false)
  })

  it('is a staff surface: a customer is refused', async () => {
    const res = await call('GET', '/workshop/stuck-jobs', tokens.customer!)
    expect(res.statusCode).toBe(403)
  })
})

/* ─────────────────────────────────────────────────────────── escalation */

describe('escalating a stuck card', () => {
  it('tells managers once per stay, audits it, and does it again after the next move', async () => {
    const job = await insertJob({ stage: 'inspection', minutesAgo: STUCK_JOB_DEFAULT_MINUTES.inspection + 5 })
    const notifier = recordingNotifier()

    const first = await escalateStuckJobsForOrg({ db: harness.handle.db, notifier }, SEED.orgId)
    expect(first.some((row) => row.jobCardId === job.id)).toBe(true)
    const mine = notifier.sent.filter((entry) => entry.event.message.startsWith(job.code))
    expect(mine).toHaveLength(1)
    expect(mine[0]!.event.title).toBe('A job is stuck at its stage')
    expect(mine[0]!.event.recipientRoles).toEqual(['owner', 'manager', 'advisor'])
    expect(mine[0]!.target.branchId).toBe(SEED.mainBranchId)
    expect((await readJob(job.id))?.stage_escalated_at).not.toBeNull()

    const [audit] = await asOrg(SEED.orgId, (tx) =>
      rows<{ n: number }>(
        tx,
        sql`select count(*)::int as n from audit_log where entity = 'job_card' and entity_id = ${job.id} and action = 'escalate'`,
      ),
    )
    expect(audit?.n).toBe(1)

    /* A second pass, and a full tick, raise nothing more for this stay. */
    await escalateStuckJobsForOrg({ db: harness.handle.db, notifier }, SEED.orgId)
    await runStuckJobTick({ db: harness.handle.db, notifier })
    expect(notifier.sent.filter((entry) => entry.event.message.startsWith(job.code))).toHaveLength(1)

    /* The list still shows it, now with the time managers were told. */
    const listed = (await call('GET', '/workshop/stuck-jobs', tokens.manager!)).json().rows as Array<{
      jobCardId: string
      escalatedAt: string | null
    }>
    expect(listed.find((row) => row.jobCardId === job.id)?.escalatedAt).toBeTruthy()

    /* A new stay that sticks is escalated again. */
    await asOrg(SEED.orgId, (tx) =>
      tx.execute(
        sql`update job_cards set stage = 'estimate', stage_escalated_at = null,
                   stage_entered_at = now() - make_interval(mins => ${STUCK_JOB_DEFAULT_MINUTES.estimate + 5})
             where id = ${job.id}`,
      ),
    )
    await escalateStuckJobsForOrg({ db: harness.handle.db, notifier }, SEED.orgId)
    expect(notifier.sent.filter((entry) => entry.event.message.startsWith(job.code))).toHaveLength(2)
  })

  it('rolls the mark back when the inbox row cannot be filed, and retries on the next pass', async () => {
    const job = await insertJob({ stage: 'qc', minutesAgo: STUCK_JOB_DEFAULT_MINUTES.qc + 5 })
    const failing: Notifier = {
      emit: async () => undefined,
      fileInTx: async () => {
        throw new Error('inbox unavailable')
      },
      deliver: async () => undefined,
    }
    await expect(escalateStuckJobsForOrg({ db: harness.handle.db, notifier: failing }, SEED.orgId)).rejects.toThrow(
      'inbox unavailable',
    )
    expect((await readJob(job.id))?.stage_escalated_at).toBeNull()
    expect(await filedStuck(job.code)).toBe(0)

    const notifier = recordingNotifier()
    const second = await escalateStuckJobsForOrg({ db: harness.handle.db, notifier }, SEED.orgId)
    expect(second.some((row) => row.jobCardId === job.id)).toBe(true)
    expect(notifier.sent.filter((entry) => entry.event.message.startsWith(job.code))).toHaveLength(1)
    expect((await readJob(job.id))?.stage_escalated_at).not.toBeNull()
    expect(await filedStuck(job.code)).toBe(1)
  })

  it('keeps the mark and its inbox row when the process stops before the push is delivered', async () => {
    const job = await insertJob({ stage: 'qc', minutesAgo: STUCK_JOB_DEFAULT_MINUTES.qc + 5 })
    const real = createNotifier({ db: harness.handle.db, push: createMockPushTransport() })
    /* The mark and the inbox row commit together; the process dies before the
     * push goes out. The alert must still be on file, and the next tick must
     * neither mark the card again nor file a second row. */
    const crashing: Notifier = {
      emit: real.emit,
      fileInTx: real.fileInTx,
      deliver: async () => {
        throw new Error('process stopped before pushing')
      },
    }
    await expect(escalateStuckJobsForOrg({ db: harness.handle.db, notifier: crashing }, SEED.orgId)).rejects.toThrow(
      'process stopped before pushing',
    )
    expect((await readJob(job.id))?.stage_escalated_at).not.toBeNull()
    expect(await filedStuck(job.code)).toBe(1)

    const notifier = recordingNotifier()
    const next = await escalateStuckJobsForOrg({ db: harness.handle.db, notifier }, SEED.orgId)
    expect(next.some((row) => row.jobCardId === job.id)).toBe(false)
    expect(notifier.sent.filter((entry) => entry.event.message.startsWith(job.code))).toHaveLength(0)
    expect(await filedStuck(job.code)).toBe(1)
  })

  it("does not mark a fresh stay at the same stage on the old stay's age", async () => {
    const job = await insertJob({ stage: 'qc', minutesAgo: STUCK_JOB_DEFAULT_MINUTES.qc + 5 })
    const now = new Date()
    const [judged] = (
      await withTenant(harness.handle.db, systemPrincipal(SEED.orgId, 'test'), (tx) =>
        readStuckJobs(tx, SEED.orgId, now, { onlyUnescalated: true }),
      )
    ).filter((row) => row.jobCardId === job.id)
    expect(judged).toBeDefined()
    /* Between the read and the mark the card goes QC → repair → QC. */
    await asOrg(SEED.orgId, (tx) =>
      tx.execute(sql`update job_cards set stage_entered_at = now(), stage_escalated_at = null where id = ${job.id}`),
    )
    const marked = await withTenant(harness.handle.db, systemPrincipal(SEED.orgId, 'test'), (tx) =>
      markEscalated(tx, judged!, now),
    )
    expect(marked).toBeUndefined()
    expect((await readJob(job.id))?.stage_escalated_at).toBeNull()
  })

  it("lists a superadmin's own organization only, under its own thresholds", async () => {
    const foreign = await insertJob({
      stage: 'qc',
      minutesAgo: STUCK_JOB_DEFAULT_MINUTES.qc + 5,
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
    })
    const res = await call('GET', '/workshop/stuck-jobs', await harness.token('superadmin'))
    expect(res.statusCode).toBe(200)
    const listed = res.json().rows as Array<{ jobCardId: string }>
    expect(listed.some((row) => row.jobCardId === foreign.id)).toBe(false)
  })

  it('reaches every organization from the tick, each under its own context', async () => {
    const foreign = await insertJob({
      stage: 'qc',
      minutesAgo: STUCK_JOB_DEFAULT_MINUTES.qc + 5,
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
    })
    const notifier = recordingNotifier()
    const result = await runStuckJobTick({ db: harness.handle.db, notifier })
    expect(result.leaseDenied).toBeUndefined()
    expect(result.failures).toBe(0)
    const sent = notifier.sent.find((entry) => entry.event.message.startsWith(foreign.code))
    expect(sent?.target.orgId).toBe(SEED.otherOrgId)
  })
})
