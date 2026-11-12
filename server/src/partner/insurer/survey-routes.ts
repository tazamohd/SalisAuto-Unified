/** Field surveys: the surveyor's list, the capture flow, the report.
 *
 *    GET  /partner/insurer/surveys                          surveys (a surveyor sees their own)
 *    GET  /partner/insurer/surveys/:id                      one survey: estimate lines, photos, what is missing
 *    POST /partner/insurer/surveys/:id/schedule             assign a surveyor and a time
 *    POST /partner/insurer/surveys/:id/photos?slot=…        one photograph (multipart)
 *    GET  /partner/insurer/surveys/:id/photos/:photoId/file the bytes
 *    POST /partner/insurer/surveys/:id/submit               send the report - all eight photographs first
 *    POST /partner/insurer/surveys/:id/cancel               withdraw it
 *
 *  A survey is requested from a claim (`POST …/claims/:id/survey`). Photo bytes
 *  go to the media store under the WORKSHOP's prefix (the car is there) and are
 *  read back only through the route below, after the row has been resolved
 *  under RLS. */
import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  INSURER_SURVEY_SLOTS,
  insurerSurveyScheduleBody,
  insurerSurveySlot,
  insurerSurveySubmitBody,
  ulid as ulidSchema,
  type InsurerEstimateLine,
  type InsurerSurveyDetail,
  type InsurerSurveyListItem,
  type InsurerSurveySlot,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import {
  insurerClaimReviews,
  insurerLineDecisions,
  insurerSurveyPhotos,
  insurerSurveys,
  organizations,
  repairCaseLines,
  repairCases,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { badRequest, conflict, forbidden, notFound, ruleViolated } from '../../http/errors'
import { metaOf, principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import type { MediaStore } from '../../storage/media'
import { acceptWorkshopPhoto } from '../../storage/workshop-photos'
import { requirePartnerGrant, requirePartnerKind, withPartner, type PartnerContext } from '../context'
import { MODULE, activeMember, memberNameOf, parse, recordEvent, resolveLineVerdicts } from './shared'

export interface InsurerSurveyDeps {
  db: Database
  mediaStore: MediaStore
}

const idOf = (params: unknown, key = 'id'): string => {
  const parsed = ulidSchema.safeParse((params as Record<string, unknown>)[key])
  if (!parsed.success) throw notFound('Survey')
  return parsed.data
}

export function registerInsurerSurveyRoutes(app: FastifyInstance, deps: InsurerSurveyDeps): void {
  const { db } = deps

  async function inPartner<T>(
    request: Parameters<typeof principalOf>[0],
    action: 'v' | 'c' | 'e',
    run: (tx: Tx, ctx: PartnerContext, principal: ReturnType<typeof principalOf>) => Promise<T>,
  ): Promise<T> {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, action)
    return withPartner(db, principal, async (tx, ctx) => {
      requirePartnerKind(ctx, 'insurer')
      requirePartnerGrant(ctx, MODULE, action)
      return run(tx, ctx, principal)
    })
  }

  /** A surveyor works their own visits; a reviewer, manager or owner sees all. */
  const ownOnly = (ctx: PartnerContext): boolean => ctx.role === 'ins_surveyor'

  async function loadSurvey(tx: Tx, ctx: PartnerContext, id: string) {
    const [row] = await tx
      .select({ survey: insurerSurveys, review: insurerClaimReviews, kase: repairCases, workshopName: organizations.name })
      .from(insurerSurveys)
      .innerJoin(insurerClaimReviews, eq(insurerClaimReviews.id, insurerSurveys.reviewId))
      .innerJoin(repairCases, eq(repairCases.id, insurerClaimReviews.repairCaseId))
      .leftJoin(organizations, eq(organizations.id, insurerSurveys.orgId))
      .where(and(eq(insurerSurveys.id, id), eq(insurerSurveys.insurerPartnerId, ctx.partnerOrgId), isNull(insurerSurveys.deletedAt)))
      .limit(1)
    // Someone else's survey is the same 404 as one that does not exist.
    if (!row || (ownOnly(ctx) && row.survey.surveyorMemberId !== ctx.memberId)) throw notFound('Survey')
    return row
  }

  async function shotsOf(tx: Tx, surveyId: string) {
    return tx
      .select({ id: insurerSurveyPhotos.id, slot: insurerSurveyPhotos.slot })
      .from(insurerSurveyPhotos)
      .where(and(eq(insurerSurveyPhotos.surveyId, surveyId), isNull(insurerSurveyPhotos.deletedAt)))
  }

  app.get('/partner/insurer/surveys', async (request): Promise<{ items: InsurerSurveyListItem[] }> => {
    return inPartner(request, 'c', async (tx, ctx) => {
      const rows = await tx
        .select({ survey: insurerSurveys, kase: repairCases, workshopName: organizations.name })
        .from(insurerSurveys)
        .innerJoin(insurerClaimReviews, eq(insurerClaimReviews.id, insurerSurveys.reviewId))
        .innerJoin(repairCases, eq(repairCases.id, insurerClaimReviews.repairCaseId))
        .leftJoin(organizations, eq(organizations.id, insurerSurveys.orgId))
        .where(
          and(
            eq(insurerSurveys.insurerPartnerId, ctx.partnerOrgId),
            isNull(insurerSurveys.deletedAt),
            ownOnly(ctx) ? eq(insurerSurveys.surveyorMemberId, ctx.memberId) : undefined,
          ),
        )
        .orderBy(desc(insurerSurveys.createdAt))
        .limit(200)
      const ids = rows.map((r) => r.survey.id)
      const shots = ids.length
        ? await tx
            .select({ surveyId: insurerSurveyPhotos.surveyId })
            .from(insurerSurveyPhotos)
            .where(and(inArray(insurerSurveyPhotos.surveyId, ids), isNull(insurerSurveyPhotos.deletedAt)))
        : []
      return {
        items: rows.map(({ survey, kase, workshopName }) => ({
          id: survey.id,
          reviewId: survey.reviewId,
          claimRef: kase.claimRef,
          caseNumber: kase.caseNumber,
          workshopName: workshopName ?? '',
          vehicleLabel: `${kase.vehicleMake} ${kase.vehicleYear} · ${kase.vehiclePlate}`,
          status: survey.status as InsurerSurveyListItem['status'],
          surveyorMemberId: survey.surveyorMemberId,
          surveyorName: survey.surveyorName,
          scheduledFor: survey.scheduledFor ? survey.scheduledFor.toISOString() : null,
          requestedAt: survey.createdAt.toISOString(),
          shotsDone: shots.filter((s) => s.surveyId === survey.id).length,
          shotsRequired: INSURER_SURVEY_SLOTS.length,
        })),
      }
    })
  })

  app.get('/partner/insurer/surveys/:id', async (request): Promise<InsurerSurveyDetail> => {
    const id = idOf(request.params)
    return inPartner(request, 'c', async (tx, ctx) => {
      const { survey, review, kase, workshopName } = await loadSurvey(tx, ctx, id)
      const lineRows = await tx
        .select()
        .from(repairCaseLines)
        .where(and(eq(repairCaseLines.caseId, kase.id), isNull(repairCaseLines.deletedAt)))
        .orderBy(asc(repairCaseLines.lineNo))
      const mine = await tx
        .select()
        .from(insurerLineDecisions)
        .where(and(eq(insurerLineDecisions.reviewId, review.id), eq(insurerLineDecisions.source, 'survey'), isNull(insurerLineDecisions.deletedAt)))
      const lines: InsurerEstimateLine[] = lineRows.map((l) => {
        const d = mine.find((x) => x.caseLineId === l.id)
        return {
          id: l.id,
          lineNo: l.lineNo,
          description: l.description,
          kind: l.kind as InsurerEstimateLine['kind'],
          qty: l.qty,
          unitHalalas: l.unitHalalas,
          amountHalalas: l.amountHalalas,
          decision: null,
          surveyDecision: d
            ? { lineId: l.id, verdict: d.verdict as never, approvedHalalas: d.approvedHalalas, reason: d.reason, source: 'survey' }
            : null,
        }
      })
      const shots = await shotsOf(tx, survey.id)
      const have = new Set(shots.map((s) => s.slot))
      return {
        survey: {
          id: survey.id,
          status: survey.status as never,
          surveyorMemberId: survey.surveyorMemberId,
          surveyorName: survey.surveyorName,
          scheduledFor: survey.scheduledFor ? survey.scheduledFor.toISOString() : null,
          submittedAt: survey.submittedAt ? survey.submittedAt.toISOString() : null,
          note: survey.note,
          shots: shots.map((s) => ({ id: s.id, slot: s.slot as InsurerSurveySlot })),
        },
        reviewId: review.id,
        claimRef: kase.claimRef,
        caseNumber: kase.caseNumber,
        workshopName: workshopName ?? '',
        vehicleLabel: `${kase.vehicleMake} ${kase.vehicleYear} · ${kase.vehiclePlate}`,
        lines,
        missingSlots: INSURER_SURVEY_SLOTS.filter((s) => !have.has(s)),
      }
    })
  })

  app.post('/partner/insurer/surveys/:id/schedule', async (request) => {
    const id = idOf(request.params)
    const body = parse(insurerSurveyScheduleBody, request.body)
    return inPartner(request, 'e', async (tx, ctx, principal) => {
      const { survey, review } = await loadSurvey(tx, ctx, id)
      if (survey.status !== 'requested' && survey.status !== 'scheduled') throw conflict('This survey is no longer open.')
      let surveyor = { id: survey.surveyorMemberId, name: survey.surveyorName }
      if (body.surveyorMemberId) {
        const member = await activeMember(tx, body.surveyorMemberId)
        if (!member || !(member.role === 'ins_surveyor' || member.role === 'ins_manager' || member.role === 'partner_owner')) {
          throw ruleViolated('Choose an active field surveyor.', 'surveyorMemberId')
        }
        surveyor = { id: member.id, name: member.name }
      }
      if (!surveyor.id) throw ruleViolated('Choose who will carry out the survey.', 'surveyorMemberId')
      const [next] = await tx
        .update(insurerSurveys)
        .set({
          status: 'scheduled',
          scheduledFor: new Date(body.scheduledFor),
          surveyorMemberId: surveyor.id,
          surveyorName: surveyor.name,
          updatedBy: ctx.userId,
        })
        .where(and(eq(insurerSurveys.id, id), inArray(insurerSurveys.status, ['requested', 'scheduled'])))
        .returning()
      if (!next) throw conflict('This survey changed. Reload it.')
      await recordEvent(tx, ctx, review, await memberNameOf(tx, ctx), 'survey_scheduled', { note: surveyor.name })
      await writeAudit(tx, { actor: principal, action: 'command', entity: 'insurer_survey', entityId: id, after: { command: 'schedule', scheduledFor: body.scheduledFor }, ...metaOf(request) })
      return { id, status: next.status }
    })
  })

  app.post('/partner/insurer/surveys/:id/photos', async (request) => {
    const id = idOf(request.params)
    const slot = insurerSurveySlot.safeParse((request.query as { slot?: unknown }).slot)
    if (!slot.success) throw badRequest(`Expected ?slot= one of ${INSURER_SURVEY_SLOTS.join(', ')}.`, 'slot')
    const photo = await acceptWorkshopPhoto(await request.file())
    return inPartner(request, 'c', async (tx, ctx) => {
      const { survey } = await loadSurvey(tx, ctx, id)
      if (survey.status !== 'requested' && survey.status !== 'scheduled') throw conflict('This survey is no longer open.')
      if (!survey.surveyorMemberId || (survey.surveyorMemberId !== ctx.memberId && ownOnly(ctx))) {
        throw forbidden('Only the surveyor assigned to this visit can add photographs.')
      }
      const saved = await deps.mediaStore.save({ orgId: survey.orgId, mimeType: photo.mimeType, bytes: photo.bytes })
      // Retaking a shot replaces it: the old row is retired, never edited.
      await tx
        .update(insurerSurveyPhotos)
        .set({ deletedAt: new Date(), updatedBy: ctx.userId })
        .where(and(eq(insurerSurveyPhotos.surveyId, id), eq(insurerSurveyPhotos.slot, slot.data), isNull(insurerSurveyPhotos.deletedAt)))
      const photoId = ulid()
      await tx.insert(insurerSurveyPhotos).values({
        id: photoId,
        orgId: survey.orgId,
        surveyId: id,
        insurerPartnerId: ctx.partnerOrgId,
        slot: slot.data,
        storageKey: saved.storageKey,
        mimeType: photo.mimeType,
        sizeBytes: saved.sizeBytes,
        uploadedBy: ctx.userId,
        createdBy: ctx.userId,
        updatedBy: ctx.userId,
      })
      return { id: photoId, slot: slot.data }
    })
  })

  app.get('/partner/insurer/surveys/:id/photos/:photoId/file', async (request, reply) => {
    const id = idOf(request.params)
    const photoId = idOf(request.params, 'photoId')
    const photo = await inPartner(request, 'c', async (tx, ctx) => {
      await loadSurvey(tx, ctx, id)
      const [row] = await tx
        .select()
        .from(insurerSurveyPhotos)
        .where(and(eq(insurerSurveyPhotos.id, photoId), eq(insurerSurveyPhotos.surveyId, id), isNull(insurerSurveyPhotos.deletedAt)))
        .limit(1)
      if (!row) throw notFound('Photo')
      return row
    })
    const stream = await deps.mediaStore.read(photo.storageKey, photo.orgId)
    reply.header('content-type', photo.mimeType)
    reply.header('content-disposition', 'inline')
    reply.header('cache-control', 'private, no-store')
    return reply.send(stream)
  })

  app.post('/partner/insurer/surveys/:id/submit', async (request) => {
    const id = idOf(request.params)
    const body = parse(insurerSurveySubmitBody, request.body)
    return inPartner(request, 'c', async (tx, ctx, principal) => {
      const { survey, review, kase } = await loadSurvey(tx, ctx, id)
      if (survey.status !== 'requested' && survey.status !== 'scheduled') throw conflict('This survey is no longer open.')
      if (!survey.surveyorMemberId || (survey.surveyorMemberId !== ctx.memberId && ownOnly(ctx))) {
        throw forbidden('Only the surveyor assigned to this visit can send its report.')
      }
      const have = new Set((await shotsOf(tx, id)).map((s) => s.slot))
      const missing = INSURER_SURVEY_SLOTS.filter((s) => !have.has(s))
      if (missing.length) {
        throw ruleViolated(`${missing.length} photograph${missing.length === 1 ? ' is' : 's are'} still needed: ${missing.join(', ')}.`, 'photos')
      }
      const lineRows = await tx
        .select()
        .from(repairCaseLines)
        .where(and(eq(repairCaseLines.caseId, kase.id), isNull(repairCaseLines.deletedAt)))
        .orderBy(asc(repairCaseLines.lineNo))
      const verdicts = resolveLineVerdicts(lineRows, body.lines)
      await tx
        .update(insurerLineDecisions)
        .set({ deletedAt: new Date(), updatedBy: ctx.userId })
        .where(and(eq(insurerLineDecisions.reviewId, review.id), eq(insurerLineDecisions.source, 'survey'), isNull(insurerLineDecisions.deletedAt)))
      await tx.insert(insurerLineDecisions).values(
        [...verdicts.entries()].map(([lineId, v]) => ({
          id: ulid(),
          orgId: review.orgId,
          reviewId: review.id,
          insurerPartnerId: ctx.partnerOrgId,
          caseLineId: lineId,
          source: 'survey',
          verdict: v.verdict,
          approvedHalalas: v.approvedHalalas,
          reason: v.reason,
          createdBy: ctx.userId,
          updatedBy: ctx.userId,
        })),
      )
      const total = [...verdicts.values()].reduce((a, v) => a + v.approvedHalalas, 0)
      const [next] = await tx
        .update(insurerSurveys)
        .set({ status: 'submitted', submittedAt: new Date(), note: body.note ?? null, updatedBy: ctx.userId })
        .where(and(eq(insurerSurveys.id, id), inArray(insurerSurveys.status, ['requested', 'scheduled'])))
        .returning()
      if (!next) throw conflict('This survey changed. Reload it.')
      await recordEvent(tx, ctx, review, await memberNameOf(tx, ctx), 'survey_submitted', { note: body.note ?? null, amountHalalas: total })
      await writeAudit(tx, { actor: principal, action: 'command', entity: 'insurer_survey', entityId: id, after: { command: 'submit', approvedHalalas: total }, ...metaOf(request) })
      return { id, status: next.status, approvedHalalas: total }
    })
  })

  app.post('/partner/insurer/surveys/:id/cancel', async (request) => {
    const id = idOf(request.params)
    return inPartner(request, 'e', async (tx, ctx, principal) => {
      const { survey, review } = await loadSurvey(tx, ctx, id)
      const [next] = await tx
        .update(insurerSurveys)
        .set({ status: 'cancelled', updatedBy: ctx.userId })
        .where(and(eq(insurerSurveys.id, id), inArray(insurerSurveys.status, ['requested', 'scheduled'])))
        .returning()
      if (!next) throw conflict('This survey is no longer open.')
      if (review.status === 'survey') {
        await tx
          .update(insurerClaimReviews)
          .set({ status: 'new', updatedBy: ctx.userId })
          .where(and(eq(insurerClaimReviews.id, review.id), eq(insurerClaimReviews.status, 'survey')))
      }
      await writeAudit(tx, { actor: principal, action: 'cancel', entity: 'insurer_survey', entityId: survey.id, ...metaOf(request) })
      return { id, status: next.status }
    })
  })
}
