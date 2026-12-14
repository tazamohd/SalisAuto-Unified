/** Vehicle checklist rules: starting a checklist from a template, recording
 *  its answers (and completing it), and the checklist summary.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `vehicle-checklists.repository.ts`; the `jobcards` grant is checked by the
 *  route. The "why" — points copied from the template, a completed checklist
 *  answering every point — is written at the top of
 *  `routes/workshop-ops/vehicle-checklists.ts`.
 */
import { ulid } from 'ulid'
import {
  mergeChecklistAnswers,
  tallyChecklist,
  type ChecklistAnswer,
  type ChecklistTemplateItem,
  type VehicleChecklistAnswerBody,
  type VehicleChecklistCreate,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, notFound, ruleViolated } from '../../http/errors'
import { findOne } from '../../query'
import { collectionByKey } from '../../registry'
import * as repo from './vehicle-checklists.repository'
import type { ChecklistRow } from './vehicle-checklists.repository'

export type { ChecklistRow } from './vehicle-checklists.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

function jobsDef() {
  const found = collectionByKey('jobs')
  if (!found) throw new Error('collection "jobs" is not registered')
  return found
}

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

function refuseUnknownKeys(items: readonly ChecklistTemplateItem[], answers: readonly ChecklistAnswer[]): void {
  const keys = new Set(items.map((item) => item.key))
  const unknown = answers.find((answer) => !keys.has(answer.key))
  if (unknown) throw badRequest(`"${unknown.key}" is not a point on this checklist.`, 'answers')
}

function outcome(items: readonly ChecklistTemplateItem[], answers: readonly ChecklistAnswer[], complete: boolean) {
  const tally = tallyChecklist(items, answers)
  if (complete && tally.unanswered > 0) {
    throw ruleViolated(
      `${tally.unanswered} point${tally.unanswered === 1 ? ' is' : 's are'} still unanswered; a checklist is completed only when every point has a result.`,
      'answers',
    )
  }
  return tally
}

/* ───────────────────────────────────────────────────────────────── start */

/** The template's points are copied onto the checklist here, so editing the
 *  template later never rewrites a checklist that was already walked. */
export async function start(
  tx: Tx,
  principal: Principal,
  body: VehicleChecklistCreate,
  meta: AuditMeta = {},
): Promise<ChecklistRow> {
  const template = await repo.findLiveTemplate(tx, body.templateId)
  if (!template) throw notFound('Checklist template')
  if (!template.active) throw ruleViolated('This checklist template is retired.', 'templateId')
  const items = template.items as ChecklistTemplateItem[]

  /* The subject, resolved under the caller's RLS: a job card or vehicle
   * they cannot see is a 404 here, not a foreign-key error later. */
  let jobCardId: string | null = null
  let vehicleId: string | null = body.vehicleId ?? null
  let vehicleLabel = ''
  let branchId = principal.branchId
  if (body.jobCardId) {
    const job = await findOne(tx, jobsDef(), body.jobCardId)
    jobCardId = String(job.id)
    vehicleId = vehicleId ?? ((job.vehicleId as string | null) ?? null)
    vehicleLabel = String(job.vehicleLabel ?? '')
    branchId = (job.branchId as string | null) ?? branchId
  }
  if (vehicleId) {
    const vehicle = await repo.findLiveVehicle(tx, vehicleId)
    if (!vehicle) throw notFound('Vehicle')
    vehicleLabel = vehicleLabel || `${vehicle.makeModel} · ${vehicle.plate}`
  }

  refuseUnknownKeys(items, body.answers)
  const answers = mergeChecklistAnswers(items, [], body.answers)
  const complete = body.complete === true
  const tally = outcome(items, answers, complete)

  const row = await repo.insertChecklist(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId,
    templateId: template.id,
    templateName: template.name,
    jobCardId,
    vehicleId,
    vehicleLabel,
    items,
    answers,
    status: complete ? 'completed' : 'in_progress',
    passCount: tally.pass,
    failCount: tally.fail,
    naCount: tally.na,
    completedAt: complete ? new Date() : null,
    completedBy: complete ? principal.userId : null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Vehicle checklist')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'vehicle_checklist',
    entityId: row.id,
    after: row,
    ...meta,
  })
  return row
}

/* ─────────────────────────────────────────────────────────────── answers */

/** A completed checklist is the record and takes no more answers. */
export async function recordAnswers(
  tx: Tx,
  principal: Principal,
  id: string,
  body: VehicleChecklistAnswerBody,
  meta: AuditMeta = {},
): Promise<ChecklistRow> {
  const before = await repo.lockLiveChecklist(tx, id)
  if (!before) throw notFound('Vehicle checklist')
  if (before.status === 'completed') {
    throw ruleViolated('This checklist is completed; its answers are the record.', 'status')
  }
  const items = before.items as ChecklistTemplateItem[]
  refuseUnknownKeys(items, body.answers)
  const answers = mergeChecklistAnswers(items, before.answers as ChecklistAnswer[], body.answers)
  const complete = body.complete === true
  const tally = outcome(items, answers, complete)

  const after = await repo.updateChecklistAtVersion(tx, before.id, before.version, {
    answers,
    passCount: tally.pass,
    failCount: tally.fail,
    naCount: tally.na,
    status: complete ? 'completed' : 'in_progress',
    completedAt: complete ? new Date() : null,
    completedBy: complete ? principal.userId : null,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This checklist changed since you loaded it.')
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'vehicle_checklist',
    entityId: after.id,
    before: { answers: before.answers, status: before.status },
    after: { answers: after.answers, status: after.status },
    reason: complete ? 'checklist completed' : 'answers recorded',
    ...meta,
  })
  return after
}

/* ────────────────────────────────────────────────────────────── summary */

/** Counted over every checklist in scope (§A10), not a page of them. */
export async function summary(tx: Tx) {
  const totals = await repo.checklistTotals(tx)
  const templates = await repo.templateTotals(tx)
  return {
    checklists: num(totals?.total),
    completed: num(totals?.completed),
    inProgress: num(totals?.in_progress),
    completedClean: num(totals?.clean),
    completedWithFailures: num(totals?.with_failures),
    failedItems: num(totals?.failed_items),
    templates: num(templates?.total),
    activeTemplates: num(templates?.active),
  }
}
