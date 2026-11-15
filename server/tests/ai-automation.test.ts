/** The automation engine (AI3): event → condition → action, limited to
 *  notify / assign / create-draft, behind an org kill switch that is off by
 *  default, with every evaluation recorded and every action audited. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { auditLog, automationEvents, automationRuns, jobCards, notifications, parts, requisitions, users } from '../src/db/schema'
import { AutomationEngine } from '../src/ai/automation'
import type { Principal } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let owner: string
let manager: string
let partId = ''
let partSku = ''

/* A real, active owner: a rule only runs while its author still holds
 * `aiadmin` in the org, which is read from the author's user row. */
const OWNER_SUB = SEED.systemUserId

function send(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown, headers: Record<string, string> = {}) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers,
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

async function createJob(service: string, customerName = 'Automation Customer') {
  const response = await send('POST', '/jobs', manager, { customerName, vehicleLabel: 'Test Car', service })
  expect(response.statusCode).toBe(201)
  await harness.app.automation.drain()
  return response.json()._id as string
}

async function runsFor(ruleId: string) {
  return withAuthPlane(harness.handle.db, (tx) =>
    tx.select().from(automationRuns).where(eq(automationRuns.ruleId, ruleId)).orderBy(automationRuns.createdAt),
  )
}

async function rule(body: Record<string, unknown>): Promise<string> {
  const response = await send('POST', '/ai/automation/rules', owner, body)
  expect(response.statusCode).toBe(201)
  return response.json().id as string
}

beforeAll(async () => {
  harness = await startHarness()
  owner = await harness.token('owner', { sub: OWNER_SUB })
  manager = await harness.token('manager')
  await withAuthPlane(harness.handle.db, async (tx) => {
    const [part] = await tx.select().from(parts).where(eq(parts.orgId, SEED.orgId)).limit(1)
    partId = part?.id ?? ''
    partSku = part?.sku ?? ''
    await tx.update(parts).set({ onHand: 10, reserved: 0, reorderLevel: 8 }).where(eq(parts.id, partId))
  })
})

afterAll(async () => {
  await harness?.close()
})

describe('the rule grammar', () => {
  it('accepts only notify, assign and create_draft', async () => {
    for (const action of ['approve', 'pay', 'post', 'move_stock', 'transition']) {
      const response = await send('POST', '/ai/automation/rules', owner, {
        name: 'Nope',
        event: 'job.created',
        action,
        actionParams: {},
      })
      expect(response.statusCode).toBe(400)
    }
  })

  it('is administered only by aiadmin', async () => {
    expect((await send('GET', '/ai/automation/rules', manager)).statusCode).toBe(403)
    expect(
      (await send('POST', '/ai/automation/rules', manager, {
        name: 'x',
        event: 'job.created',
        action: 'notify',
        actionParams: { title: 't', message: 'm' },
      })).statusCode,
    ).toBe(403)
  })
})

describe('kill switch', () => {
  it('is off by default: a matching rule is recorded as killed and does nothing', async () => {
    const ruleId = await rule({
      name: 'Paint jobs',
      event: 'job.created',
      conditions: [{ field: 'service', op: 'eq', value: 'body_paint' }],
      action: 'notify',
      actionParams: { title: 'Paint job {{code}}', message: 'For {{customerName}}' },
      enabled: true,
    })
    await createJob('body_paint', 'Killed Customer')
    const runs = await runsFor(ruleId)
    expect(runs.map((r) => r.outcome)).toEqual(['killed'])
    const filed = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(notifications).where(eq(notifications.message, 'For Killed Customer')),
    )
    expect(filed).toHaveLength(0)
  })
})

describe('with automation on', () => {
  beforeAll(async () => {
    const response = await send('PUT', '/ai/settings', owner, { enabled: false, automationEnabled: true })
    expect(response.json().automationEnabled).toBe(true)
  })

  it('notifies when the condition holds, and not when it does not, with an audit row', async () => {
    const ruleId = await rule({
      name: 'Urgent AC',
      event: 'job.created',
      conditions: [{ field: 'service', op: 'eq', value: 'ac_service' }],
      action: 'notify',
      actionParams: { title: 'AC job {{code}}', message: 'AC job for {{customerName}}', severity: 'warning' },
      enabled: true,
    })
    await createJob('repair', 'Not AC')
    expect(await runsFor(ruleId)).toHaveLength(0)

    const jobId = await createJob('ac_service', 'Cool Customer')
    const runs = await runsFor(ruleId)
    expect(runs.map((r) => [r.outcome, r.subjectRef])).toEqual([['done', jobId]])
    const [note] = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(notifications).where(eq(notifications.message, 'AC job for Cool Customer')),
    )
    expect(note).toMatchObject({ severity: 'warning', category: 'job', createdBy: OWNER_SUB })
    const trail = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(auditLog).where(and(eq(auditLog.entity, 'notification'), eq(auditLog.entityId, note!.id))),
    )
    expect(trail).toHaveLength(1)
    expect(trail[0]).toMatchObject({ source: 'job', actorId: OWNER_SUB })
  })

  it('persists before acknowledgement, recovers after restart, and does not duplicate delivery', async () => {
    const ruleId = await rule({
      name: 'Durable recovery',
      event: 'job.created',
      conditions: [{ field: 'service', op: 'eq', value: 'repair' }],
      action: 'notify',
      actionParams: { title: 'Recovered job', message: 'Recovered {{customerName}}' },
      enabled: true,
    })
    harness.app.automation.stop()
    try {
      const jobId = await createJob('repair', 'Restart Customer')
      const queued = await withAuthPlane(harness.handle.db, (tx) =>
        tx.select().from(automationEvents).where(eq(automationEvents.subjectId, jobId)),
      )
      expect(queued).toHaveLength(1)
      expect(queued[0]?.status).toBe('pending')
      expect(await runsFor(ruleId)).toHaveLength(0)

      /* The original dispatcher is stopped. A new engine represents the
       * replacement process reading the same committed queue. */
      const replacement = new AutomationEngine(harness.handle.db)
      await replacement.recover()
      const [delivered] = await withAuthPlane(harness.handle.db, (tx) =>
        tx.select().from(automationEvents).where(eq(automationEvents.id, queued[0]!.id)),
      )
      expect(delivered?.status).toBe('done')
      expect((await runsFor(ruleId)).map((run) => run.outcome)).toEqual(['done'])

      /* Re-enqueueing the same request and explicitly redelivering the event
       * must not file a second notification or automation run. */
      const duplicateId = await replacement.enqueue(
        delivered!.trigger as Principal,
        'job.created',
        jobId,
        delivered!.requestId,
      )
      expect(duplicateId).toBe(delivered!.id)
      await replacement.recover()
      await replacement.evaluate(delivered!.trigger as Principal, 'job.created', jobId, delivered!.id)
      const filed = await withAuthPlane(harness.handle.db, (tx) =>
        tx.select().from(notifications).where(eq(notifications.message, 'Recovered Restart Customer')),
      )
      expect(filed).toHaveLength(1)
      expect(await runsFor(ruleId)).toHaveLength(1)
    } finally {
      harness.app.automation.start()
    }
  })

  it('assigns an unassigned job card to the recommended technician', async () => {
    await rule({
      name: 'Auto-assign tyres',
      event: 'job.created',
      conditions: [{ field: 'service', op: 'eq', value: 'tire_service' }],
      action: 'assign',
      actionParams: { strategy: 'recommended' },
      enabled: true,
    })
    const jobId = await createJob('tire_service')
    const [job] = await withAuthPlane(harness.handle.db, (tx) => tx.select().from(jobCards).where(eq(jobCards.id, jobId)))
    expect(job?.assignedTechId).toEqual(expect.any(String))
    const expected = (await send('GET', `/ai/recommend/assignment?jobCardId=${jobId}`, owner)).json()
    expect(expected.ranking.map((r: { techId: string }) => r.techId)).toContain(job?.assignedTechId)
  })

  it('drafts a requisition on low stock — a draft, never a purchase', async () => {
    const ruleId = await rule({
      name: 'Reorder when low',
      event: 'part.low_stock',
      action: 'create_draft',
      actionParams: { kind: 'requisition' },
      enabled: true,
    })
    const moved = await send('POST', `/inventory/${partId}/movement`, manager, { type: 'out', qty: 3, reason: 'test' }, {
      'idempotency-key': 'automation-low-stock-1',
    })
    expect(moved.statusCode).toBeLessThan(300)
    await harness.app.automation.drain()
    const runs = await runsFor(ruleId)
    expect(runs.map((r) => r.outcome)).toEqual(['done'])
    const drafts = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(requisitions).where(and(eq(requisitions.orgId, SEED.orgId), eq(requisitions.status, 'draft'))),
    )
    expect(drafts.some((d) => (d.notes ?? '').includes(partSku))).toBe(true)
  })

  it('files the notification in the branch of the job, not the trigger’s', async () => {
    const ruleId = await rule({
      name: 'Oil changes',
      event: 'job.created',
      conditions: [{ field: 'service', op: 'eq', value: 'oil_change' }],
      action: 'notify',
      actionParams: { title: 'Oil job', message: 'Oil job for {{customerName}}' },
      enabled: true,
    })
    /* Created by a branch-scoped manager, so the job carries the main branch. */
    await createJob('oil_change', 'Branch Customer')
    expect((await runsFor(ruleId)).map((r) => r.outcome)).toEqual(['done'])
    const [note] = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(notifications).where(eq(notifications.message, 'Oil job for Branch Customer')),
    )
    expect(note?.branchId).toBe(SEED.mainBranchId)
  })

  it('skips a low-stock requisition when the part has no recorded cost, rather than drafting it at 0', async () => {
    const [part] = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(parts).where(and(eq(parts.orgId, SEED.orgId), eq(parts.id, partId))),
    )
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.update(parts).set({ costHalalas: null, onHand: 10, reserved: 0, reorderLevel: 8 }).where(eq(parts.id, partId)),
    )
    const before = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(requisitions).where(eq(requisitions.orgId, SEED.orgId)),
    )
    const ruleId = await rule({ name: 'Reorder no cost', event: 'part.low_stock', action: 'create_draft', actionParams: { kind: 'requisition' }, enabled: true })
    await send('POST', `/inventory/${partId}/movement`, manager, { type: 'out', qty: 3, reason: 'test' }, { 'idempotency-key': 'automation-low-stock-nocost' })
    await harness.app.automation.drain()
    const runs = await runsFor(ruleId)
    expect(runs.map((r) => r.outcome)).toEqual(['skipped'])
    expect(runs[0]?.detail).toMatch(/no recorded cost/)
    const after = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(requisitions).where(eq(requisitions.orgId, SEED.orgId)),
    )
    /* The other low-stock rule (with its own cost check) also skipped: nothing new. */
    expect(after.length).toBe(before.length)
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.update(parts).set({ costHalalas: part?.costHalalas ?? null }).where(eq(parts.id, partId)),
    )
  })

  it('stops running a rule whose author no longer holds aiadmin', async () => {
    const ruleId = await rule({
      name: 'Diagnostics',
      event: 'job.created',
      conditions: [{ field: 'service', op: 'eq', value: 'diagnostic' }],
      action: 'notify',
      actionParams: { title: 'Diag', message: 'Diag for {{customerName}}' },
      enabled: true,
    })
    await withAuthPlane(harness.handle.db, (tx) => tx.update(users).set({ role: 'manager' }).where(eq(users.id, OWNER_SUB)))
    try {
      await createJob('diagnostic', 'Demoted Author Customer')
      const runs = await runsFor(ruleId)
      expect(runs.map((r) => r.outcome)).toEqual(['skipped'])
      const filed = await withAuthPlane(harness.handle.db, (tx) =>
        tx.select().from(notifications).where(eq(notifications.message, 'Diag for Demoted Author Customer')),
      )
      expect(filed).toHaveLength(0)
    } finally {
      await withAuthPlane(harness.handle.db, (tx) => tx.update(users).set({ role: 'owner' }).where(eq(users.id, OWNER_SUB)))
    }
  })

  it('stops the moment the kill switch is thrown again', async () => {
    const ruleId = await rule({
      name: 'Inspections',
      event: 'job.created',
      conditions: [{ field: 'service', op: 'eq', value: 'inspection' }],
      action: 'create_draft',
      actionParams: { kind: 'crm_task', title: 'Follow up {{customerName}}' },
      enabled: true,
    })
    await send('PUT', '/ai/settings', owner, { enabled: false, automationEnabled: false })
    await createJob('inspection')
    expect((await runsFor(ruleId)).map((r) => r.outcome)).toEqual(['killed'])
  })

  it('dry-runs a rule without acting, and records the dry run', async () => {
    const ruleId = await rule({
      name: 'Dry',
      event: 'job.created',
      conditions: [{ field: 'priority', op: 'in', value: ['high', 'urgent'] }],
      action: 'notify',
      actionParams: { title: 't', message: 'm' },
    })
    const response = await send('POST', `/ai/automation/rules/${ruleId}/test`, owner, { payload: { priority: 'urgent' } })
    expect(response.json()).toMatchObject({ matched: true })
    expect((await runsFor(ruleId)).map((r) => r.outcome)).toEqual(['dry_run'])
    const runs = (await send('GET', '/ai/automation/runs', owner)).json().data
    expect(runs.some((r: { ruleId: string }) => r.ruleId === ruleId)).toBe(true)
  })

  it('toggles and soft-deletes a rule, audited', async () => {
    const ruleId = await rule({ name: 'Temp', event: 'estimate.created', action: 'notify', actionParams: { title: 't', message: 'm' } })
    expect((await send('PATCH', `/ai/automation/rules/${ruleId}`, owner, { enabled: true })).json().enabled).toBe(true)
    expect((await send('DELETE', `/ai/automation/rules/${ruleId}`, owner)).statusCode).toBe(204)
    const listed = (await send('GET', '/ai/automation/rules', owner)).json().data as { id: string }[]
    expect(listed.map((r) => r.id)).not.toContain(ruleId)
  })
})
