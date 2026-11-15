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
 *  Events are committed to `automation_events` by an `onSend` hook in `app.ts`
 *  before a successful write is acknowledged. Leased workers evaluate them
 *  asynchronously and recover pending or expired rows after a restart. A
 *  unique event/rule run makes action delivery idempotent. The payload is
 *  reloaded from the database, not taken from the response, so conditions
 *  read machine values (`service: 'body_paint'`), never display strings.
 */
import { and, eq, isNull, lt, lte, or } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyBaseLogger } from 'fastify'
import {
  automationAction,
  type AutomationCondition,
  type AutomationEvent,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { withControlPlane } from '../db/control-plane'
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
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { insertRequisitionLines, nextCode } from '../routes/procurement'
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
   * with no recorded cost is skipped, and the run says why. */
  if (typeof payload.costHalalas !== 'number') {
    return { outcome: 'skipped', detail: `Part ${String(payload.sku)} has no recorded cost, so no requisition was drafted.` }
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
  eventId: string | null = null,
): Promise<string> {
  const id = ulid()
  await tx.insert(automationRuns).values({
    id,
    orgId: actor.orgId,
    branchId: actor.branchId,
    ruleId: rule.id,
    eventId,
    event,
    subjectRef,
    action: rule.action,
    outcome,
    detail: detail.slice(0, 1000),
    createdBy: actor.userId,
    updatedBy: actor.userId,
  } as never)
  return id
}

export interface EvaluationSummary {
  evaluated: number
  outcomes: { ruleId: string; outcome: string; detail: string }[]
}

const AUTOMATION_LEASE_MS = 30_000
const AUTOMATION_POLL_MS = 2_000

type AutomationEventRow = typeof automationEvents.$inferSelect

function isDuplicateRun(error: unknown): boolean {
  const failure = error as { code?: string; constraint?: string }
  return failure.code === '23505' && failure.constraint === 'automation_runs_event_rule_uniq'
}

export class AutomationEngine {
  private readonly inflight = new Set<Promise<unknown>>()
  private pumping: Promise<void> | null = null
  private timer: ReturnType<typeof setInterval> | null = null
  private stopped = false

  constructor(
    private readonly db: Database,
    private readonly log?: FastifyBaseLogger,
  ) {}

  /** Commits the event without dispatching it. A new engine can recover every
   * row left by a crashed process, including one that never got to dispatch. */
  async enqueue(
    trigger: Principal,
    event: AutomationEvent,
    subjectId: string,
    requestId: string,
  ): Promise<string> {
    const id = ulid()
    const stored: Principal = {
      userId: trigger.userId,
      orgId: trigger.orgId,
      branchId: trigger.branchId,
      role: trigger.role,
      scope: trigger.scope,
      customerId: trigger.customerId ?? null,
      name: trigger.name,
    }
    const writer = { ...stored, scope: 'all' as const }
    const inserted = await withTenant(this.db, writer, async (tx) => {
      const rows = await tx
        .insert(automationEvents)
        .values({
          id,
          orgId: trigger.orgId,
          branchId: trigger.branchId,
          requestId,
          event,
          subjectId,
          trigger: stored,
          createdBy: trigger.userId,
          updatedBy: trigger.userId,
        } as never)
        .onConflictDoNothing({
          target: [
            automationEvents.orgId,
            automationEvents.requestId,
            automationEvents.event,
            automationEvents.subjectId,
          ],
        })
        .returning({ id: automationEvents.id })
      if (rows[0]) return rows[0]
      const existing = await tx
        .select({ id: automationEvents.id })
        .from(automationEvents)
        .where(
          and(
            eq(automationEvents.orgId, trigger.orgId),
            eq(automationEvents.requestId, requestId),
            eq(automationEvents.event, event),
            eq(automationEvents.subjectId, subjectId),
          ),
        )
        .limit(1)
      return existing[0]
    })
    if (!inserted) throw new Error('The automation event could not be persisted.')
    return inserted.id
  }

  /** Persists before the response is acknowledged, then schedules evaluation. */
  async emit(
    trigger: Principal,
    event: AutomationEvent,
    subjectId: string,
    requestId: string,
  ): Promise<string> {
    const id = await this.enqueue(trigger, event, subjectId, requestId)
    this.kick()
    return id
  }

  /** Starts recovery immediately and keeps polling so another API instance can
   * recover an event whose original process crashed after committing it. */
  start(): void {
    if (this.timer) return
    this.stopped = false
    this.kick()
    this.timer = setInterval(() => this.kick(), AUTOMATION_POLL_MS)
    this.timer.unref?.()
  }

  stop(): void {
    this.stopped = true
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  }

  /** Used by restart/recovery tests and by an operator draining a live queue. */
  async recover(): Promise<void> {
    this.kick()
    await this.drain()
  }

  /** Resolves when every currently running pump has finished. Events backed off
   * after an infrastructure failure remain persisted for a later poll. */
  async drain(): Promise<void> {
    while (this.inflight.size > 0) await Promise.allSettled([...this.inflight])
  }

  private kick(): void {
    if (this.stopped || this.pumping) return
    const pump = (async () => {
      while (await this.processNext()) {
        /* Drain every ready row, then leave polling to the timer. */
      }
    })().catch((error: unknown) => {
      this.log?.error({ err: error }, 'automation queue pump failed')
    })
    this.pumping = pump
    this.inflight.add(pump)
    void pump.finally(() => {
      this.inflight.delete(pump)
      if (this.pumping === pump) this.pumping = null
    })
  }

  /** Claims one row with SKIP LOCKED. A lease id prevents an expired worker
   * from completing or requeueing an event that a replacement now owns. */
  private async processNext(): Promise<boolean> {
    const claimed = await withControlPlane(this.db, async (tx) => {
      const [candidate] = await tx
        .select()
        .from(automationEvents)
        .where(
          and(
            isNull(automationEvents.deletedAt),
            lte(automationEvents.availableAt, new Date()),
            or(
              eq(automationEvents.status, 'pending'),
              and(
                eq(automationEvents.status, 'processing'),
                lt(automationEvents.leasedAt, new Date(Date.now() - AUTOMATION_LEASE_MS)),
              ),
            ),
          ),
        )
        .orderBy(automationEvents.createdAt, automationEvents.id)
        .for('update', { skipLocked: true })
        .limit(1)
      if (!candidate) return null
      const [row] = await tx
        .update(automationEvents)
        .set({
          status: 'processing',
          attempts: candidate.attempts + 1,
          leasedAt: new Date(),
          leaseId: ulid(),
        })
        .where(eq(automationEvents.id, candidate.id))
        .returning()
      return row ?? null
    })
    if (!claimed) return false
    await this.deliver(claimed)
    return true
  }

  private async deliver(row: AutomationEventRow): Promise<void> {
    try {
      await this.evaluate(row.trigger as Principal, row.event as AutomationEvent, row.subjectId, row.id)
      await withControlPlane(this.db, (tx) =>
        tx
          .update(automationEvents)
          .set({ status: 'done', completedAt: new Date(), leasedAt: null, leaseId: null })
          .where(and(eq(automationEvents.id, row.id), eq(automationEvents.leaseId, row.leaseId ?? ''))),
      )
    } catch (error) {
      this.log?.error({ err: error, eventId: row.id }, 'automation event delivery failed; it remains queued')
      const backoff = Math.min(30_000, 1_000 * 2 ** Math.min(row.attempts, 5))
      await withControlPlane(this.db, (tx) =>
        tx
          .update(automationEvents)
          .set({
            status: 'pending',
            availableAt: new Date(Date.now() + backoff),
            leasedAt: null,
            leaseId: null,
          })
          .where(and(eq(automationEvents.id, row.id), eq(automationEvents.leaseId, row.leaseId ?? ''))),
      )
    }
  }

  async evaluate(
    trigger: Principal,
    event: AutomationEvent,
    subjectId: string,
    eventId: string | null = null,
  ): Promise<EvaluationSummary> {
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
      const prior = eventId
        ? await tx
            .select({ ruleId: automationRuns.ruleId, outcome: automationRuns.outcome, detail: automationRuns.detail })
            .from(automationRuns)
            .where(and(eq(automationRuns.orgId, trigger.orgId), eq(automationRuns.eventId, eventId)))
        : []
      return {
        rules,
        authors,
        prior,
        on: await automationEnabled(tx, trigger.orgId),
        payload: await loadPayload(tx, event, subjectId),
      }
    })
    if (!setup || !setup.payload) return { evaluated: 0, outcomes: [] }

    const outcomes: EvaluationSummary['outcomes'] = []
    for (const rule of setup.rules) {
      const previous = setup.prior.find((run) => run.ruleId === rule.id)
      if (previous) {
        outcomes.push({ ruleId: rule.id, outcome: previous.outcome, detail: previous.detail ?? '' })
        continue
      }
      const conditions = (Array.isArray(rule.conditions) ? rule.conditions : []) as AutomationCondition[]
      if (!ruleMatches(conditions, setup.payload)) continue
      const authorId = setup.authors.get(rule.id) ?? null
      if (!authorId) {
        /* Recorded under the trigger's own identity, since no author can be. */
        const recorder = { ...trigger, scope: 'all' as const }
        const detail = 'The rule’s author no longer holds aiadmin in this organization, so the rule did not run.'
        await withTenant(this.db, recorder, (tx) => recordRun(tx, recorder, rule, event, subjectId, 'skipped', detail, eventId))
        outcomes.push({ ruleId: rule.id, outcome: 'skipped', detail })
        continue
      }
      const actor = automationPrincipal(trigger, rule, authorId, setup.payload)
      /* One transaction per rule: a failing rule rolls back only its own
       * action, and its failure is still recorded in a second transaction. The
       * unique event/rule run also rolls back a duplicate action on retry. */
      try {
        const result = await withTenant(this.db, actor, async (tx) => {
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
        if (isDuplicateRun(error)) {
          outcomes.push({ ruleId: rule.id, outcome: 'skipped', detail: 'This event and rule were already delivered.' })
          continue
        }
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
