/** The automation outbox (AI3 durability, 0178).
 *
 *  Six promises this file pins:
 *
 *  1. **Persisted before acknowledged.** A triggering write's 2xx implies a
 *     durable `automation_events` row — checked before any drain, so the row
 *     is proven committed with the response, not after the evaluation. (That
 *     the response *waits* for that commit is promise 6's to pin: this one
 *     alone would also hold if the insert merely raced the test's own read.)
 *  2. **Recovered after a crash.** A row left `pending` — the process died
 *     between the insert and the evaluation — is picked up by
 *     `recoverPending`, dispositioned once, and closed.
 *  3. **Duplicate delivery does not act twice.** Redelivering the same event
 *     (a lease that expired mid-evaluation, a second recovery pass) leaves
 *     one run row: the unique `(event_id, rule_id)` index on
 *     `automation_runs` is the refusal.
 *  4. **An expired lease is taken over**, so a crashed holder cannot keep a
 *     row.
 *  5. **A poison event is given up on, visibly.** An evaluation that keeps
 *     throwing ends `failed` with the reason, after a bounded number of
 *     attempts, instead of being re-claimed on every tick forever.
 *  6. **No record, no write.** The row joins the triggering handler's own
 *     transaction, so a write whose outbox row cannot be written is both
 *     answered with an error and rolled back — the other half of promise 1.
 *     A 500 never leaves a committed write with no event behind it.
 *
 *  Plus the one scoping rule the outbox depends on. A staff write records on
 *  its own transaction under its own context, which the table's policies admit
 *  because the row takes its branch from the principal. A portal requester's
 *  context (`self`, `external`) they refuse outright, so such a write keeps
 *  the older path: the row is written under a widened, organization-scoped
 *  context in a transaction of its own — durable, not atomic — and must not
 *  take the write down with it.
 *
 *  Assertions are on outcomes — the row's state, the run rows — rather than
 *  on what one call returned, because the recovery worker also ticks in the
 *  background inside the harness: whichever pass did the work, the state
 *  must be the same. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth/context'
import { MAX_RECOVERY_ATTEMPTS } from '../src/ai/automation'
import { aiOrgSettings, automationEvents, automationRules, automationRuns, jobCards } from '../src/db/schema'
import type { Principal } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'
import { testPlate } from './plates'

let harness: Harness
let manager: string

const OWNER_SUB = SEED.systemUserId

function send(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

type OutboxRow = typeof automationEvents.$inferSelect

/* Rules and the kill switch are seeded straight into the database rather
 * than through `/ai/automation/rules`: this file pins the outbox and the
 * engine, not the admin route's permission gate, and seeding directly keeps
 * it independent of the in-flight `aiadmin` module consolidation (the
 * contract's module list and the route's literals are mid-rename on this
 * tree). The engine reads exactly these rows either way. */
async function enableAutomation(): Promise<void> {
  await withAuthPlane(harness.handle.db, async (tx) => {
    const [row] = await tx
      .select({ id: aiOrgSettings.id })
      .from(aiOrgSettings)
      .where(eq(aiOrgSettings.orgId, SEED.orgId))
      .limit(1)
    if (row) {
      await tx.update(aiOrgSettings).set({ automationEnabled: true }).where(eq(aiOrgSettings.id, row.id))
    } else {
      await tx.insert(aiOrgSettings).values({
        id: ulid(),
        orgId: SEED.orgId,
        model: 'none',
        automationEnabled: true,
        createdBy: OWNER_SUB,
        updatedBy: OWNER_SUB,
      } as never)
    }
  })
}

/** A `job.created` notify rule with no conditions, so it matches every job. */
async function notifyRule(name: string): Promise<string> {
  const id = ulid()
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.insert(automationRules).values({
      id,
      orgId: SEED.orgId,
      name: `durability-${name}`,
      event: 'job.created',
      conditions: [],
      action: 'notify',
      actionParams: { title: `Durability ${name} {{code}}`, message: 'outbox test' },
      enabled: true,
      createdBy: OWNER_SUB,
      updatedBy: OWNER_SUB,
    } as never),
  )
  return id
}

async function createJob(customerName: string, vehicleLabel: string): Promise<string> {
  const response = await send('POST', '/jobs', manager, { customerName, vehiclePlate: testPlate(), vehicleLabel, service: 'ac_service' })
  expect(response.statusCode, response.body).toBe(201)
  return response.json()._id as string
}

async function outboxRows(subjectId: string): Promise<OutboxRow[]> {
  return withAuthPlane(harness.handle.db, (tx) =>
    tx
      .select()
      .from(automationEvents)
      .where(eq(automationEvents.subjectId, subjectId))
      .orderBy(automationEvents.createdAt, automationEvents.id),
  )
}

async function outboxRow(id: string): Promise<OutboxRow> {
  const [row] = await withAuthPlane(harness.handle.db, (tx) =>
    tx.select().from(automationEvents).where(eq(automationEvents.id, id)),
  )
  if (!row) throw new Error(`No outbox row ${id}.`)
  return row
}

/** How many job cards carry this vehicle label — the write half of the
 *  atomicity promise, read straight from the table so a rolled-back create
 *  cannot hide behind a presented response. */
async function jobCardCount(vehicleLabel: string): Promise<number> {
  const [row] = await withAuthPlane(harness.handle.db, (tx) =>
    tx
      .select({ count: sql<number>`count(*)::int` })
      .from(jobCards)
      .where(eq(jobCards.vehicleLabel, vehicleLabel)),
  )
  return row!.count
}

/** How many events the outbox holds at all. */
async function outboxCount(): Promise<number> {
  const [row] = await withAuthPlane(harness.handle.db, (tx) =>
    tx.select({ count: sql<number>`count(*)::int` }).from(automationEvents),
  )
  return row!.count
}

/** A `pending` row for `subjectId`, as a crash between the write's commit and
 *  the evaluation would have left it. Seeded directly because the API path
 *  would have evaluated it. */
async function seedPendingEvent(subjectId: string, claimedUntil: Date | null = null): Promise<string> {
  const id = ulid()
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.insert(automationEvents).values({
      id,
      orgId: SEED.orgId,
      event: 'job.created',
      subjectId,
      status: 'pending',
      attempts: 0,
      claimedUntil,
    } as never),
  )
  return id
}

/** How many run rows one rule has for one event — the at-most-once figure. */
async function runRowsFor(eventId: string, ruleId?: string): Promise<number> {
  const rows = await withAuthPlane(harness.handle.db, (tx) =>
    tx
      .select({ id: automationRuns.id })
      .from(automationRuns)
      .where(ruleId === undefined ? eq(automationRuns.eventId, eventId) : and(eq(automationRuns.eventId, eventId), eq(automationRuns.ruleId, ruleId))),
  )
  return rows.length
}

/** Lets a claim's lease run out, as a minute of clock would. A recovery
 *  claim holds its row for the lease (`CLAIM_SECONDS`), so a retry is only
 *  claimable once that has passed. */
async function expireLease(eventId: string): Promise<void> {
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.update(automationEvents).set({ claimedUntil: new Date(Date.now() - 1_000) }).where(eq(automationEvents.id, eventId)),
  )
}

beforeAll(async () => {
  harness = await startHarness()
  manager = await harness.token('manager')
  await enableAutomation()
}, 180_000)

afterAll(async () => {
  await harness?.close()
})

describe('the automation outbox', () => {
  it('commits the event before the response that acknowledges the write', async () => {
    await notifyRule('persist-before-ack')
    const jobId = await createJob('Durability Customer', 'Outbox Car')

    /* No drain. If the row only appeared after the evaluation, this would find
     * nothing and the promise would be false. */
    const [row, ...extra] = await outboxRows(jobId)
    expect(extra).toHaveLength(0)
    expect(row!.event).toBe('job.created')
    expect(row!.orgId).toBe(SEED.orgId)
    /* The triggering principal's branch, for the record. */
    expect(row!.branchId).toBe(SEED.mainBranchId)

    /* Born leased, so a recovery tick that fires while this process is still
     * evaluating leaves it alone — or already finished, which can be faster
     * than the test. Either way it is never an unleased `pending` row. */
    const finished = row!.status === 'done'
    expect(finished || (row!.status === 'pending' && row!.claimedUntil!.getTime() > Date.now())).toBe(true)

    await harness.app.automation.drain()
    expect((await outboxRows(jobId))[0]!.status).toBe('done')
  })

  it('rolls the write back when its outbox row cannot be written — no write, no event', async () => {
    const before = await outboxCount()

    /* The durable half fails, as it would against a database that refuses
     * the insert. Injected at the engine's own boundary so the case holds
     * whatever privileges the suite's database grants the application role —
     * a superuser there would shrug a REVOKE off. `recordIn` is the in-handler
     * insert: it runs on the handler's own transaction, so its failure takes
     * that transaction down with it. */
    const engine = harness.app.automation as unknown as { recordIn: () => Promise<string> }
    const recordIn = vi.spyOn(engine, 'recordIn').mockRejectedValue(new Error('outbox unavailable'))
    try {
      const response = await send('POST', '/jobs', manager, {
        customerName: 'Refused Customer',
        vehiclePlate: testPlate(), vehicleLabel: 'Refused Car',
        service: 'ac_service',
      })
      /* Not "created": a 2xx promises a durable outbox row, and there is none. */
      expect(response.statusCode).toBe(500)
    } finally {
      recordIn.mockRestore()
    }

    /* The atomicity promise, both halves. Nothing was recorded, so there is
     * nothing for recovery to pick up — and, unlike the separate-transaction
     * outbox this replaced, the write the 500 refused to acknowledge is gone
     * too. There is no state in which the job card exists and the event that
     * should have followed it does not. */
    expect(await outboxCount()).toBe(before)
    await harness.app.automation.recoverPending()
    expect(await outboxCount()).toBe(before)
    expect(await jobCardCount('Refused Car')).toBe(0)
  })

  it('records an event for a requester whose own scope the table refuses', async () => {
    /* A portal customer: scope `self`. The outbox row is the organization's
     * record that an event was due, not the customer's own data, and the
     * table's `r_self` policy refuses a `self`-scoped write. Recording under
     * the requester's scope used to throw here — and a throw from the
     * request's `onSend` is a 500 for a write that committed. */
    const jobId = await createJob('Scoped Customer', 'Customer Car')
    await harness.app.automation.drain()

    const customer: Principal = {
      userId: SEED.techUserId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      role: 'customer',
      scope: 'self',
      name: 'self-scoped requester',
    }
    await expect(harness.app.automation.emit(customer, 'job.created', jobId)).resolves.toBeUndefined()
    await harness.app.automation.drain()

    const rows = await outboxRows(jobId)
    expect(rows).toHaveLength(2)
    expect(rows.every((row) => row.status === 'done')).toBe(true)
  })

  it('recovers a pending event a crash left behind, and the rule is dispositioned once', async () => {
    const ruleId = await notifyRule('crash-recovery')
    const jobId = await createJob('Crash Customer', 'Crashed Car')
    await harness.app.automation.drain()

    const eventId = await seedPendingEvent(jobId)
    await harness.app.automation.recoverPending()

    expect((await outboxRow(eventId)).status).toBe('done')

    /* Exactly one run row for the rule on this event — whatever the
     * disposition was. On this tree it is `skipped`: the author gate reads the
     * `aiadmin` module, which the in-flight contract consolidation removed, so
     * no author passes it until that lane lands its server-side rename. The
     * outbox's promises hold whatever the disposition; the action layer is
     * ai-automation.test.ts's to cover. */
    expect(await runRowsFor(eventId, ruleId)).toBe(1)
  })

  it('delivers a duplicate without acting twice — one run row per (event, rule)', async () => {
    const ruleId = await notifyRule('duplicate-delivery')
    const jobId = await createJob('Duplicate Customer', 'Duplicate Car')
    await harness.app.automation.drain()

    const eventId = await seedPendingEvent(jobId)
    await harness.app.automation.recoverPending()
    expect(await runRowsFor(eventId, ruleId)).toBe(1)

    /* The evaluation finished but the close never landed — the process died
     * in between — so the row is `pending` and unleased again, and is
     * delivered a second time. */
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.update(automationEvents).set({ status: 'pending', claimedUntil: null }).where(eq(automationEvents.id, eventId)),
    )
    await harness.app.automation.recoverPending()

    expect(await runRowsFor(eventId, ruleId)).toBe(1)

    const row = await outboxRow(eventId)
    expect(row.status).toBe('done')
    /* Two deliveries, two claims. */
    expect(row.attempts).toBeGreaterThanOrEqual(2)
  })

  it('takes over an expired claim — the crashed holder cannot keep the row', async () => {
    await notifyRule('expired-claim')
    const jobId = await createJob('Lease Customer', 'Lease Car')
    await harness.app.automation.drain()

    /* Still `pending`, its lease in the past: a process that died while
     * holding it. */
    const eventId = await seedPendingEvent(jobId, new Date(Date.now() - 60_000))
    await harness.app.automation.recoverPending()

    const row = await outboxRow(eventId)
    expect(row.status).toBe('done')
    expect(row.attempts).toBeGreaterThanOrEqual(1)
  })

  it('gives up on an event whose evaluation keeps throwing, and records why', async () => {
    const jobId = await createJob('Poison Customer', 'Poison Car')
    await harness.app.automation.drain()

    const eventId = await seedPendingEvent(jobId)
    /* The poison: every evaluation of this event throws before any rule runs. */
    const evaluate = vi.spyOn(harness.app.automation, 'evaluate').mockRejectedValue(new Error('payload unreadable'))
    try {
      /* Inside the bound the event is retried, not abandoned. */
      await harness.app.automation.recoverPending()
      let row = await outboxRow(eventId)
      expect(row.status).toBe('pending')
      expect(row.lastError).toBeNull()
      const firstAttempt = row.attempts

      /* While its lease holds, a later tick leaves the row alone: one claim,
       * one evaluation, not several at once. */
      await harness.app.automation.recoverPending()
      expect((await outboxRow(eventId)).attempts).toBe(firstAttempt)

      /* Each later tick finds the lease run out and tries again, until the
       * bound is reached. */
      for (let pass = 1; pass < MAX_RECOVERY_ATTEMPTS; pass += 1) {
        await expireLease(eventId)
        await harness.app.automation.recoverPending()
      }
      row = await outboxRow(eventId)
      expect(row.status).toBe('failed')
      expect(row.lastError).toBe('payload unreadable')
      expect(row.attempts).toBeGreaterThanOrEqual(MAX_RECOVERY_ATTEMPTS)
      expect(row.claimedUntil).toBeNull()

      /* Past the bound it is left alone: a further pass claims nothing. */
      const attempts = row.attempts
      await harness.app.automation.recoverPending()
      expect((await outboxRow(eventId)).attempts).toBe(attempts)

      /* And nothing ever ran for it: there is no run row to dedupe against. */
      expect(await runRowsFor(eventId)).toBe(0)
    } finally {
      evaluate.mockRestore()
    }
  })
})
