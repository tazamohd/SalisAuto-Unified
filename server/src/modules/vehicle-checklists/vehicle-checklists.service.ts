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
  CHECKLIST_HINT_MIN_ANSWERS,
  CHECKLIST_HINT_MIN_PERCENT,
  checklistAnswerConflict,
  checklistPointGaps,
  mergeChecklistAnswers,
  tallyChecklist,
  type ChecklistAnswer,
  type ChecklistGap,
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
import type { MediaStore } from '../../storage/media'
import * as repo from './vehicle-checklists.repository'
import type { ChecklistPhotoRow, ChecklistRow } from './vehicle-checklists.repository'

export type { ChecklistPhotoRow, ChecklistRow } from './vehicle-checklists.repository'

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

/** Every answer must be to a point on this checklist, and carry only what that
 *  point asks for. */
function refuseMisfitAnswers(items: readonly ChecklistTemplateItem[], answers: readonly ChecklistAnswer[]): void {
  const byKey = new Map(items.map((item) => [item.key, item]))
  for (const answer of answers) {
    const item = byKey.get(answer.key)
    if (!item) throw badRequest(`"${answer.key}" is not a point on this checklist.`, 'answers')
    const conflict = checklistAnswerConflict(item, answer)
    if (conflict) {
      throw badRequest(`"${answer.key}" takes no ${conflict === 'text' ? 'text' : 'reading'} with this answer.`, 'answers')
    }
  }
}

const GAP_WORDS: Record<Exclude<ChecklistGap, 'answer'>, string> = {
  reading: 'a reading',
  text: 'its text',
  photo: 'its required photo',
}

function outcome(
  items: readonly ChecklistTemplateItem[],
  answers: readonly ChecklistAnswer[],
  complete: boolean,
  photographed: ReadonlySet<string>,
) {
  const tally = tallyChecklist(items, answers)
  if (complete && tally.unanswered > 0) {
    throw ruleViolated(
      `${tally.unanswered} point${tally.unanswered === 1 ? ' is' : 's are'} still unanswered; a checklist is completed only when every point has a result.`,
      'answers',
    )
  }
  if (complete) {
    const byKey = new Map(answers.map((answer) => [answer.key, answer]))
    for (const item of items) {
      const [gap] = checklistPointGaps(item, byKey.get(item.key), photographed.has(item.key))
      if (gap && gap !== 'answer') {
        throw ruleViolated(`"${item.label}" still needs ${GAP_WORDS[gap]} before this checklist can be completed.`, 'answers')
      }
    }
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

  refuseMisfitAnswers(items, body.answers)
  const answers = mergeChecklistAnswers(items, [], body.answers)
  const complete = body.complete === true
  /* Nothing can have been photographed yet: photos are added to a checklist
   * that exists. A template that requires one cannot start completed. */
  const tally = outcome(items, answers, complete, new Set())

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
    attentionCount: tally.attention,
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
  refuseMisfitAnswers(items, body.answers)
  const answers = mergeChecklistAnswers(items, before.answers as ChecklistAnswer[], body.answers)
  const complete = body.complete === true
  const tally = outcome(items, answers, complete, complete ? await repo.photographedKeys(tx, before.orgId, before.id) : new Set())

  const after = await repo.updateChecklistAtVersion(tx, before.id, before.version, {
    answers,
    passCount: tally.pass,
    attentionCount: tally.attention,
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

/* ──────────────────────────────────────────────────────────────── photos */

/** Store a photo of one point. The checklist is locked first, so a photo can
 *  neither land on a checklist that is being completed nor be missed by the
 *  completion's own count of photographed points. */
export async function addPhoto(
  tx: Tx,
  principal: Principal,
  mediaStore: MediaStore,
  id: string,
  photo: { itemKey: string; mimeType: string; bytes: Buffer },
  meta: AuditMeta = {},
): Promise<ChecklistPhotoRow> {
  const checklist = await repo.lockLiveChecklist(tx, id)
  if (!checklist) throw notFound('Vehicle checklist')
  if (checklist.status === 'completed') {
    throw ruleViolated('This checklist is completed; its answers are the record.', 'status')
  }
  const item = (checklist.items as ChecklistTemplateItem[]).find((point) => point.key === photo.itemKey)
  if (!item) throw badRequest('That is not a point on this checklist.', 'item')
  const { storageKey, sizeBytes } = await mediaStore.save({
    orgId: principal.orgId,
    mimeType: photo.mimeType,
    bytes: photo.bytes,
  })
  const row = await repo.insertChecklistPhoto(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: checklist.branchId,
    purpose: 'checklist',
    vehicleChecklistId: checklist.id,
    checklistItemKey: item.key,
    jobCardId: checklist.jobCardId,
    caption: item.label,
    storageKey,
    mimeType: photo.mimeType,
    sizeBytes,
    uploadedBy: principal.userId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Workshop photo')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'workshop_photo',
    entityId: row.id,
    after: row,
    ...meta,
  })
  return row
}

/* ────────────────────────────────────────────────────────────── summary */

/** Each used template: how many checklists were started from it, and the point
 *  most often answered "not applicable", when that is often enough to mention. */
async function templateUsage(tx: Tx) {
  const used = await repo.checklistsByTemplate(tx)
  const skips = await repo.pointSkips(tx)
  return used.map((row) => {
    const [most] = skips
      .filter(
        (point) =>
          point.template_id === row.template_id &&
          point.answered >= CHECKLIST_HINT_MIN_ANSWERS &&
          point.skipped * 100 >= point.answered * CHECKLIST_HINT_MIN_PERCENT,
      )
      .sort((a, b) => b.skipped / b.answered - a.skipped / a.answered || a.key.localeCompare(b.key))
    return {
      templateId: row.template_id,
      checklists: num(row.checklists),
      mostSkipped: most ? { key: most.key, skipped: num(most.skipped), answered: num(most.answered) } : null,
    }
  })
}

/** Counted over every checklist in scope (§A10), not a page of them. */
export async function summary(tx: Tx) {
  const totals = await repo.checklistTotals(tx)
  const templates = await repo.templateTotals(tx)
  return {
    checklists: num(totals?.total),
    completed: num(totals?.completed),
    inProgress: num(totals?.in_progress),
    completedClean: num(totals?.clean),
    /* Clean, attention only and with failures add up to `completed`. */
    completedWithAttention: num(totals?.with_attention),
    completedWithFailures: num(totals?.with_failures),
    failedItems: num(totals?.failed_items),
    templates: num(templates?.total),
    activeTemplates: num(templates?.active),
    byTemplate: await templateUsage(tx),
  }
}
