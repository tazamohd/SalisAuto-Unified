/** QC rounds (job core C2; HANDOFF §4 rules 4–5, D-220).
 *
 *  A round checks all six standard items, every time. It passes only at six
 *  out of six. A failed round flags rework: its rework lines (never billable,
 *  never a payer decision) join the job's newest live version, and the card
 *  goes back to repair under the system principal, through the same gate a
 *  person's move runs. The next round, once the card is back at QC, re-checks
 *  all six — a fail never narrows the next round to the failed items. */
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  QC_ITEM_KEYS,
  type QcItemKey,
  type QcItemResult,
  type QcRound,
  type QcRoundBody,
} from '@salis/contract'
import { legacyKindFor, qcRoundPassed } from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import { estimateLines, qcRoundItems, qcRounds } from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'
import { ruleViolated } from '../../http/errors'
import type { RequestMeta } from '../../http/context'
import { autoAdvanceJob } from '../../modules/stage-gates/stage-gates.service'
import type { JobRow } from './payer-strategy'
import { reworkTargetVersion } from './versions'

type RoundRow = typeof qcRounds.$inferSelect

async function presentRounds(tx: Tx, rows: RoundRow[]): Promise<QcRound[]> {
  if (rows.length === 0) return []
  const items = await tx
    .select()
    .from(qcRoundItems)
    .where(and(inArray(qcRoundItems.roundId, rows.map((r) => r.id)), isNull(qcRoundItems.deletedAt)))
  return rows.map((row) => {
    const own = items.filter((i) => i.roundId === row.id)
    const results = Object.fromEntries(
      QC_ITEM_KEYS.flatMap((key) => {
        const item = own.find((i) => i.itemKey === key)
        return item ? [[key, { pass: item.pass, reason: item.reason ?? null } satisfies QcItemResult]] : []
      }),
    ) as Record<QcItemKey, QcItemResult>
    return {
      id: row.id,
      jobCardId: row.jobCardId,
      roundNo: row.roundNo,
      items: results,
      passed: row.passed,
      recordedBy: row.recordedBy,
      recordedAt: new Date(row.recordedAt).toISOString(),
    }
  })
}

export async function listQcRounds(tx: Tx, jobCardId: string): Promise<QcRound[]> {
  const rows = await tx
    .select()
    .from(qcRounds)
    .where(and(eq(qcRounds.jobCardId, jobCardId), isNull(qcRounds.deletedAt)))
    .orderBy(asc(qcRounds.roundNo))
  return presentRounds(tx, rows)
}

export async function latestQcRound(tx: Tx, jobCardId: string): Promise<RoundRow | null> {
  const [row] = await tx
    .select()
    .from(qcRounds)
    .where(and(eq(qcRounds.jobCardId, jobCardId), isNull(qcRounds.deletedAt)))
    .orderBy(desc(qcRounds.roundNo))
    .limit(1)
  return row ?? null
}

export interface QcRoundOutcome {
  round: QcRound
  reworkRequired: boolean
  reworkLineIds: string[]
  /** The stage the card is at after the round (`repair` after a fail). */
  stage: string
}

export async function submitQcRound(
  tx: Tx,
  principal: Principal,
  job: JobRow,
  body: QcRoundBody,
  meta: Partial<RequestMeta>,
): Promise<QcRoundOutcome> {
  if (job.stage !== 'qc') {
    throw ruleViolated(`Job card ${job.code} is at ${job.stage}; a QC round is recorded at quality check.`, 'stage')
  }
  const items = Object.fromEntries(body.items.map((i) => [i.key, i])) as Record<QcItemKey, QcRoundBody['items'][number]>
  const passed = qcRoundPassed(items)
  const previous = await latestQcRound(tx, job.id)
  const roundNo = (previous?.roundNo ?? 0) + 1
  const roundId = ulid()

  const [inserted] = await tx.insert(qcRounds).values({
    id: roundId,
    orgId: job.orgId,
    branchId: job.branchId,
    jobCardId: job.id,
    roundNo,
    passed,
    recordedBy: principal.userId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  }).returning()
  await tx.insert(qcRoundItems).values(
    QC_ITEM_KEYS.map((key) => ({
      id: ulid(),
      orgId: job.orgId,
      branchId: job.branchId,
      roundId,
      itemKey: key,
      pass: items[key].pass,
      reason: items[key].reason && items[key].reason.length > 0 ? items[key].reason : null,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })),
  )

  const reworkLineIds: string[] = []
  if (!passed && body.rework && body.rework.length > 0) {
    const target = await reworkTargetVersion(tx, job.id)
    if (!target) {
      throw ruleViolated('Rework lines join the job card’s estimate version, and this card has none.', 'rework')
    }
    const [maxSort] = await tx
      .select({ n: sql<number>`coalesce(max(${estimateLines.sort}), -1)::int` })
      .from(estimateLines)
      .where(eq(estimateLines.estimateId, target.estimateId))
    const firstSort = Number(maxSort?.n ?? -1) + 1
    const rows = body.rework.map((line, index) => ({
      id: ulid(),
      orgId: target.orgId,
      branchId: target.branchId,
      estimateId: target.estimateId,
      versionId: target.id,
      description: line.description,
      descriptionAr: line.descriptionAr ?? null,
      kind: legacyKindFor(line.type),
      lineType: line.type,
      qty: line.qty,
      /* Rework is never billed: no price is recorded against it. */
      unitPriceHalalas: 0,
      isRework: true,
      sort: firstSort + index,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    }))
    await tx.insert(estimateLines).values(rows)
    reworkLineIds.push(...rows.map((r) => r.id))
  }

  const failed = QC_ITEM_KEYS.filter((key) => !items[key].pass)
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'job_card',
    entityId: job.id,
    after: {
      kind: 'qc_round',
      roundId,
      roundNo,
      passed,
      failed: failed.map((key) => ({ key, reason: items[key].reason ?? null })),
      reworkLineIds,
    },
    reason: passed ? null : failed.map((key) => `${key}: ${items[key].reason ?? ''}`).join('; '),
    ...meta,
  })

  let stage: string = job.stage
  if (!passed) {
    const moved = await autoAdvanceJob(tx, principal, job.id, 'qc', 'repair', `QC round ${roundNo} failed, rework`, meta)
    if (moved) stage = moved.after.stage
  }

  const [round] = await presentRounds(tx, [inserted!])
  return { round: round!, reworkRequired: !passed, reworkLineIds, stage }
}
