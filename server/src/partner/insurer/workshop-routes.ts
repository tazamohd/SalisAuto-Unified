/** The workshop's side of the insurer portal: hand a repair case to a linked
 *  insurer, and read back what the insurer did with it.
 *
 *    POST /repair-cases/:id/send-to-insurer       { insurerPartnerId }
 *    GET  /repair-cases/:id/insurer-reviews       the insurer's status and decision,
 *                                                 line verdicts, survey, settlement, timeline
 *    GET  /insurer-reviews                        every case with an insurer, plus the
 *                                                 cases at review not yet sent
 *    GET  /insurer-reviews/insurers               the linked insurers a case may go to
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
import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  INSURER_SURVEY_SLOTS,
  insurerSubmitBody,
  ulid as ulidSchema,
  type InsurerHandoverOptions,
  type InsurerReviewDetailForWorkshop,
  type InsurerReviewForWorkshop,
  type InsurerReviewList,
  type InsurerReviewsForCase,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import {
  insurerBatchItems,
  insurerClaimReviews,
  insurerLineDecisions,
  insurerReviewEvents,
  insurerSurveyPhotos,
  insurerSurveys,
  invoices,
  partnerOrganizations,
  partnerWorkshopLinks,
  repairCaseLines,
  repairCases,
} from '../../db/schema'
import { withTenant } from '../../db/tenant'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { metaOf, principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import { settlementStateOf } from './settlement'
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

  app.get('/repair-cases/:id/insurer-reviews', async (request): Promise<InsurerReviewsForCase> => {
    const principal = principalOf(request)
    requirePermission(principal, 'insurance', 'v')
    const caseId = ulidSchema.safeParse((request.params as { id?: unknown }).id)
    if (!caseId.success) throw notFound('Repair case')
    return withTenant(db, principal, async (tx) => {
      const [kase] = await tx
        .select({ deductible: repairCases.deductibleHalalas })
        .from(repairCases)
        .where(and(eq(repairCases.id, caseId.data), isNull(repairCases.deletedAt)))
        .limit(1)
      if (!kase) throw notFound('Repair case')
      const rows = await tx
        .select({ review: insurerClaimReviews, insurerName: partnerOrganizations.name, insurerNameAr: partnerOrganizations.nameAr })
        .from(insurerClaimReviews)
        .leftJoin(partnerOrganizations, eq(partnerOrganizations.id, insurerClaimReviews.insurerPartnerId))
        .where(and(eq(insurerClaimReviews.repairCaseId, caseId.data), isNull(insurerClaimReviews.deletedAt)))
        .orderBy(desc(insurerClaimReviews.submittedAt))
      if (!rows.length) return { reviews: [] }

      const lineRows = await tx
        .select()
        .from(repairCaseLines)
        .where(and(eq(repairCaseLines.caseId, caseId.data), isNull(repairCaseLines.deletedAt)))
        .orderBy(asc(repairCaseLines.lineNo))
      const [invoice] = await tx
        .select({ total: invoices.totalHalalas, status: invoices.status })
        .from(repairCases)
        .innerJoin(invoices, and(eq(invoices.id, repairCases.insurerInvoiceId), isNull(invoices.deletedAt)))
        .where(eq(repairCases.id, caseId.data))
        .limit(1)

      const reviews: InsurerReviewDetailForWorkshop[] = []
      for (const { review, insurerName, insurerNameAr } of rows) {
        const decisions = await tx
          .select()
          .from(insurerLineDecisions)
          .where(and(eq(insurerLineDecisions.reviewId, review.id), isNull(insurerLineDecisions.deletedAt)))
        /* A surveyor's ruling supersedes the reviewer's on the same line. */
        const rulingOf = (lineId: string) =>
          decisions.find((d) => d.caseLineId === lineId && d.source === 'survey') ??
          decisions.find((d) => d.caseLineId === lineId && d.source === 'review')
        const [survey] = await tx
          .select()
          .from(insurerSurveys)
          .where(and(eq(insurerSurveys.reviewId, review.id), isNull(insurerSurveys.deletedAt)))
          .orderBy(desc(insurerSurveys.createdAt))
          .limit(1)
        const shots = survey
          ? await tx
              .select({ slot: insurerSurveyPhotos.slot })
              .from(insurerSurveyPhotos)
              .where(and(eq(insurerSurveyPhotos.surveyId, survey.id), isNull(insurerSurveyPhotos.deletedAt)))
          : []
        const events = await tx
          .select()
          .from(insurerReviewEvents)
          .where(and(eq(insurerReviewEvents.reviewId, review.id), isNull(insurerReviewEvents.deletedAt)))
          .orderBy(asc(insurerReviewEvents.createdAt))
        const [batched] =
          review.status === 'approved'
            ? await tx
                .select({ paidAt: insurerBatchItems.paidAt })
                .from(insurerBatchItems)
                .where(and(eq(insurerBatchItems.reviewId, review.id), isNull(insurerBatchItems.deletedAt)))
                .limit(1)
            : []
        let settlement: InsurerReviewDetailForWorkshop['settlement'] = null
        if (review.status === 'approved' && review.payableHalalas !== null) {
          const placed = settlementStateOf({
            payableHalalas: review.payableHalalas,
            invoiceTotalHalalas: invoice?.total ?? null,
            invoiceStatus: invoice?.status ?? null,
            batched: Boolean(batched),
            paid: Boolean(batched?.paidAt),
          })
          settlement = {
            state: placed.state,
            payableHalalas: review.payableHalalas,
            invoiceTotalHalalas: placed.usable ? (invoice?.total ?? null) : null,
            differenceHalalas: placed.differenceHalalas,
            paidAt: batched?.paidAt ? batched.paidAt.toISOString() : null,
          }
        }
        reviews.push({
          ...present(review),
          insurerName: insurerName ?? '',
          insurerNameAr: insurerNameAr ?? null,
          estimateRev: review.estimateRev,
          estimateHalalas: review.estimateHalalas,
          deductibleHalalas: kase.deductible,
          payableHalalas: review.payableHalalas,
          lines: lineRows.map((l) => {
            const d = rulingOf(l.id)
            return {
              lineId: l.id,
              lineNo: l.lineNo,
              description: l.description,
              kind: l.kind as 'part' | 'labour' | 'paint',
              amountHalalas: l.amountHalalas,
              verdict: d ? (d.verdict as 'accept' | 'alternative' | 'reduce' | 'reject') : null,
              approvedHalalas: d ? d.approvedHalalas : null,
              reason: d ? d.reason : null,
              source: d ? (d.source as 'review' | 'survey') : null,
            }
          }),
          survey: survey
            ? {
                status: survey.status as 'requested' | 'scheduled' | 'submitted' | 'cancelled',
                surveyorName: survey.surveyorName,
                scheduledFor: survey.scheduledFor ? survey.scheduledFor.toISOString() : null,
                submittedAt: survey.submittedAt ? survey.submittedAt.toISOString() : null,
                note: survey.note,
                shotsDone: new Set(shots.map((x) => x.slot)).size,
                shotsRequired: INSURER_SURVEY_SLOTS.length,
              }
            : null,
          settlement,
          /* A referral for investigation is the insurer's own internal step; the
           * workshop is told what was decided, not who is being looked at. */
          timeline: events.filter((e) => e.eventType !== 'flagged').map((e) => ({
            id: e.id,
            at: e.createdAt.toISOString(),
            type: e.eventType as InsurerReviewDetailForWorkshop['timeline'][number]['type'],
            actorName: e.actorName,
            note: e.note,
            amountHalalas: e.amountHalalas,
          })),
        })
      }
      return { reviews }
    })
  })

  /* Every file this workshop has with an insurer, newest first, and the cases
   * sitting at the review stage that have not been sent anywhere. */
  app.get('/insurer-reviews', async (request): Promise<InsurerReviewList> => {
    const principal = principalOf(request)
    requirePermission(principal, 'insurance', 'v')
    return withTenant(db, principal, async (tx) => {
      const rows = await tx
        .select({
          review: insurerClaimReviews,
          caseNumber: repairCases.caseNumber,
          claimRef: repairCases.claimRef,
          make: repairCases.vehicleMake,
          year: repairCases.vehicleYear,
          plate: repairCases.vehiclePlate,
          holderName: repairCases.holderName,
          insurerName: partnerOrganizations.name,
          insurerNameAr: partnerOrganizations.nameAr,
        })
        .from(insurerClaimReviews)
        .innerJoin(repairCases, eq(repairCases.id, insurerClaimReviews.repairCaseId))
        .leftJoin(partnerOrganizations, eq(partnerOrganizations.id, insurerClaimReviews.insurerPartnerId))
        .where(and(isNull(insurerClaimReviews.deletedAt), isNull(repairCases.deletedAt)))
        .orderBy(desc(insurerClaimReviews.submittedAt))
        .limit(200)
      const sentCaseIds = new Set(rows.map((r) => r.review.repairCaseId))
      const atReview = await tx
        .select()
        .from(repairCases)
        .where(and(eq(repairCases.stage, 'review'), isNull(repairCases.deletedAt)))
        .orderBy(desc(repairCases.updatedAt))
        .limit(200)
      return {
        reviews: rows.map((r) => ({
          reviewId: r.review.id,
          repairCaseId: r.review.repairCaseId,
          caseNumber: r.caseNumber,
          claimRef: r.claimRef,
          vehicleLabel: `${r.make} ${r.year} · ${r.plate}`,
          holderName: r.holderName,
          insurerPartnerId: r.review.insurerPartnerId,
          insurerName: r.insurerName ?? '',
          insurerNameAr: r.insurerNameAr ?? null,
          status: r.review.status as InsurerReviewForWorkshop['status'],
          estimateHalalas: r.review.estimateHalalas,
          approvedHalalas: r.review.approvedHalalas,
          submittedAt: r.review.submittedAt.toISOString(),
          decidedAt: r.review.decidedAt ? r.review.decidedAt.toISOString() : null,
        })),
        unsent: atReview
          .filter((k) => !sentCaseIds.has(k.id))
          .map((k) => ({
            repairCaseId: k.id,
            caseNumber: k.caseNumber,
            claimRef: k.claimRef,
            vehicleLabel: `${k.vehicleMake} ${k.vehicleYear} · ${k.vehiclePlate}`,
            holderName: k.holderName,
            consentRecorded: k.consentShareAt !== null,
          })),
      }
    })
  })

  /* The insurers a case can be handed to: ACTIVE links to ACTIVE insurer
   * partners, the same two facts `send-to-insurer` re-checks. */
  app.get('/insurer-reviews/insurers', async (request): Promise<InsurerHandoverOptions> => {
    const principal = principalOf(request)
    requirePermission(principal, 'insurance', 'v')
    return withTenant(db, principal, async (tx) => {
      const rows = await tx
        .select({ id: partnerOrganizations.id, name: partnerOrganizations.name, nameAr: partnerOrganizations.nameAr })
        .from(partnerWorkshopLinks)
        .innerJoin(partnerOrganizations, eq(partnerOrganizations.id, partnerWorkshopLinks.partnerOrgId))
        .where(
          and(
            eq(partnerWorkshopLinks.status, 'active'),
            eq(partnerOrganizations.kind, 'insurer'),
            eq(partnerOrganizations.status, 'active'),
            isNull(partnerWorkshopLinks.deletedAt),
            isNull(partnerOrganizations.deletedAt),
          ),
        )
        .orderBy(asc(partnerOrganizations.name))
      return { insurers: rows.map((r) => ({ partnerOrgId: r.id, name: r.name, nameAr: r.nameAr })) }
    })
  })
}
