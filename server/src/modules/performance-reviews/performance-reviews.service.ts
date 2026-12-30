/** Performance review actions (BLK-013, pack U): submitting a review,
 *  acknowledging one, and reading the reviews about the caller.
 *
 *  Submission is where a review is frozen, so it is where the two content
 *  rules are checked for the last time: every active criterion rated, and the
 *  reviewer is not the person reviewed. Acknowledgement is authorised by
 *  identity, not by grant. Same-state repeats are 409 here; a wrong-state move
 *  is the 422 from `assertTransition`. Queries live in
 *  `performance-reviews.repository.ts`; `performance:e` and the staff-only
 *  check are made by the route.
 */
import type { z } from 'zod'
import type { performanceAcknowledgeBody } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, forbidden, notFound, ruleViolated } from '../../http/errors'
import { hasPermission } from '../../security/permissions'
import { activeCriterionCodes } from '../../writers/staff-writers'
import { assertTransition } from '../../writers/writers'
import * as repo from './performance-reviews.repository'
import type { ReviewRow } from './performance-reviews.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

async function loadForUpdate(tx: Tx, id: string): Promise<ReviewRow> {
  const row = await repo.lockReview(tx, id)
  /* Another tenant's review, another branch's for a branch-scoped caller, and a
   * draft about the caller themselves are all invisible under RLS — and all
   * the same 404, never a 403 that would confirm the review exists. */
  if (!row) throw notFound('Performance review')
  return row
}

/** The submitted reviews about the caller, with the criterion labels. */
export async function reviewsAboutCaller(tx: Tx, principal: Principal) {
  const rows = await repo.listReviewsAbout(tx, principal.userId)
  /* The labels ride along because the employee reading their review holds
   * no `hr:v` and could not read the catalogue themselves; a rating keyed
   * `QUALITY` with no name is not a review anyone can read. Retired
   * criteria are included — an old review was rated against them. */
  const criteria = await repo.listCriterionLabels(tx)
  return {
    rows,
    criteria: criteria.map((c) => ({ code: c.code, label: c.label, labelAr: c.labelAr ?? null, active: c.active })),
  }
}

/** draft → submitted, by the reviewer or by HR (`performance:a`). */
export async function submitPerformanceReview(tx: Tx, principal: Principal, id: string, meta: AuditMeta = {}) {
  const before = await loadForUpdate(tx, id)
  if (before.status === 'submitted') throw conflict('This review is already submitted.')
  assertTransition('performanceReview', before.status, 'submitted', { allowSame: false })

  if (before.reviewerId !== principal.userId && !hasPermission(principal, 'performance', 'a')) {
    throw forbidden({
      en: 'Only the reviewer, or HR, may submit this review.',
      ar: 'لا يرسل هذا التقييم إلا المُراجع أو الموارد البشرية.',
    })
  }

  /* Re-read the link: it may have been set after the draft was written. */
  const employee = await repo.findEmployeeLogin(tx, before.employeeId)
  const employeeUserId = employee?.userId ?? before.employeeUserId ?? null
  if (employeeUserId && employeeUserId === before.reviewerId) {
    throw ruleViolated('You cannot review yourself.', 'employeeId')
  }

  const codes = await activeCriterionCodes(tx)
  if (codes.length === 0) {
    throw ruleViolated(
      'No review criteria are configured. HR sets the criteria reviews are rated on before any can be submitted.',
      'ratings',
    )
  }
  const ratings = (before.ratings ?? {}) as Record<string, number>
  const missing = codes.filter((code) => typeof ratings[code] !== 'number')
  if (missing.length > 0) {
    throw ruleViolated(`Rate every criterion before submitting. Missing: ${missing.join(', ')}.`, 'ratings')
  }

  const after = await repo.markSubmitted(tx, before.id, before.version, {
    submittedBy: principal.userId,
    employeeUserId,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This review changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'performance_review',
    entityId: after.id,
    before: { status: before.status },
    after: { status: after.status, submittedBy: principal.userId },
    ...meta,
  })
  return after
}

/** submitted → acknowledged, by the employee reviewed and no one else. */
export async function acknowledgePerformanceReview(
  tx: Tx,
  principal: Principal,
  id: string,
  input: z.infer<typeof performanceAcknowledgeBody>,
  meta: AuditMeta = {},
) {
  const before = await loadForUpdate(tx, id)
  /* Identity, not grant: the owner holds every `performance` letter and
   * still may not acknowledge on the employee's behalf. */
  if (!before.employeeUserId || before.employeeUserId !== principal.userId) {
    throw forbidden({
      en: 'Only the employee reviewed may acknowledge this review.',
      ar: 'لا يؤكد الاطلاع على هذا التقييم إلا الموظف الذي جرى تقييمه.',
    })
  }
  if (before.status === 'acknowledged') throw conflict('This review is already acknowledged.')
  assertTransition('performanceReview', before.status, 'acknowledged', { allowSame: false })

  const after = await repo.markAcknowledged(tx, before.id, before.version, {
    employeeComment: input.employeeComment ?? null,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This review changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'performance_review',
    entityId: after.id,
    before: { status: before.status },
    after: { status: after.status },
    ...meta,
  })
  return after
}
