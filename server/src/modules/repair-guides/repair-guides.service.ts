/** Repair guide rules: writing a guide, and ticking its steps on a job card.
 *
 *  A step keeps its key for as long as it is on the guide, so rewording one or
 *  moving it up the list does not make it another step. A tick is stored with
 *  the words it was made on, and counts only while the step still says that
 *  (`tickFor` in the contract, which the screen uses too).
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route), which has already checked the `jobcards` grant. */
import { ulid } from 'ulid'
import {
  canFollowGuide,
  doneSteps,
  jobStage,
  sameStepWords,
  type JobGuideList,
  type JobGuideProgress,
  type JobGuideTickWrite,
  type JobStage,
  type RepairGuide,
  type RepairGuideStep,
  type RepairGuideUpdate,
  type RepairGuideUse,
  type RepairGuideWrite,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { nextDocumentCode } from '../../db/document-sequences'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { notFound, ruleViolated, versionConflict } from '../../http/errors'
import { loadJob, type JobRow } from '../workshop/workshop.service'
import * as repo from './repair-guides.repository'
import type { GuideRow } from './repair-guides.repository'

type Meta = Partial<RequestMeta>

const OPEN_STAGES = jobStage.options.filter(canFollowGuide)

/** How many of the open cards last ticked are looked through for the one a
 *  guide is in use on. Counted in cards, so none is ever read half. */
const RECENT_CARDS = 50

const GUIDE_CHANGED = {
  en: 'This guide changed since you opened it. Load it again.',
  ar: 'تغيّر هذا الدليل منذ أن فتحته. أعد تحميله.',
}
const STEP_CHANGED = {
  en: 'This step changed since you opened the guide. Read it again before you tick it.',
  ar: 'تغيّرت هذه الخطوة منذ أن فتحت الدليل. اقرأها مجدداً قبل التأشير عليها.',
}
const CARD_CLOSED = {
  en: 'The repair on this job card is finished, so its guide steps can no longer change.',
  ar: 'انتهى الإصلاح في بطاقة العمل هذه، فلا يمكن تغيير خطوات دليلها.',
}

async function loadGuide(tx: Tx, id: string, forUpdate = false): Promise<GuideRow> {
  const row = await repo.findGuide(tx, id, forUpdate)
  if (!row) throw notFound('Repair guide')
  return row
}

/** The card a guide is being followed on now: the last one ticked that still
 *  has a step to do. */
async function inUse(tx: Tx, guide: GuideRow): Promise<RepairGuideUse | null> {
  if (guide.stepItems.length === 0) return null
  const recent = await repo.listTicksOnCards(tx, guide.id, OPEN_STAGES, RECENT_CARDS)
  const latest = recent.find((tick, index) => {
    if (recent.findIndex((other) => other.jobCardId === tick.jobCardId) !== index) return false
    const onCard = recent.filter((other) => other.jobCardId === tick.jobCardId)
    return doneSteps(guide.stepItems, onCard) < guide.stepItems.length
  })
  return latest
    ? { jobCardId: latest.jobCardId, jobCode: latest.jobCode, byName: latest.byName, at: latest.at.toISOString() }
    : null
}

async function present(tx: Tx, row: GuideRow): Promise<RepairGuide> {
  return {
    id: row.id,
    code: row.code,
    version: row.version,
    title: row.title,
    titleAr: row.titleAr,
    category: row.category,
    vehicle: row.make,
    minutes: row.mins,
    torque: row.torque,
    torqueAr: row.torqueAr,
    bulletin: row.tsb,
    warning: row.warning,
    warningAr: row.warningAr,
    steps: row.stepItems,
    stepCount: row.steps,
    values: row.valueRows,
    tools: row.tools,
    toolsAr: row.toolsAr,
    partNumber: row.partNumber,
    inUse: await inUse(tx, row),
  }
}

export async function readGuide(tx: Tx, id: string): Promise<RepairGuide> {
  return present(tx, await loadGuide(tx, id))
}

/** Keeps the key of a step the guide already has, once; names any other. */
function keyed(steps: RepairGuideWrite['steps'], existing: readonly RepairGuideStep[]): RepairGuideStep[] {
  const free = new Set(existing.map((step) => step.key))
  return steps.map(({ key, text, textAr }) => ({ key: key && free.delete(key) ? key : ulid(), text, textAr }))
}

/** A guide with steps counts them. One that never had step text keeps the
 *  count it was imported with; one whose steps were removed has none. */
function countOf(steps: readonly RepairGuideStep[], before?: GuideRow): number | null {
  if (steps.length > 0) return steps.length
  return before && before.stepItems.length === 0 ? before.steps : null
}

function columnsOf(input: RepairGuideWrite, before?: GuideRow) {
  const stepItems = keyed(input.steps, before?.stepItems ?? [])
  return {
    title: input.title,
    titleAr: input.titleAr,
    category: input.category,
    make: input.vehicle,
    mins: input.minutes,
    torque: input.torque,
    torqueAr: input.torqueAr,
    tsb: input.bulletin,
    warning: input.warning,
    warningAr: input.warningAr,
    stepItems,
    steps: countOf(stepItems, before),
    valueRows: input.values,
    tools: input.tools,
    toolsAr: input.toolsAr,
    partNumber: input.partNumber,
  }
}

type GuideColumns = ReturnType<typeof columnsOf>
const contentOf = (row: GuideRow): GuideColumns => ({
  title: row.title,
  titleAr: row.titleAr,
  category: row.category,
  make: row.make,
  mins: row.mins,
  torque: row.torque,
  torqueAr: row.torqueAr,
  tsb: row.tsb,
  warning: row.warning,
  warningAr: row.warningAr,
  stepItems: row.stepItems,
  steps: row.steps,
  valueRows: row.valueRows,
  tools: row.tools,
  toolsAr: row.toolsAr,
  partNumber: row.partNumber,
})

/** A new guide belongs to the whole organization, whichever branch wrote it. */
export async function createGuide(
  tx: Tx,
  principal: Principal,
  input: RepairGuideWrite,
  meta: Meta = {},
): Promise<RepairGuide> {
  const row = await repo.insertGuide(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: null,
    code: await nextDocumentCode(tx, 'RG', { yearly: false }),
    ...columnsOf(input),
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'kb_procedure',
    entityId: row.id,
    after: { code: row.code, ...contentOf(row) },
    ...meta,
  })
  return present(tx, row)
}

export async function reviseGuide(
  tx: Tx,
  principal: Principal,
  id: string,
  { expectedVersion, ...input }: RepairGuideUpdate,
  meta: Meta = {},
): Promise<RepairGuide> {
  const before = await loadGuide(tx, id, true)
  if (before.version !== expectedVersion) throw versionConflict(GUIDE_CHANGED.en, GUIDE_CHANGED)
  const after = await repo.updateGuide(tx, before.id, { ...columnsOf(input, before), updatedBy: principal.userId })
  if (!after) throw notFound('Repair guide')
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'kb_procedure',
    entityId: after.id,
    before: contentOf(before),
    after: contentOf(after),
    ...meta,
  })
  return present(tx, after)
}

async function progressOf(tx: Tx, job: JobRow, guideId: string): Promise<JobGuideProgress> {
  const ticks = await repo.listTicks(tx, job.id, guideId)
  return {
    jobCardId: job.id,
    jobCode: job.code,
    guideId,
    open: job.status !== 'cancelled' && canFollowGuide(job.stage as JobStage),
    ticks: ticks.map(({ key, text, textAr, byName, at }) => ({ key, text, textAr, byName, at: at.toISOString() })),
  }
}

export async function readProgress(tx: Tx, jobRef: string, guideId: string): Promise<JobGuideProgress> {
  const job = await loadJob(tx, jobRef)
  const guide = await loadGuide(tx, guideId)
  return progressOf(tx, job, guide.id)
}

/** The guides followed on a card, in the order they were started. */
export async function listGuidesOnCard(tx: Tx, jobRef: string): Promise<JobGuideList> {
  const job = await loadJob(tx, jobRef)
  const ticks = await repo.listGuideTicksOnCard(tx, job.id)
  const guides = new Map(ticks.map((tick) => [tick.guide.id, tick.guide]))
  return {
    jobCardId: job.id,
    rows: [...guides.values()].map((guide) => ({
      guideId: guide.id,
      code: guide.code,
      title: guide.title,
      titleAr: guide.titleAr,
      done: doneSteps(guide.stepItems, ticks.filter((tick) => tick.guide.id === guide.id)),
      total: guide.stepItems.length,
    })),
  }
}

/** Ticks a step on a card, or takes the tick back. The card is locked first,
 *  so two people on one car cannot both tick a step, and the stage cannot move
 *  under them. */
export async function tickStep(
  tx: Tx,
  principal: Principal,
  jobRef: string,
  guideId: string,
  stepKey: string,
  input: JobGuideTickWrite,
  meta: Meta = {},
): Promise<JobGuideProgress> {
  const job = await loadJob(tx, jobRef, { forUpdate: true })
  const guide = await loadGuide(tx, guideId)
  if (job.status === 'cancelled' || !canFollowGuide(job.stage as JobStage)) throw ruleViolated(CARD_CLOSED.en, 'stage', CARD_CLOSED)

  const live = (await repo.listTicks(tx, job.id, guide.id)).find((tick) => tick.key === stepKey)
  if (input.done) {
    const step = guide.stepItems.find((item) => item.key === stepKey)
    if (!step || !sameStepWords(step, input)) throw versionConflict(STEP_CHANGED.en, STEP_CHANGED)
    if (live && sameStepWords(live, step)) return progressOf(tx, job, guide.id)
    if (live) await repo.retireTick(tx, live.id, principal.userId)
    await repo.insertTick(tx, {
      id: ulid(),
      orgId: principal.orgId,
      branchId: job.branchId,
      jobCardId: job.id,
      procedureId: guide.id,
      stepKey: step.key,
      stepText: step.text,
      stepTextAr: step.textAr,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
  } else {
    if (!live) return progressOf(tx, job, guide.id)
    await repo.retireTick(tx, live.id, principal.userId)
  }

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'job_card',
    entityId: job.id,
    after: { repairGuide: guide.code, step: input.done ? input.text : live?.text, done: input.done },
    ...meta,
  })
  return progressOf(tx, job, guide.id)
}
