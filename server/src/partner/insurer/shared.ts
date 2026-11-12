/** What the insurer routes share: input parsing, the member's display name,
 *  the insurer's own settings, the claim row as the screens read it, and the
 *  one money rule (what the insurer pays).
 *
 *  Every read here runs inside `withPartner`, so RLS decides which workshops'
 *  rows exist. Nothing in this file widens that. */
import { and, eq, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import { VAT_RATE_BPS } from '@salis/contract/rules'
import type { z } from 'zod'
import {
  INSURER_DEFAULT_ESTIMATE_DECISION_HOURS,
  INSURER_DEFAULT_PAYMENT_TERMS_DAYS,
  INSURER_DEFAULT_SURVEY_HOURS,
  type InsurerClaimPhase,
  type InsurerClaimSummary,
  type InsurerLineVerdictInput,
  type InsurerReviewStatus,
  type InsurerSettings,
} from '@salis/contract'
import {
  insurerClaimReviews,
  insurerReviewEvents,
  insurerSettings,
  repairCases,
  users,
  partnerMembers,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { badRequest, ruleViolated } from '../../http/errors'
import type { PartnerContext } from '../context'

export const MODULE = 'partnerinsurer' as const
export const DAY_MS = 24 * 60 * 60 * 1000
export const HOUR_MS = 60 * 60 * 1000

export function parse<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
  }
  return parsed.data
}

/** VAT on an amount, half-up on the last halala. */
export function vatOf(exVatHalalas: number): number {
  return Math.round((exVatHalalas * VAT_RATE_BPS) / 10_000)
}

/** What the insurer pays the workshop: the approved amount, plus VAT on it,
 *  less the policy deductible the customer pays the workshop directly. */
export function payableOf(approvedHalalas: number, deductibleHalalas: number): number {
  return approvedHalalas + vatOf(approvedHalalas) - deductibleHalalas
}

export const OPEN_STATUSES: readonly InsurerReviewStatus[] = ['new', 'needs_info', 'survey']

/** The display name of a member of this partner, for rows the workshop will
 *  read ("decided by"). Falls back to the role's label when the user row has
 *  no name, so a row never carries an empty actor. */
export async function memberNameOf(tx: Tx, ctx: PartnerContext): Promise<string> {
  const [row] = await tx.select({ name: users.name }).from(users).where(eq(users.id, ctx.userId)).limit(1)
  return row?.name?.trim() || ctx.partnerName
}

/** An active member of this partner, or null. */
export async function activeMember(tx: Tx, memberId: string) {
  const [row] = await tx
    .select({ id: partnerMembers.id, role: partnerMembers.partnerRole, name: users.name, status: partnerMembers.status })
    .from(partnerMembers)
    .innerJoin(users, eq(users.id, partnerMembers.userId))
    .where(and(eq(partnerMembers.id, memberId), isNull(partnerMembers.deletedAt)))
    .limit(1)
  return row && row.status === 'active' ? row : null
}

const DEFAULT_SETTINGS: InsurerSettings = {
  estimateDecisionHours: INSURER_DEFAULT_ESTIMATE_DECISION_HOURS,
  surveyHours: INSURER_DEFAULT_SURVEY_HOURS,
  paymentTermsDays: INSURER_DEFAULT_PAYMENT_TERMS_DAYS,
}

/** The insurer's windows; the documented defaults until it saves its own. */
export async function settingsOf(tx: Tx, ctx: PartnerContext): Promise<InsurerSettings> {
  const [row] = await tx
    .select()
    .from(insurerSettings)
    .where(and(eq(insurerSettings.partnerOrgId, ctx.partnerOrgId), isNull(insurerSettings.deletedAt)))
    .limit(1)
  return row
    ? { estimateDecisionHours: row.estimateDecisionHours, surveyHours: row.surveyHours, paymentTermsDays: row.paymentTermsDays }
    : { ...DEFAULT_SETTINGS }
}

export async function recordEvent(
  tx: Tx,
  ctx: PartnerContext,
  review: { id: string; orgId: string },
  actorName: string,
  eventType: (typeof insurerReviewEvents.$inferInsert)['eventType'],
  extra: { note?: string | null; amountHalalas?: number | null } = {},
): Promise<void> {
  await tx.insert(insurerReviewEvents).values({
    id: ulid(),
    orgId: review.orgId,
    reviewId: review.id,
    insurerPartnerId: ctx.partnerOrgId,
    eventType,
    actorName,
    note: extra.note ?? null,
    amountHalalas: extra.amountHalalas ?? null,
    createdBy: ctx.userId,
    updatedBy: ctx.userId,
  })
}

export function phaseOf(status: string, stage: string): InsurerClaimPhase {
  if (status === 'rejected') return 'rejected'
  if (status !== 'approved') return 'review'
  return stage === 'settlement' || stage === 'closed' ? 'completed' : 'repair'
}

/** The start of the next calendar day in Riyadh (UTC+3, no daylight saving),
 *  as an instant: «تنتهي مهلتها اليوم» means before this. */
export function endOfRiyadhDay(now: Date): Date {
  const offset = 3 * HOUR_MS
  const local = new Date(now.getTime() + offset)
  const startOfLocalDay = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate())
  return new Date(startOfLocalDay + DAY_MS - offset)
}

export interface ClaimRow {
  review: typeof insurerClaimReviews.$inferSelect
  kase: typeof repairCases.$inferSelect
  workshopName: string | null
}

const REPEAT_WINDOW_MS = 60 * DAY_MS

/** Marks a claim when another claim on the same chassis, from the same
 *  insurer's list, was submitted within 60 days of it. A signal for a person
 *  to look at, never a verdict. */
export function repeatClaimIds(rows: readonly ClaimRow[]): Set<string> {
  const byVin = new Map<string, ClaimRow[]>()
  for (const row of rows) {
    const list = byVin.get(row.kase.vehicleVin) ?? []
    list.push(row)
    byVin.set(row.kase.vehicleVin, list)
  }
  const flagged = new Set<string>()
  for (const list of byVin.values()) {
    if (list.length < 2) continue
    list.sort((a, b) => a.review.submittedAt.getTime() - b.review.submittedAt.getTime())
    for (let i = 1; i < list.length; i += 1) {
      const gap = list[i]!.review.submittedAt.getTime() - list[i - 1]!.review.submittedAt.getTime()
      if (gap <= REPEAT_WINDOW_MS) {
        flagged.add(list[i]!.review.id)
        flagged.add(list[i - 1]!.review.id)
      }
    }
  }
  return flagged
}

export function summarise(
  row: ClaimRow,
  ctx: PartnerContext,
  settings: InsurerSettings,
  repeats: ReadonlySet<string>,
): InsurerClaimSummary {
  const { review, kase } = row
  const limit = ctx.role === 'partner_owner' ? Number.POSITIVE_INFINITY : (ctx.approvalLimitHalalas ?? -1)
  return {
    id: review.id,
    repairCaseId: kase.id,
    caseNumber: kase.caseNumber,
    claimRef: kase.claimRef,
    workshopOrgId: review.orgId,
    workshopName: row.workshopName ?? '',
    vehicleLabel: `${kase.vehicleMake} ${kase.vehicleYear} · ${kase.vehiclePlate}`,
    holderName: kase.holderName,
    status: review.status as InsurerReviewStatus,
    phase: phaseOf(review.status, kase.stage),
    submittedAt: review.submittedAt.toISOString(),
    dueAt:
      review.status === 'new'
        ? new Date(review.submittedAt.getTime() + settings.estimateDecisionHours * HOUR_MS).toISOString()
        : null,
    estimateHalalas: review.estimateHalalas,
    approvedHalalas: review.approvedHalalas,
    assignedToMemberId: review.assignedMemberId,
    assignedToName: review.assignedMemberName,
    flagged: review.flaggedAt !== null,
    repeatClaim: repeats.has(review.id),
    aboveMyLimit: review.estimateHalalas > limit,
  }
}

export interface ResolvedVerdict {
  verdict: string
  approvedHalalas: number
  reason: string | null
}

/** Turns a person's verdicts into amounts, line by line, and refuses what
 *  cannot be right: a line left out, a line that is not on the estimate, an
 *  amount above the line, a "reduction" that is not below it. `accept` pays the
 *  line's own amount and `reject` pays nothing; whatever a client sends for
 *  those two is ignored. Used by the reviewer's decision and the surveyor's
 *  report, so the two cannot disagree about what a verdict means. */
export function resolveLineVerdicts(
  lines: readonly { id: string; lineNo: number; description: string; amountHalalas: number }[],
  given: readonly InsurerLineVerdictInput[],
): Map<string, ResolvedVerdict> {
  const byId = new Map(given.map((v) => [v.lineId, v]))
  if (byId.size !== given.length) throw badRequest('Each line may have only one verdict.', 'lines')
  const known = new Set(lines.map((l) => l.id))
  if (given.some((v) => !known.has(v.lineId))) throw badRequest('A verdict names a line that is not on this estimate.', 'lines')
  const out = new Map<string, ResolvedVerdict>()
  for (const line of lines) {
    const v = byId.get(line.id)
    if (!v) throw ruleViolated(`Give a verdict for line ${line.lineNo}: ${line.description}.`, 'lines')
    let amount: number
    if (v.verdict === 'accept') amount = line.amountHalalas
    else if (v.verdict === 'reject') amount = 0
    else {
      if (v.approvedHalalas === undefined) throw ruleViolated(`Enter the amount you will pay for line ${line.lineNo}.`, 'lines')
      amount = v.approvedHalalas
    }
    if (amount > line.amountHalalas) {
      throw ruleViolated(`Line ${line.lineNo} cannot be approved above ${line.amountHalalas} halalas.`, 'lines')
    }
    if (v.verdict === 'reduce' && amount >= line.amountHalalas) {
      throw ruleViolated(`A reduced line ${line.lineNo} must be below its estimate.`, 'lines')
    }
    out.set(line.id, { verdict: v.verdict, approvedHalalas: amount, reason: v.reason ?? null })
  }
  return out
}
