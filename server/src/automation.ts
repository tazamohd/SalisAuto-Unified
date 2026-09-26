/** The automation engine (BLK-013 wave 2, pack AI).
 *
 *  A write path that raises one of `AUTOMATION_TRIGGERS` calls
 *  `raiseAutomationEvent` inside its own transaction, after its own write and
 *  audit. The engine reads the organization's *enabled* rules for that
 *  trigger, evaluates each rule's conditions against the event's fields with
 *  the contract's pure `evaluateAutomationConditions`, and for each rule that
 *  matches performs its actions and records one `automation_runs` row.
 *
 *  Three properties matter, and the tests hold each:
 *
 *  1. **A rule never breaks the write that triggered it.** Each matched rule's
 *     actions run inside a savepoint. If any action fails, the savepoint rolls
 *     back — none of that rule's actions survive, so a run is all or nothing —
 *     and the run is recorded as `failed` with the reason; the job card, the
 *     customer, the invoice that raised the event is committed as normal.
 *  2. **Actions are only things this system really does**: a CRM task, a
 *     notification. Both land in tables other screens already read.
 *  3. **Nothing the rule's author did not write is invented.** Templates are
 *     `{{field}}` substitution only. A task's due date exists only when the
 *     rule sets `dueInDays`.
 *
 *  Scope: the engine runs under the triggering principal's RLS context, so a
 *  rule fires for events raised by staff. An event raised by a portal
 *  principal (a customer booking an appointment) fires nothing: `r_self` and
 *  `r_external` deny those scopes the rule table, and the engine says so by
 *  returning early rather than relying on an empty read.
 */
import { and, asc, eq, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  automationAction,
  automationCondition,
  automationDefinitionIssues,
  evaluateAutomationConditions,
  renderAutomationTemplate,
  type AutomationAction,
  type AutomationEventFields,
  type AutomationTrigger,
} from '@salis/contract'
import { z } from 'zod'
import { automationRules, automationRuns, crmTasks, notifications } from './db/schema'
import type { Principal, Tx } from './db/tenant'

export interface AutomationEvent {
  trigger: AutomationTrigger
  /** The record the event is about, as a person would name it (a job code). */
  ref: string | null
  fields: AutomationEventFields
}

export interface ActionResult {
  type: AutomationAction['type']
  /** The row the action created. */
  recordId: string
  /** `crm/tasks` or `notifications` — where the row can be found. */
  collection: string
}

const storedDefinition = z.object({
  conditions: z.array(automationCondition),
  actions: z.array(automationAction).min(1),
})

function addDaysIso(days: number): string {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

async function perform(
  tx: Tx,
  principal: Principal,
  event: AutomationEvent,
  action: AutomationAction,
): Promise<ActionResult> {
  if (action.type === 'create_crm_task') {
    const id = ulid()
    await tx.insert(crmTasks).values({
      id,
      orgId: principal.orgId,
      branchId: principal.branchId,
      title: clip(renderAutomationTemplate(action.title, event.fields), 300),
      assignedTo: action.assignedTo ?? null,
      dueDate: action.dueInDays == null ? null : addDaysIso(action.dueInDays),
      priority: action.priority,
      status: 'todo',
      type: 'automation',
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    return { type: action.type, recordId: id, collection: 'crm/tasks' }
  }
  const id = ulid()
  await tx.insert(notifications).values({
    id,
    orgId: principal.orgId,
    branchId: principal.branchId,
    category: action.category,
    severity: action.severity,
    title: clip(renderAutomationTemplate(action.title, event.fields), 200),
    message: renderAutomationTemplate(action.message, event.fields),
    link: event.ref,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  return { type: action.type, recordId: id, collection: 'notifications' }
}

/** Evaluates and runs every enabled rule for `event`. Returns the runs it
 *  recorded (for tests and callers that want to report them). */
export async function raiseAutomationEvent(
  tx: Tx,
  principal: Principal,
  event: AutomationEvent,
): Promise<{ ruleId: string; status: 'succeeded' | 'failed' }[]> {
  if (principal.scope === 'self' || principal.scope === 'external') return []

  const rules = await tx
    .select()
    .from(automationRules)
    .where(
      and(
        eq(automationRules.trigger, event.trigger),
        eq(automationRules.status, 'enabled'),
        isNull(automationRules.deletedAt),
      ),
    )
    .orderBy(asc(automationRules.createdAt))

  const recorded: { ruleId: string; status: 'succeeded' | 'failed' }[] = []
  for (const rule of rules) {
    /* The stored definition was validated on write; it is re-checked here
     * because a run acts on it, and a definition that no longer fits the
     * catalog must fail visibly rather than half-run. */
    const parsed = storedDefinition.safeParse({ conditions: rule.conditions, actions: rule.actions })
    const issues = parsed.success
      ? automationDefinitionIssues(rule.trigger, parsed.data.conditions, parsed.data.actions)
      : [{ path: [], message: parsed.error.issues[0]?.message ?? 'invalid definition' }]

    if (!parsed.success || issues.length > 0) {
      await recordRun(tx, principal, rule, event, 'failed', [], `The rule's stored definition is invalid: ${issues[0]?.message}`)
      recorded.push({ ruleId: rule.id, status: 'failed' })
      continue
    }
    if (!evaluateAutomationConditions(parsed.data.conditions, event.fields)) continue

    try {
      const results = await tx.transaction(async (sp) => {
        const done: ActionResult[] = []
        for (const action of parsed.data.actions) done.push(await perform(sp as unknown as Tx, principal, event, action))
        return done
      })
      await recordRun(tx, principal, rule, event, 'succeeded', results, null)
      recorded.push({ ruleId: rule.id, status: 'succeeded' })
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause)
      await recordRun(tx, principal, rule, event, 'failed', [], clip(message, 500))
      recorded.push({ ruleId: rule.id, status: 'failed' })
    }
  }
  return recorded
}

async function recordRun(
  tx: Tx,
  principal: Principal,
  rule: typeof automationRules.$inferSelect,
  event: AutomationEvent,
  status: 'succeeded' | 'failed',
  results: ActionResult[],
  error: string | null,
): Promise<void> {
  await tx.insert(automationRuns).values({
    id: ulid(),
    orgId: principal.orgId,
    branchId: principal.branchId,
    ruleId: rule.id,
    ruleCode: rule.code,
    ruleName: rule.name,
    trigger: event.trigger,
    eventRef: event.ref,
    eventFields: event.fields as Record<string, unknown>,
    status,
    results,
    error,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
}

/** The event a generic-router create raises, when the collection raises one. */
export function eventForCreate(collectionKey: string, row: Record<string, unknown>): AutomationEvent | null {
  const s = (v: unknown) => (v === null || v === undefined ? null : String(v))
  switch (collectionKey) {
    case 'jobs':
      return jobCreatedEvent(row)
    case 'customers':
      return {
        trigger: 'customer.created',
        ref: s(row.name),
        fields: { name: s(row.name), type: s(row.type), phone: s(row.phone) },
      }
    case 'appointments':
      return {
        trigger: 'appointment.created',
        ref: s(row.plate),
        fields: {
          customerName: s(row.customerName),
          plate: s(row.plate),
          serviceLabel: s(row.serviceLabel),
          bay: s(row.bay),
          scheduledDate: row.scheduledDate instanceof Date ? row.scheduledDate.toISOString().slice(0, 10) : s(row.scheduledDate),
        },
      }
    default:
      return null
  }
}

export function jobCreatedEvent(row: Record<string, unknown>): AutomationEvent {
  const s = (v: unknown) => (v === null || v === undefined ? null : String(v))
  return {
    trigger: 'job.created',
    ref: s(row.code),
    fields: {
      code: s(row.code),
      service: s(row.service),
      priority: s(row.priority),
      customerName: s(row.customerName),
      vehicleLabel: s(row.vehicleLabel),
    },
  }
}
