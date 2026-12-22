/** The automation engine (AI3): event → condition → action.
 *
 *  Deliberately small, because every verb it can perform is a write nobody
 *  typed:
 *
 *  - **Three actions, and only three.** `notify` files a notification,
 *    `assign` puts an unassigned job card on a technician, `create_draft`
 *    creates a `draft` requisition or a `todo` CRM task. None moves money,
 *    stock or a workflow stage, and none approves anything; the contract's
 *    discriminated union and the table's CHECK both hold the list.
 *  - **An org kill switch, off by default.** `ai_org_settings.automation_enabled`
 *    is read on every event. Off, a matching rule does nothing and the run is
 *    recorded as `killed`, so "why didn't my rule fire" has an answer.
 *  - **Everything audited.** One append-only `automation_runs` row per rule
 *    evaluated, and an `audit_log` row per action taken, with the rule's
 *    author as the accountable actor and `source: 'job'` marking it as not a
 *    person's click.
 *
 *  Events are emitted by an `onSend` hook in `app.ts` after a successful
 *  write. The outbox row is committed before the response leaves — a client
 *  told "created" implies a durable record of what automation was due, and a
 *  database that cannot write that record refuses the acknowledgement rather
 *  than losing the event — and the evaluation runs after the response has
 *  gone: a slow or failing rule never delays or fails the request that
 *  triggered it. The payload is reloaded from the database, not taken from
 *  the response, so conditions read machine values (`service: 'body_paint'`),
 *  never display strings.
 */
import { and, eq, isNull, lt, or, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyBaseLogger } from 'fastify'
import {
  automationAction,
  type AutomationCondition,
  type AutomationEvent,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import {
  appointments,
  automationEvents,
  automationRules,
  automationRuns,
  crmTasks,
  estimates,
  jobCards,
  notifications,
  parts,
  requisitions,
  technicians,
  users,
} from '../db/schema'
import { systemPrincipal, withTenant, type Principal, type Tx } from '../db/tenant'
import { insertRequisitionLines, nextCode } from '../services/procurement'
import { granted } from '../security/actions'
import { recommendAssignment } from './recommend'
import { automationEnabled } from './settings'

export type Payload = Record<string, unknown>

type RuleRow = typeof automationRules.$inferSelect

/* -------------------------------------------------------------- matching */

function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value)
  return null
}

export function conditionHolds(condition: AutomationCondition, payload: Payload): boolean {
  const actual = payload[condition.field]
  const expected = condition.value
  switch (condition.op) {
    case 'eq':
      return String(actual) === String(expected)
    case 'neq':
      return String(actual) !== String(expected)
    case 'in':
      return Array.isArray(expected) && expected.map(String).includes(String(actual))
    case 'contains':
      return typeof actual === 'string' && actual.toLowerCase().includes(String(expected).toLowerCase())
    default: {
      const a = asNumber(actual)
      const b = asNumber(expected)
      if (a === null || b === null) return false
      if (condition.op === 'gt') return a > b
      if (condition.op === 'gte') return a >= b
      if (condition.op === 'lt') return a < b
      return a <= b
    }
  }
}

export function ruleMatches(conditions: readonly AutomationCondition[], payload: Payload): boolean {
  return conditions.every((condition) => conditionHolds(condition, payload))
}

/** `{{field}}` → the payload's value. Only payload keys are substituted, and
 *  the output is plain text a notification stores; nothing is evaluated. */
export function interpolate(template: string, payload: Payload): string {
  return template.replace(/\{\{\s*([a-zA-Z][a-zA-Z0-9]*)\s*\}\}/g, (_, key: string) => {
    const value = payload[key]
    return value === undefined || value === null ? '' : String(value)
  })
}

/* ---------------------------------------------------------------- payloads */

/** The canonical payload for an event, reloaded under the tenant context. */
export async function loadPayload(tx: Tx, event: AutomationEvent, subjectId: string): Promise<Payload | null> {
  if (event === 'job.created' || event === 'job.stage_changed') {
    const [job] = await tx.select().from(jobCards).where(and(eq(jobCards.id, subjectId), isNull(jobCards.deletedAt))).limit(1)
    if (!job) return null
    return {
      id: job.id,
      code: job.code,
      service: job.service,
      status: job.status,
      stage: job.stage,
      priority: job.priority,
      customerName: job.customerName,
      vehicleLabel: job.vehicleLabel,
      assignedTechId: job.assignedTechId,
      branchId: job.branchId,
    }
  }
  if (event === 'appointment.created') {
    const [row] = await tx.select().from(appointments).where(and(eq(appointments.id, subjectId), isNull(appointments.deletedAt))).limit(1)
    if (!row) return null
    return {
      id: row.id,
      scheduledDate: row.scheduledDate,
      timeLabel: row.timeLabel,
      bay: row.bay,
      serviceLabel: row.serviceLabel,
      status: row.status,
      customerName: row.customerName,
      vehicleLabel: row.vehicleLabel,
      technicianId: row.technicianId,
      branchId: row.branchId,
    }
  }
  if (event === 'estimate.created') {
    const [row] = await tx.select().from(estimates).where(and(eq(estimates.id, subjectId), isNull(estimates.deletedAt))).limit(1)
    if (!row) return null
    return {
      id: row.id,
      code: row.code,
      status: row.status,
      totalHalalas: Number(row.totalHalalas),
      customerName: row.customerName,
      vehicleLabel: row.vehicleLabel,
      jobCardId: row.jobCardId,
      branchId: row.branchId,
    }
  }
  /* part.low_stock */
  const [part] = await tx.select().from(parts).where(and(eq(parts.id, subjectId), isNull(parts.deletedAt))).limit(1)
  if (!part) return null
  const available = part.onHand - part.reserved
  if (available > part.reorderLevel) return null
  return {
    id: part.id,
    sku: part.sku,
    name: part.name,
    onHand: part.onHand,
    reserved: part.reserved,
    available,
    reorderLevel: part.reorderLevel,
    costHalalas: part.costHalalas === null ? null : Number(part.costHalalas),
    /* Whether that cost is an estimate (task 3.3.1, decision D2): the rule
     * below has to tell a recorded cost from an estimated one. */
    costIsEstimated: part.costIsEstimated,
    branchId: part.branchId,
  }
}

/* ----------------------------------------------------------------- actions */

const CATEGORY: Record<AutomationEvent, string> = {
  'job.created': 'job',
  'job.stage_changed': 'job',
  'appointment.created': 'appointment',
  'estimate.created': 'job',
  'part.low_stock': 'stock',
}

interface ActionOutcome {
  outcome: 'done' | 'skipped' | 'failed'
  detail: string
  entity?: string
  entityId?: string
}

/** The principal an action runs as: the rule's author — whose authority is
 *  re-checked on every run (`authorAuthority`) — inside the triggering org and
 *  **the subject's own branch**, so a notification, a draft or an assignment
 *  lands in the branch of the record that fired it, never in the trigger's (an
 *  org-wide user's null branch would otherwise make a branch job's
 *  notification visible to every branch). Scope `all` inside the org is needed
 *  to find the rule's targets, and is safe only because the action set is the
 *  fixed three. */
function automationPrincipal(trigger: Principal, rule: RuleRow, authorId: string, payload: Payload): Principal {
  const subjectBranch = typeof payload.branchId === 'string' ? payload.branchId : null
  return {
    userId: authorId,
    orgId: trigger.orgId,
    branchId: subjectBranch,
    role: 'owner',
    scope: 'all',
    name: `automation:${rule.name}`.slice(0, 120),
  }
}

/** A rule runs only while its author could still write it: an active user of
 *  this org whose effective role (`actingRole ?? role`) still holds
 *  `aiadmin:e`. A demoted, deactivated or deleted author's rules stop, and the
 *  run says why. A rule with no recorded author never runs — there is nobody
 *  to hold accountable for it. */
async function authorAuthority(tx: Tx, orgId: string, rule: RuleRow): Promise<string | null> {
  if (!rule.createdBy) return null
  const [author] = await tx
    .select({ role: users.role, actingRole: users.actingRole, status: users.status })
    .from(users)
    .where(and(eq(users.id, rule.createdBy), eq(users.orgId, orgId), isNull(users.deletedAt)))
    .limit(1)
  if (!author || author.status !== 'active') return null
  return granted('aiadmin', 'e', author.actingRole ?? author.role) ? rule.createdBy : null
}

async function performAction(
  tx: Tx,
  actor: Principal,
  rule: RuleRow,
  event: AutomationEvent,
  payload: Payload,
): Promise<ActionOutcome> {
  const parsed = automationAction.safeParse({ action: rule.action, actionParams: rule.actionParams })
  if (!parsed.success) return { outcome: 'failed', detail: 'The rule’s action is not one the engine accepts.' }
  const action = parsed.data

  if (action.action === 'notify') {
    const id = ulid()
    await tx.insert(notifications).values({
      id,
      orgId: actor.orgId,
      branchId: actor.branchId,
      category: CATEGORY[event],
      severity: action.actionParams.severity,
      title: interpolate(action.actionParams.title, payload).slice(0, 200),
      message: interpolate(action.actionParams.message, payload).slice(0, 1000),
      link: String(payload.code ?? payload.sku ?? payload.id ?? '').slice(0, 300) || null,
      createdBy: actor.userId,
      updatedBy: actor.userId,
    } as never)
    return { outcome: 'done', detail: 'Notification filed.', entity: 'notification', entityId: id }
  }

  if (action.action === 'assign') {
    if (event !== 'job.created' && event !== 'job.stage_changed') {
      return { outcome: 'skipped', detail: 'Assign applies to job-card events only.' }
    }
    const jobId = String(payload.id)
    if (payload.assignedTechId) return { outcome: 'skipped', detail: 'The job card is already assigned.' }
    let techId: string | undefined
    if ('techId' in action.actionParams) {
      techId = action.actionParams.techId
    } else {
      /* The ranking is confined to the job's own branch (`recommendAssignment`
       * filters technicians by it), so a job is never handed to a technician
       * whose branch policy would then hide it from them. */
      techId = (await recommendAssignment(tx, jobId)).ranking[0]?.techId
    }
    if (!techId) return { outcome: 'skipped', detail: 'No technician available to assign.' }
    const [tech] = await tx.select({ id: technicians.id }).from(technicians).where(and(eq(technicians.id, techId), isNull(technicians.deletedAt))).limit(1)
    if (!tech) return { outcome: 'failed', detail: 'The technician is not in this organization.' }
    await tx.update(jobCards).set({ assignedTechId: tech.id, updatedBy: actor.userId }).where(eq(jobCards.id, jobId))
    return { outcome: 'done', detail: `Assigned to technician ${tech.id}.`, entity: 'job_card', entityId: jobId }
  }

  /* create_draft */
  if (action.actionParams.kind === 'crm_task') {
    const id = ulid()
    await tx.insert(crmTasks).values({
      id,
      orgId: actor.orgId,
      branchId: actor.branchId,
      title: interpolate(action.actionParams.title, payload).slice(0, 300),
      priority: 'medium',
      status: 'todo',
      type: 'automation',
      createdBy: actor.userId,
      updatedBy: actor.userId,
    } as never)
    return { outcome: 'done', detail: 'Draft CRM task created.', entity: 'crm_task', entityId: id }
  }
  if (event !== 'part.low_stock') return { outcome: 'skipped', detail: 'A draft requisition needs a low-stock event.' }
  /* An unknown cost is not a zero cost. A 0-halala line would give the draft a
   * 0 estimated total, which every approval ceiling then passes — so a part
   * with no recorded cost is skipped, and the run says why.
   *
   *  An estimated cost is not a recorded cost either (task 3.3.1, decision D2):
   *  a part whose cost is the price it was last bought for carries no cost the
   *  books know, and a provisional figure is not one to put in a money
   *  document. So the estimate serves reporting — margin and stock valuation,
   *  where it is labelled — and the requisition still waits for someone to set
   *  a real cost. */
  if (typeof payload.costHalalas !== 'number') {
    return { outcome: 'skipped', detail: `Part ${String(payload.sku)} has no recorded cost, so no requisition was drafted.` }
  }
  if (payload.costIsEstimated === true) {
    return {
      outcome: 'skipped',
      detail: `Part ${String(payload.sku)} has no recorded cost (its cost is an estimate), so no requisition was drafted.`,
    }
  }
  const reorderQty = Math.max(1, Number(payload.reorderLevel ?? 0) * 2 - Number(payload.available ?? 0))
  const id = ulid()
  const lines = [
    {
      partSku: String(payload.sku),
      description: String(payload.name).slice(0, 300),
      qty: reorderQty,
      estUnitPriceHalalas: payload.costHalalas,
    },
  ]
  await tx.insert(requisitions).values({
    id,
    orgId: actor.orgId,
    branchId: actor.branchId,
    code: await nextCode(tx, 'REQ'),
    requesterName: actor.name ?? 'automation',
    priority: 'normal',
    /* A draft: it still has to be submitted and approved by people. */
    status: 'draft',
    estimatedTotalHalalas: reorderQty * lines[0]!.estUnitPriceHalalas,
    notes: `Drafted by automation rule "${rule.name}" on low stock of ${String(payload.sku)}.`,
    createdBy: actor.userId,
    updatedBy: actor.userId,
  } as never)
  await insertRequisitionLines(tx, actor, id, lines)
  return { outcome: 'done', detail: `Draft requisition for ${reorderQty} × ${String(payload.sku)}.`, entity: 'requisition', entityId: id }
}

/* ------------------------------------------------------------------ engine */

async function recordRun(
  tx: Tx,
  actor: Principal,
  rule: RuleRow,
  event: AutomationEvent,
  subjectRef: string | null,
  outcome: string,
  detail: string,
  eventId?: string,
): Promise<string> {
  const id = ulid()
  await tx.insert(automationRuns).values({
    id,
    orgId: actor.orgId,
    branchId: actor.branchId,
    ruleId: rule.id,
    event,
    subjectRef,
    action: rule.action,
    outcome,
    detail: detail.slice(0, 1000),
    ...(eventId ? { eventId } : {}),
    createdBy: actor.userId,
    updatedBy: actor.userId,
  } as never)
  return id
}

export interface EvaluationSummary {
  evaluated: number
  outcomes: { ruleId: string; outcome: string; detail: string }[]
}

/** One claimed outbox row, as the per-organization claim returns it. */
interface ClaimedEvent {
  id: string
  branchId: string | null
  event: string
  subjectId: string
  /** Recovery attempts so far, this claim included. */
  attempts: number
}

/** How long a claim holds an event: longer than any healthy evaluation, short
 *  enough that a process which dies mid-evaluation frees its rows promptly. */
const CLAIM_SECONDS = 60

/** Recovery attempts before an event whose evaluation keeps throwing is left
 *  `failed`. A rule's own failure is not one of these: that is recorded as a
 *  run row and the event still ends `done`. */
export const MAX_RECOVERY_ATTEMPTS = 5

const OUTBOX_WORKER = 'automation-outbox'

/** The outbox recovery's discovery principal. Scope `platform`, which
 *  `p_tenant` admits across tenants — the same scope, and for the same
 *  reason, as the retention job's (`jobs/retention.ts`): a worker belongs to
 *  no single tenant. It is used for exactly one statement, the read that lists
 *  the organizations with due rows, and never for a write: each organization's
 *  rows are claimed, evaluated and closed under that organization's own
 *  principal. The user id is not a ULID, so no signed-in request can carry it,
 *  and the org id is a placeholder no tenant has. */
export const outboxDiscoveryPrincipal: Principal = {
  userId: OUTBOX_WORKER,
  orgId: '00000000000000000000000000',
  branchId: null,
  role: 'superadmin',
  scope: 'platform',
  name: 'automation outbox discovery',
}

export class AutomationEngine {
  private readonly inflight = new Set<Promise<unknown>>()

  constructor(
    private readonly db: Database,
    private readonly log?: FastifyBaseLogger,
  ) {}

  /** Records the event in a transaction of its own, then queues its
   *  evaluation.
   *
   *  This is the fallback path. A triggering handler should call `recordIn`
   *  inside its own transaction and then `queue`, so the outbox row and the
   *  write it describes commit or roll back together. `emit` remains for a
   *  trigger whose handler has not been threaded through, and for a narrow
   *  scope the table's restrictive policies would refuse in the handler's own
   *  tenant context — losing atomicity there is better than failing the write.
   *
   *  The insert is awaited by the caller, so a client that was told "created"
   *  implies an outbox row that says what automation was due — a crash after
   *  the response can no longer lose the event, only postpone it. The
   *  evaluation itself stays fire-and-forget: a slow rule must not hold the
   *  response. The insert CAN throw, and that is the point — refusing to
   *  acknowledge is honest where a silent loss is not.
   *
   *  The limit that only this path still carries: the row is committed after
   *  the write's transaction, so a database that fails in between leaves the
   *  write committed and the client told 500. */
  async emit(trigger: Principal, event: AutomationEvent, subjectId: string): Promise<void> {
    const eventId = await this.record(trigger, event, subjectId)
    this.queue(trigger, event, subjectId, eventId)
  }

  /** Inserts the outbox row on a transaction the caller already owns, so the
   *  row and the triggering write are one atomic unit: a failure on either
   *  side rolls back both, and the client is never told 500 for a write that
   *  in fact landed. Returns the event id for `queue`, which the caller runs
   *  only after its transaction has committed.
   *
   *  Unlike `record`, this cannot widen the scope — it is the handler's
   *  transaction, and the tenant context is already applied. That is sound
   *  for every staff scope (`all`, `branch`, `own`, `assigned`): the row takes
   *  its branch from the principal, so `r_branch` matches it, as it does on
   *  every other org-level table. A portal scope (`self`, `external`) the
   *  table refuses outright, so callers keep `emit` for that case rather than
   *  turning a refused insert into a failed write.
   *
   *  The row is born already leased, exactly as in `record`, so a recovery
   *  tick that fires while this process is still evaluating it leaves it
   *  alone; a crash simply lets the lease expire. */
  async recordIn(tx: Tx, trigger: Principal, event: AutomationEvent, subjectId: string): Promise<string> {
    const id = ulid()
    await tx.insert(automationEvents).values({
      id,
      orgId: trigger.orgId,
      branchId: trigger.branchId,
      event,
      subjectId: subjectId.slice(0, 64),
      claimedUntil: sql`now() + make_interval(secs => ${CLAIM_SECONDS})`,
      createdBy: trigger.userId,
      updatedBy: trigger.userId,
    } as never)
    return id
  }

  /** Queues the evaluation of an event whose row is already committed, by
   *  `recordIn` or `record`. Fire-and-forget by design: a slow rule must not
   *  hold the response, and whatever this cannot finish the recovery tick
   *  picks up once the lease expires. */
  queue(trigger: Principal, event: AutomationEvent, subjectId: string, eventId: string): void {
    const run = new Promise<void>((resolve) => setImmediate(resolve))
      .then(() => this.evaluate(trigger, event, subjectId, eventId))
      .then(() => this.close(trigger.orgId, eventId, 'done'))
      .catch((error: unknown) => this.log?.error({ err: error, event, subjectId, eventId }, 'automation evaluation failed'))
    this.inflight.add(run)
    void run.finally(() => this.inflight.delete(run))
  }

  /** The durable half of `emit`: the outbox row, in its own transaction.
   *
   *  Written under the organization's scope rather than the requester's own.
   *  The row is the organization's record that an event was due — the same
   *  standing the evaluation reads rules with — not something the requester
   *  reads back, and under a narrow scope (`self`, `external`) the table's
   *  restrictive policies would refuse it. The row is born already leased, so
   *  a recovery tick that fires while this process is still evaluating it
   *  leaves it alone; a crash simply lets the lease expire. */
  private async record(trigger: Principal, event: AutomationEvent, subjectId: string): Promise<string> {
    return withTenant(this.db, { ...trigger, scope: 'all' }, (tx) =>
      this.recordIn(tx, trigger, event, subjectId),
    )
  }

  /** Ends an outbox row under its organization's own principal: `done` once
   *  its evaluation has finished, `failed` with the reason once recovery has
   *  given up on it. Only a `pending` row is moved, so when two replicas
   *  evaluate one event — a lease that expired mid-evaluation — the first
   *  terminal state stands and the other's close is a no-op. */
  private async close(orgId: string, eventId: string, status: 'done' | 'failed', error?: string): Promise<void> {
    await withTenant(this.db, systemPrincipal(orgId, OUTBOX_WORKER), (tx) =>
      tx.execute(
        sql`update automation_events
               set status = ${status}, claimed_until = null, last_error = ${error ?? null}
             where id = ${eventId} and status = 'pending'`,
      ),
    )
  }

  /** Resolves when every queued evaluation has finished. Tests and graceful
   *  shutdown use it; request handling never waits on it. */
  async drain(): Promise<void> {
    while (this.inflight.size > 0) await Promise.allSettled([...this.inflight])
  }

  /** Recovers outbox rows a crash left behind: everything still `pending`
   *  whose lease has expired or was never taken, at most `limit` per
   *  organization. One discovery read lists the organizations (the only
   *  statement under the platform scope); everything else runs under each
   *  organization's own principal.
   *
   *  The claim is `FOR UPDATE SKIP LOCKED` and commits its own lease, so two
   *  API replicas take disjoint rows and no lease table is needed; a process
   *  that dies mid-evaluation leaves only an expiring `claimed_until`. The
   *  claim repeats `pending` on the outer statement, so a row another replica
   *  closed between this statement's snapshot and its lock is left as that
   *  replica ended it, not re-leased and evaluated once more.
   *  Redelivery is idempotent per rule — the unique `(event_id, rule_id)`
   *  index on `automation_runs` refuses the second run, and a rule's action
   *  is written in the same transaction as its run row, so the loser's
   *  duplicate action is rolled back with it. A rule that failed is not
   *  retried: its failure is already recorded, and recovery is for events
   *  that never finished evaluating. An event whose evaluation keeps
   *  throwing is left `failed` after `MAX_RECOVERY_ATTEMPTS` claims, so one
   *  poison event is not re-claimed on every tick forever.
   *
   *  Returns how many events were evaluated to completion. */
  async recoverPending(limit = 20): Promise<number> {
    const due = await withTenant(this.db, outboxDiscoveryPrincipal, (tx) =>
      tx
        .selectDistinct({ orgId: automationEvents.orgId })
        .from(automationEvents)
        .where(
          and(
            eq(automationEvents.status, 'pending'),
            isNull(automationEvents.deletedAt),
            or(isNull(automationEvents.claimedUntil), lt(automationEvents.claimedUntil, sql`now()`)),
          ),
        ),
    )

    let processed = 0
    for (const { orgId } of due) {
      const worker = systemPrincipal(orgId, OUTBOX_WORKER)
      let rows: ClaimedEvent[]
      try {
        rows = (await withTenant(this.db, worker, (tx) =>
          tx.execute(sql`
            update automation_events
               set attempts = attempts + 1,
                   claimed_until = now() + make_interval(secs => ${CLAIM_SECONDS})
             where id in (
               select id from automation_events
                where org_id = ${orgId}
                  and status = 'pending'
                  and deleted_at is null
                  and (claimed_until is null or claimed_until < now())
                order by created_at
                limit ${limit}
                for update skip locked
             )
               and status = 'pending'
            returning id, branch_id as "branchId", event, subject_id as "subjectId", attempts
          `),
        )) as unknown as ClaimedEvent[]
      } catch (error) {
        /* One organization's database trouble must not stop the others. */
        this.log?.error({ err: error, orgId }, 'automation outbox: could not claim due events')
        continue
      }

      for (const row of rows) {
        /* The trigger as the event's own organization and branch. A rule acts
         * as its author in the subject's branch, never as the requester, so a
         * recovered evaluation acts exactly as the live one would have. */
        const trigger: Principal = { ...worker, branchId: row.branchId }
        try {
          await this.evaluate(trigger, row.event as AutomationEvent, row.subjectId, row.id)
          await this.close(orgId, row.id, 'done')
          processed += 1
        } catch (error) {
          const detail = error instanceof Error ? error.message.slice(0, 1000) : 'failed'
          this.log?.error({ err: error, eventId: row.id, orgId }, 'automation outbox recovery failed for one event')
          if (row.attempts < MAX_RECOVERY_ATTEMPTS) continue // the lease expires; a later tick retries
          try {
            await this.close(orgId, row.id, 'failed', detail)
          } catch (closeError) {
            /* Still `pending` with its lease running out; the next claim sees
             * `attempts` past the bound and ends it then. */
            this.log?.error({ err: closeError, eventId: row.id, orgId }, 'automation outbox: could not record a failure')
          }
        }
      }
    }
    return processed
  }

  async evaluate(trigger: Principal, event: AutomationEvent, subjectId: string, eventId?: string): Promise<EvaluationSummary> {
    const setup = await withTenant(this.db, { ...trigger, scope: 'all' }, async (tx) => {
      const rules = await tx
        .select()
        .from(automationRules)
        .where(
          and(
            eq(automationRules.orgId, trigger.orgId),
            eq(automationRules.event, event),
            eq(automationRules.enabled, true),
            isNull(automationRules.deletedAt),
          ),
        )
        .orderBy(automationRules.createdAt, automationRules.id)
      if (rules.length === 0) return null
      const authors = new Map<string, string | null>()
      for (const rule of rules) authors.set(rule.id, await authorAuthority(tx, trigger.orgId, rule))
      return {
        rules,
        authors,
        on: await automationEnabled(tx, trigger.orgId),
        payload: await loadPayload(tx, event, subjectId),
      }
    })
    if (!setup || !setup.payload) return { evaluated: 0, outcomes: [] }

    const outcomes: EvaluationSummary['outcomes'] = []
    for (const rule of setup.rules) {
      const conditions = (Array.isArray(rule.conditions) ? rule.conditions : []) as AutomationCondition[]
      if (!ruleMatches(conditions, setup.payload)) continue
      const authorId = setup.authors.get(rule.id) ?? null
      const actor = authorId
        ? automationPrincipal(trigger, rule, authorId, setup.payload)
        : ({ ...trigger, scope: 'all' as const } as Principal)
      /* One transaction per rule: a failing rule rolls back only its own
       * action, and its failure is still recorded in a second transaction. */
      try {
        const result = await withTenant(this.db, actor, async (tx) => {
          if (eventId) {
            /* Redelivery guard, first: a run row for (event, rule) means this
             * rule already dispositioned this event — acted, or was skipped,
             * or was killed. The crash was between that disposition and the
             * outbox mark, and re-recording any of them is the duplicate the
             * unique index exists to refuse (a second `skipped` row violates
             * it as surely as a second action would). */
            const [already] = await tx
              .select({ id: automationRuns.id })
              .from(automationRuns)
              .where(and(eq(automationRuns.eventId, eventId), eq(automationRuns.ruleId, rule.id)))
              .limit(1)
            if (already) {
              return { outcome: 'duplicate', detail: 'This rule already ran for this event; the redelivery did not act again.' }
            }
          }
          if (!authorId) {
            /* Recorded under the trigger's own identity, since no author can be. */
            const detail = 'The rule’s author no longer holds aiadmin in this organization, so the rule did not run.'
            await recordRun(tx, actor, rule, event, subjectId, 'skipped', detail, eventId)
            return { outcome: 'skipped', detail }
          }
          if (!setup.on) {
            await recordRun(tx, actor, rule, event, subjectId, 'killed', 'Automation is switched off for this organization.', eventId)
            return { outcome: 'killed', detail: 'Automation is switched off for this organization.' }
          }
          const done = await performAction(tx, actor, rule, event, setup.payload as Payload)
          const runId = await recordRun(tx, actor, rule, event, subjectId, done.outcome, done.detail, eventId)
          if (done.outcome === 'done') {
            await writeAudit(tx, {
              actor,
              action: rule.action === 'assign' ? 'assign' : 'create',
              entity: done.entity ?? 'automation_rule',
              entityId: done.entityId ?? rule.id,
              after: { ruleId: rule.id, runId, event, detail: done.detail },
              reason: `Automation rule "${rule.name}"`,
              source: 'job',
            })
          }
          return done
        })
        outcomes.push({ ruleId: rule.id, outcome: result.outcome, detail: result.detail })
      } catch (error) {
        const detail = error instanceof Error ? error.message.slice(0, 300) : 'failed'
        await withTenant(this.db, actor, (tx) => recordRun(tx, actor, rule, event, subjectId, 'failed', detail, eventId))
        outcomes.push({ ruleId: rule.id, outcome: 'failed', detail })
      }
    }
    return { evaluated: outcomes.length, outcomes }
  }
}

/** Dry run: which of a rule's conditions hold against a sample payload.
 *  Performs nothing and records a `dry_run` row so a test is also audited. */
export async function dryRun(
  tx: Tx,
  principal: Principal,
  rule: RuleRow,
  payload: Payload,
): Promise<{ matched: boolean; conditions: { condition: AutomationCondition; holds: boolean }[] }> {
  const conditions = (Array.isArray(rule.conditions) ? rule.conditions : []) as AutomationCondition[]
  const checked = conditions.map((condition) => ({ condition, holds: conditionHolds(condition, payload) }))
  const matched = checked.every((c) => c.holds)
  await recordRun(tx, principal, rule, rule.event as AutomationEvent, null, 'dry_run', matched ? 'Would run.' : 'Would not run.')
  return { matched, conditions: checked }
}
