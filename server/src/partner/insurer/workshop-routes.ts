/** The workshop's side of the insurer portal: hand a repair case to a linked
 *  insurer, and read back what the insurer did with it.
 *
 *    POST /repair-cases/:id/send-to-insurer       { insurerPartnerId }
 *    GET  /repair-cases/:id/insurer-reviews       the insurer's status and decision
 *
 *  Gated like the repair-case routes themselves (module `insurance`). The
 *  workshop writes only the review's first row, or the reset that answers an
 *  information request or sends a revised estimate; everything the insurer
 *  decides it writes itself, and the database guard
 *  (`insurer_claim_reviews_guard`, 0165) refuses anything else from here.
 *
 *  Sending needs three facts, all read under the workshop's own RLS: the case
 *  is at its `review` stage, the policyholder's consent to share it with the
 *  insurer is recorded (PDPL), and there is an ACTIVE link to an insurer
 *  partner. */
import { and, desc, eq, inArray, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { insurerSubmitBody, ulid as ulidSchema, type InsurerReviewForWorkshop } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import {
  insurerBatchItems,
  insurerClaimReviews,
  insurerReviewEvents,
  partnerOrganizations,
  partnerWorkshopLinks,
  repairCaseLines,
  repairCases,
} from '../../db/schema'
import { withTenant } from '../../db/tenant'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { metaOf, principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import { parse } from './shared'

export interface InsurerWorkshopDeps {
  db: Database
}

const present = (r: typeof insurerClaimReviews.$inferSelect): InsurerReviewForWorkshop => ({
  id: r.id,
  repairCaseId: r.repairCaseId,
  insurerPartnerId: r.insurerPartnerId,
  status: r.status as InsurerReviewForWorkshop['status'],
  infoRequest: r.infoRequest,
  approvedHalalas: r.approvedHalalas,
  decisionNote: r.decisionNote,
  decidedByName: r.decidedByName,
  decidedAt: r.decidedAt ? r.decidedAt.toISOString() : null,
  submittedAt: r.submittedAt.toISOString(),
})

export function registerInsurerWorkshopRoutes(app: FastifyInstance, deps: InsurerWorkshopDeps): void {
  const { db } = deps

  app.post('/repair-cases/:id/send-to-insurer', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'insurance', 'e')
    const caseId = ulidSchema.safeParse((request.params as { id?: unknown }).id)
    if (!caseId.success) throw notFound('Repair case')
    const body = parse(insurerSubmitBody, request.body)

    const review = await withTenant(db, principal, async (tx) => {
      const [kase] = await tx
        .select()
        .from(repairCases)
        .where(and(eq(repairCases.id, caseId.data), isNull(repairCases.deletedAt)))
        .limit(1)
      if (!kase) throw notFound('Repair case')
      if (kase.stage !== 'review') {
        throw ruleViolated(`${kase.caseNumber} is at the ${kase.stage} stage; only a case in review can be sent to an insurer.`, 'stage')
      }
      if (!kase.consentShareAt) {
        throw ruleViolated('The policyholder’s consent to share this file with the insurer is not recorded.', 'consent')
      }
      const [link] = await tx
        .select({ id: partnerWorkshopLinks.id })
        .from(partnerWorkshopLinks)
        .innerJoin(partnerOrganizations, eq(partnerOrganizations.id, partnerWorkshopLinks.partnerOrgId))
        .where(
          and(
            eq(partnerWorkshopLinks.partnerOrgId, body.insurerPartnerId),
            eq(partnerWorkshopLinks.status, 'active'),
            eq(partnerOrganizations.kind, 'insurer'),
            eq(partnerOrganizations.status, 'active'),
            isNull(partnerWorkshopLinks.deletedAt),
          ),
        )
        .limit(1)
      if (!link) throw notFound('Insurer')

      const lines = await tx
        .select({ amount: repairCaseLines.amountHalalas })
        .from(repairCaseLines)
        .where(and(eq(repairCaseLines.caseId, kase.id), isNull(repairCaseLines.deletedAt)))
      const subtotal = lines.reduce((a, l) => a + l.amount, 0)
      if (!lines.length || subtotal <= 0) throw ruleViolated('The estimate has no priced lines to send.', 'lines')

      const [existing] = await tx
        .select()
        .from(insurerClaimReviews)
        .where(
          and(
            eq(insurerClaimReviews.repairCaseId, kase.id),
            eq(insurerClaimReviews.insurerPartnerId, body.insurerPartnerId),
            isNull(insurerClaimReviews.deletedAt),
          ),
        )
        .limit(1)

      let row: typeof insurerClaimReviews.$inferSelect
      if (!existing) {
        ;[row] = await tx
          .insert(insurerClaimReviews)
          .values({
            id: ulid(),
            orgId: principal.orgId,
            branchId: kase.branchId,
            repairCaseId: kase.id,
            insurerPartnerId: body.insurerPartnerId,
            status: 'new',
            submittedByName: principal.name ?? null,
            estimateRev: kase.estimateRev,
            estimateHalalas: subtotal,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })
          .returning()
      } else {
        const resend = existing.status === 'needs_info' || (existing.status === 'approved' && kase.estimateRev > existing.estimateRev)
        if (!resend) throw conflict('This case is already with the insurer.')
        const [batched] = await tx
          .select({ id: insurerBatchItems.id })
          .from(insurerBatchItems)
          .where(and(eq(insurerBatchItems.reviewId, existing.id), isNull(insurerBatchItems.deletedAt)))
          .limit(1)
        if (batched) throw conflict('The insurer has already batched this claim for payment.')
        ;[row] = await tx
          .update(insurerClaimReviews)
          .set({
            status: 'new',
            submittedAt: new Date(),
            submittedByName: principal.name ?? null,
            estimateRev: kase.estimateRev,
            estimateHalalas: subtotal,
            infoRequest: null,
            infoRequestedAt: null,
            approvedHalalas: null,
            payableHalalas: null,
            decisionNote: null,
            decidedByMemberId: null,
            decidedByName: null,
            decidedAt: null,
            updatedBy: principal.userId,
          })
          .where(and(eq(insurerClaimReviews.id, existing.id), inArray(insurerClaimReviews.status, ['needs_info', 'approved'])))
          .returning()
      }
      if (!row) throw conflict('This case changed. Reload it.')
      await tx.insert(insurerReviewEvents).values({
        id: ulid(),
        orgId: principal.orgId,
        reviewId: row.id,
        insurerPartnerId: row.insurerPartnerId,
        eventType: 'submitted',
        actorName: principal.name ?? null,
        note: existing ? `Revision ${kase.estimateRev}` : null,
        amountHalalas: subtotal,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })
      await writeAudit(tx, { actor: principal, action: 'command', entity: 'repair_case', entityId: kase.id, after: { command: 'send_to_insurer', insurerPartnerId: body.insurerPartnerId, estimateHalalas: subtotal }, ...metaOf(request) })
      return row
    })
    return reply.code(201).send(present(review))
  })

  app.get('/repair-cases/:id/insurer-reviews', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'insurance', 'v')
    const caseId = ulidSchema.safeParse((request.params as { id?: unknown }).id)
    if (!caseId.success) throw notFound('Repair case')
    return withTenant(db, principal, async (tx) => {
      const rows = await tx
        .select()
        .from(insurerClaimReviews)
        .where(and(eq(insurerClaimReviews.repairCaseId, caseId.data), isNull(insurerClaimReviews.deletedAt)))
        .orderBy(desc(insurerClaimReviews.submittedAt))
      return { reviews: rows.map(present) }
    })
  })
}
