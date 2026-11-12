/** The insurer's claims: the board, one claim, and what a reviewer does to it.
 *
 *    GET  /partner/insurer/home                       the dashboard
 *    GET  /partner/insurer/claims                     the board (filter: phase, mine)
 *    GET  /partner/insurer/claims/:id                 one claim: estimate, photos, trail
 *    POST /partner/insurer/claims/:id/assign          take it, or hand it to a colleague
 *    POST /partner/insurer/claims/:id/flag            refer it for investigation
 *    POST /partner/insurer/claims/:id/info-request    ask the workshop for something
 *    POST /partner/insurer/claims/:id/survey          ask for a field survey
 *    POST /partner/insurer/claims/:id/decision        approve (adjusted or full) or reject
 *    GET  /partner/insurer/claims/:id/najm            the accident report - port, 503 today
 *    GET  /partner/insurer/claims/:id/photos/:photoId/file
 *
 *  A claim is an `insurer_claim_reviews` row naming a workshop's repair case.
 *  RLS decides which exist for this insurer: one at an unlinked workshop, at
 *  another insurer, or whose customer withdrew consent is simply not there,
 *  and the answer is 404. No route compares an org id by hand.
 *
 *  Government boundary: the Najm report number is the one the workshop typed
 *  from the printed report. `GET …/najm` goes through `AccidentReportSource`
 *  (register G-09 / PP-3), which raises `GovAccessNotConfigured`; nothing
 *  here returns a liability determination. */
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  insurerAssignBody,
  insurerDecisionBody,
  insurerFlagBody,
  insurerInfoRequestBody,
  insurerSurveyRequestBody,
  partnerCan,
  ulid as ulidSchema,
  type InsurerClaimCounts,
  type PartnerRole,
  type InsurerClaimDetail,
  type InsurerEstimateLine,
  type InsurerHome,
  type InsurerLineDecision,
  type InsurerTimelineEntry,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import {
  insurerClaimReviews,
  insurerLineDecisions,
  insurerReviewEvents,
  insurerSurveyPhotos,
  insurerSurveys,
  organizations,
  repairCaseLines,
  repairCasePhotos,
  repairCases,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { accidentReportSourceFor } from '../../gov/ports/accident-reports'
import { GovAccessNotConfigured } from '../../gov/ports/document-verifier'
import { conflict, externalDependencyUnavailable, notFound, ruleViolated } from '../../http/errors'
import { metaOf, principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import type { MediaStore } from '../../storage/media'
import { mayApproveHalalas, requirePartnerGrant, requirePartnerKind, withPartner, type PartnerContext } from '../context'
import { settlementItems } from './settlement'
import {
  activeMember,
  endOfRiyadhDay,
  HOUR_MS,
  MODULE,
  OPEN_STATUSES,
  memberNameOf,
  parse,
  payableOf,
  recordEvent,
  repeatClaimIds,
  resolveLineVerdicts,
  settingsOf,
  summarise,
  vatOf,
  type ClaimRow,
} from './shared'

export interface InsurerClaimDeps {
  db: Database
  mediaStore: MediaStore
}

const idParam = (params: unknown): string => {
  const parsed = ulidSchema.safeParse((params as { id?: unknown }).id)
  if (!parsed.success) throw notFound('Claim')
  return parsed.data
}

/** Every claim this insurer can see, newest first. RLS has already removed
 *  other insurers', unlinked workshops' and consent-withdrawn ones. */
async function loadClaims(tx: Tx, ctx: PartnerContext, ids?: readonly string[]): Promise<ClaimRow[]> {
  const rows = await tx
    .select({ review: insurerClaimReviews, kase: repairCases, workshopName: organizations.name })
    .from(insurerClaimReviews)
    .innerJoin(repairCases, eq(repairCases.id, insurerClaimReviews.repairCaseId))
    .leftJoin(organizations, eq(organizations.id, insurerClaimReviews.orgId))
    .where(
      and(
        eq(insurerClaimReviews.insurerPartnerId, ctx.partnerOrgId),
        isNull(insurerClaimReviews.deletedAt),
        isNull(repairCases.deletedAt),
        ids ? inArray(insurerClaimReviews.id, [...ids]) : undefined,
      ),
    )
    .orderBy(desc(insurerClaimReviews.submittedAt))
    .limit(ids ? ids.length : 500)
  return rows
}

async function loadClaim(tx: Tx, ctx: PartnerContext, id: string): Promise<ClaimRow> {
  const [row] = await loadClaims(tx, ctx, [id])
  if (!row) throw notFound('Claim')
  return row
}

async function countsOf(tx: Tx, ctx: PartnerContext, rows: readonly ClaimRow[]): Promise<InsurerClaimCounts> {
  const settings = await settingsOf(tx, ctx)
  const now = new Date()
  const dayEnd = endOfRiyadhDay(now).getTime()
  const open = rows.filter((r) => OPEN_STATUSES.includes(r.review.status as never))
  const fresh = open.filter((r) => r.review.status === 'new')
  const submittedSurveys = await tx
    .select({ reviewId: insurerSurveys.reviewId })
    .from(insurerSurveys)
    .where(
      and(
        eq(insurerSurveys.insurerPartnerId, ctx.partnerOrgId),
        eq(insurerSurveys.status, 'submitted'),
        isNull(insurerSurveys.deletedAt),
      ),
    )
  const surveyed = new Set(submittedSurveys.map((s) => s.reviewId))
  const ready = (await settlementItems(tx, ctx)).filter((i) => i.state === 'ready').length
  return {
    open: open.length,
    mine: open.filter((r) => r.review.assignedMemberId === ctx.memberId).length,
    dueToday: fresh.filter((r) => r.review.submittedAt.getTime() + settings.estimateDecisionHours * HOUR_MS <= dayEnd).length,
    needsDecision: fresh.length + open.filter((r) => r.review.status === 'survey' && surveyed.has(r.review.id)).length,
    newEstimates: fresh.length,
    awaitingSurvey: open.filter((r) => r.review.status === 'survey' && !surveyed.has(r.review.id)).length,
    readyToPay: ready,
  }
}

export function registerInsurerClaimRoutes(app: FastifyInstance, deps: InsurerClaimDeps): void {
  const { db } = deps

  /** The shared opening of every claims route: the user role, the active
   *  member, the kind, and the member's own grant. */
  async function inPartner<T>(
    request: Parameters<typeof principalOf>[0],
    action: 'v' | 'c' | 'e' | 'd' | 'a' | 'x',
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

  /* ------------------------------------------------------------------ home */
  app.get('/partner/insurer/home', async (request): Promise<InsurerHome> => {
    return inPartner(request, 'e', async (tx, ctx) => {
      const rows = await loadClaims(tx, ctx)
      const settings = await settingsOf(tx, ctx)
      const repeats = repeatClaimIds(rows)
      const counts = await countsOf(tx, ctx, rows)
      const attention = rows
        .filter((r) => r.review.status === 'new')
        .sort((a, b) => a.review.submittedAt.getTime() - b.review.submittedAt.getTime())
        .slice(0, 5)
        .map((r) => summarise(r, ctx, settings, repeats))

      const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1))
      const inMonth = rows.filter((r) => r.review.submittedAt >= monthStart)
      const decided = rows.filter((r) => r.review.decidedAt && r.review.decidedAt >= monthStart)
      const approved = decided.filter((r) => r.review.status === 'approved' && r.review.approvedHalalas !== null)
      const hours = decided.map((r) => (r.review.decidedAt!.getTime() - r.review.submittedAt.getTime()) / HOUR_MS)
      const [network] = await tx.execute<{ n: number }>(sql`select count(*)::int as n from partner_workshop_links where status = 'active' and deleted_at is null and partner_org_id = ${ctx.partnerOrgId}`)
      return {
        counts,
        attention,
        month: {
          claims: inMonth.length,
          decided: decided.length,
          averageDecisionHours: hours.length ? hours.reduce((a, b) => a + b, 0) / hours.length : null,
          averageApprovedHalalas: approved.length
            ? Math.round(approved.reduce((a, r) => a + (r.review.approvedHalalas ?? 0), 0) / approved.length)
            : null,
          savedHalalas: approved.reduce((a, r) => a + Math.max(0, r.review.estimateHalalas - (r.review.approvedHalalas ?? 0)), 0),
        },
        networkSize: network?.n ?? 0,
      }
    })
  })

  /* ------------------------------------------------------------- the board */
  app.get('/partner/insurer/claims', async (request) => {
    const query = (request.query ?? {}) as { phase?: string; mine?: string }
    return inPartner(request, 'e', async (tx, ctx) => {
      const rows = await loadClaims(tx, ctx)
      const settings = await settingsOf(tx, ctx)
      const repeats = repeatClaimIds(rows)
      const items = rows
        .map((r) => summarise(r, ctx, settings, repeats))
        .filter((s) => (query.phase ? s.phase === query.phase : true))
        .filter((s) => (query.mine === '1' ? s.assignedToMemberId === ctx.memberId : true))
        // Deadline order: the earliest due first, claims with no deadline after, newest last.
        .sort((a, b) => (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9') || b.submittedAt.localeCompare(a.submittedAt))
      return {
        items,
        counts: await countsOf(tx, ctx, rows),
        deadlines: { ...settings },
      }
    })
  })

  /* ---------------------------------------------------------- one claim */
  app.get('/partner/insurer/claims/:id', async (request): Promise<InsurerClaimDetail> => {
    const id = idParam(request.params)
    return inPartner(request, 'e', async (tx, ctx) => {
      const row = await loadClaim(tx, ctx, id)
      const settings = await settingsOf(tx, ctx)
      const all = await loadClaims(tx, ctx)
      const repeats = repeatClaimIds(all)
      const { review, kase } = row

      const lineRows = await tx
        .select()
        .from(repairCaseLines)
        .where(and(eq(repairCaseLines.caseId, kase.id), isNull(repairCaseLines.deletedAt)))
        .orderBy(asc(repairCaseLines.lineNo))
      const decisions = await tx
        .select()
        .from(insurerLineDecisions)
        .where(and(eq(insurerLineDecisions.reviewId, review.id), isNull(insurerLineDecisions.deletedAt)))
      const decisionOf = (lineId: string, source: 'review' | 'survey'): InsurerLineDecision | null => {
        const d = decisions.find((x) => x.caseLineId === lineId && x.source === source)
        return d
          ? { lineId, verdict: d.verdict as InsurerLineDecision['verdict'], approvedHalalas: d.approvedHalalas, reason: d.reason, source }
          : null
      }
      const lines: InsurerEstimateLine[] = lineRows.map((l) => ({
        id: l.id,
        lineNo: l.lineNo,
        description: l.description,
        kind: l.kind as InsurerEstimateLine['kind'],
        qty: l.qty,
        unitHalalas: l.unitHalalas,
        amountHalalas: l.amountHalalas,
        decision: decisionOf(l.id, 'review'),
        surveyDecision: decisionOf(l.id, 'survey'),
      }))
      const photos = await tx
        .select({ id: repairCasePhotos.id, phase: repairCasePhotos.phase, caption: repairCasePhotos.caption })
        .from(repairCasePhotos)
        .where(and(eq(repairCasePhotos.caseId, kase.id), isNull(repairCasePhotos.deletedAt)))
        .orderBy(asc(repairCasePhotos.createdAt))

      const [survey] = await tx
        .select()
        .from(insurerSurveys)
        .where(and(eq(insurerSurveys.reviewId, review.id), isNull(insurerSurveys.deletedAt)))
        .orderBy(desc(insurerSurveys.createdAt))
        .limit(1)
      const shots = survey
        ? await tx
            .select({ id: insurerSurveyPhotos.id, slot: insurerSurveyPhotos.slot })
            .from(insurerSurveyPhotos)
            .where(and(eq(insurerSurveyPhotos.surveyId, survey.id), isNull(insurerSurveyPhotos.deletedAt)))
        : []
      const events = await tx
        .select()
        .from(insurerReviewEvents)
        .where(and(eq(insurerReviewEvents.reviewId, review.id), isNull(insurerReviewEvents.deletedAt)))
        .orderBy(asc(insurerReviewEvents.createdAt))

      const approved = review.approvedHalalas
      return {
        summary: summarise(row, ctx, settings, repeats),
        policyNo: kase.policyNo,
        lossDate: kase.lossDate,
        holderPhoneLast4: kase.holderPhone ? kase.holderPhone.replace(/\D/g, '').slice(-4) || null : null,
        najm: { reference: kase.najmRef, enteredBy: 'workshop', verified: false },
        deductibleHalalas: kase.deductibleHalalas,
        lines,
        photos: photos.map((p) => ({ id: p.id, phase: p.phase as 'damage' | 'after', caption: p.caption })),
        subtotalHalalas: lineRows.reduce((a, l) => a + l.amountHalalas, 0),
        approvedHalalas: approved,
        vatHalalas: approved === null ? null : vatOf(approved),
        payableHalalas: review.payableHalalas,
        decisionNote: review.decisionNote,
        decidedByName: review.decidedByName,
        decidedAt: review.decidedAt ? review.decidedAt.toISOString() : null,
        infoRequest: review.infoRequest,
        flagNote: review.flagNote,
        survey: survey
          ? {
              id: survey.id,
              status: survey.status as never,
              surveyorMemberId: survey.surveyorMemberId,
              surveyorName: survey.surveyorName,
              scheduledFor: survey.scheduledFor ? survey.scheduledFor.toISOString() : null,
              submittedAt: survey.submittedAt ? survey.submittedAt.toISOString() : null,
              note: survey.note,
              shots: shots.map((s) => ({ id: s.id, slot: s.slot as never })),
            }
          : null,
        timeline: events.map(
          (e): InsurerTimelineEntry => ({
            id: e.id,
            at: e.createdAt.toISOString(),
            type: e.eventType as InsurerTimelineEntry['type'],
            actorName: e.actorName,
            note: e.note,
            amountHalalas: e.amountHalalas,
          }),
        ),
      }
    })
  })

  /* A write helper: moves an OPEN review with a compare-and-set on its status,
   * so two reviewers acting at once cannot both win. */
  async function updateOpen(
    tx: Tx,
    ctx: PartnerContext,
    id: string,
    patch: Partial<typeof insurerClaimReviews.$inferInsert>,
    from: readonly string[] = OPEN_STATUSES,
  ) {
    const [next] = await tx
      .update(insurerClaimReviews)
      .set({ ...patch, updatedBy: ctx.userId })
      .where(
        and(
          eq(insurerClaimReviews.id, id),
          eq(insurerClaimReviews.insurerPartnerId, ctx.partnerOrgId),
          inArray(insurerClaimReviews.status, [...from]),
          isNull(insurerClaimReviews.deletedAt),
        ),
      )
      .returning()
    if (!next) throw conflict('This claim has already been decided or has changed. Reload it.')
    return next
  }

  /* ---------------------------------------------------------------- assign */
  app.post('/partner/insurer/claims/:id/assign', async (request) => {
    const id = idParam(request.params)
    const body = parse(insurerAssignBody, request.body)
    return inPartner(request, 'e', async (tx, ctx, principal) => {
      const row = await loadClaim(tx, ctx, id)
      let name: string | null = null
      if (body.memberId) {
        const member = await activeMember(tx, body.memberId)
        if (!member || !partnerCan(member.role as PartnerRole, MODULE, 'e')) {
          throw ruleViolated('Choose an active member of your claims team.', 'memberId')
        }
        name = member.name
      }
      const next = await updateOpen(tx, ctx, id, { assignedMemberId: body.memberId, assignedMemberName: name })
      if (body.memberId) {
        await recordEvent(tx, ctx, row.review, await memberNameOf(tx, ctx), 'assigned', { note: name })
      }
      await writeAudit(tx, { actor: principal, action: 'assign', entity: 'insurer_claim_review', entityId: id, after: { memberId: body.memberId }, ...metaOf(request) })
      return { id, assignedToMemberId: next.assignedMemberId, assignedToName: next.assignedMemberName }
    })
  })

  /* ------------------------------------------------------------------ flag */
  app.post('/partner/insurer/claims/:id/flag', async (request) => {
    const id = idParam(request.params)
    const body = parse(insurerFlagBody, request.body)
    return inPartner(request, 'e', async (tx, ctx, principal) => {
      const row = await loadClaim(tx, ctx, id)
      await updateOpen(tx, ctx, id, { flaggedAt: new Date(), flagNote: body.note })
      await recordEvent(tx, ctx, row.review, await memberNameOf(tx, ctx), 'flagged', { note: body.note })
      await writeAudit(tx, { actor: principal, action: 'command', entity: 'insurer_claim_review', entityId: id, after: { command: 'flag', note: body.note }, ...metaOf(request) })
      return { id, flagged: true }
    })
  })

  /* ---------------------------------------------------------- info request */
  app.post('/partner/insurer/claims/:id/info-request', async (request) => {
    const id = idParam(request.params)
    const body = parse(insurerInfoRequestBody, request.body)
    return inPartner(request, 'e', async (tx, ctx, principal) => {
      const row = await loadClaim(tx, ctx, id)
      const next = await updateOpen(tx, ctx, id, { status: 'needs_info', infoRequest: body.note, infoRequestedAt: new Date() })
      await recordEvent(tx, ctx, row.review, await memberNameOf(tx, ctx), 'info_requested', { note: body.note })
      await writeAudit(tx, { actor: principal, action: 'command', entity: 'insurer_claim_review', entityId: id, after: { command: 'request_info', note: body.note }, ...metaOf(request) })
      return { id, status: next.status }
    })
  })

  /* ---------------------------------------------------------------- survey */
  app.post('/partner/insurer/claims/:id/survey', async (request) => {
    const id = idParam(request.params)
    const body = parse(insurerSurveyRequestBody, request.body)
    return inPartner(request, 'e', async (tx, ctx, principal) => {
      const row = await loadClaim(tx, ctx, id)
      let surveyor: { id: string; name: string } | null = null
      if (body.surveyorMemberId) {
        const member = await activeMember(tx, body.surveyorMemberId)
        if (!member || !(member.role === 'ins_surveyor' || member.role === 'ins_manager' || member.role === 'partner_owner')) {
          throw ruleViolated('Choose an active field surveyor.', 'surveyorMemberId')
        }
        surveyor = { id: member.id, name: member.name }
      }
      const actor = await memberNameOf(tx, ctx)
      const [open] = await tx
        .select({ id: insurerSurveys.id })
        .from(insurerSurveys)
        .where(and(eq(insurerSurveys.reviewId, id), inArray(insurerSurveys.status, ['requested', 'scheduled']), isNull(insurerSurveys.deletedAt)))
        .limit(1)
      if (open) throw conflict('A survey is already open for this claim.')
      await updateOpen(tx, ctx, id, { status: 'survey' })
      const surveyId = ulid()
      const scheduled = Boolean(body.scheduledFor)
      await tx.insert(insurerSurveys).values({
        id: surveyId,
        orgId: row.review.orgId,
        reviewId: id,
        insurerPartnerId: ctx.partnerOrgId,
        status: scheduled ? 'scheduled' : 'requested',
        surveyorMemberId: surveyor?.id ?? null,
        surveyorName: surveyor?.name ?? null,
        requestedByName: actor,
        scheduledFor: body.scheduledFor ? new Date(body.scheduledFor) : null,
        note: body.note ?? null,
        createdBy: ctx.userId,
        updatedBy: ctx.userId,
      })
      await recordEvent(tx, ctx, row.review, actor, 'survey_requested', { note: body.note ?? null })
      await writeAudit(tx, { actor: principal, action: 'command', entity: 'insurer_survey', entityId: surveyId, after: { command: 'request_survey', reviewId: id }, ...metaOf(request) })
      return { id, surveyId, status: 'survey' as const }
    })
  })

  /* -------------------------------------------------------------- decision */
  app.post('/partner/insurer/claims/:id/decision', async (request) => {
    const id = idParam(request.params)
    const body = parse(insurerDecisionBody, request.body)
    return inPartner(request, 'a', async (tx, ctx, principal) => {
      const row = await loadClaim(tx, ctx, id)
      const { review, kase } = row
      if (!OPEN_STATUSES.includes(review.status as never)) {
        throw conflict('This claim has already been decided.')
      }
      const actor = await memberNameOf(tx, ctx)

      if (body.decision === 'reject') {
        await updateOpen(tx, ctx, id, {
          status: 'rejected',
          decisionNote: body.note ?? null,
          decidedByMemberId: ctx.memberId,
          decidedByName: actor,
          decidedAt: new Date(),
        })
        await cancelOpenSurvey(tx, ctx, id)
        await recordEvent(tx, ctx, review, actor, 'rejected', { note: body.note ?? null })
        await writeAudit(tx, { actor: principal, action: 'reject', entity: 'insurer_claim_review', entityId: id, after: { note: body.note }, ...metaOf(request) })
        return { id, status: 'rejected' as const, approvedHalalas: null, payableHalalas: null }
      }

      const lineRows = await tx
        .select()
        .from(repairCaseLines)
        .where(and(eq(repairCaseLines.caseId, kase.id), isNull(repairCaseLines.deletedAt)))
        .orderBy(asc(repairCaseLines.lineNo))
      if (!lineRows.length) throw ruleViolated('This estimate has no lines to approve.', 'lines')
      const subtotal = lineRows.reduce((a, l) => a + l.amountHalalas, 0)
      if (subtotal !== review.estimateHalalas) {
        throw conflict('The workshop changed this estimate after it was sent. Reload the claim before deciding.')
      }

      const verdicts =
        body.decision === 'approve_full'
          ? new Map(lineRows.map((l) => [l.id, { verdict: 'accept', approvedHalalas: l.amountHalalas, reason: null }]))
          : resolveLineVerdicts(lineRows, body.lines ?? [])

      const approved = [...verdicts.values()].reduce((a, v) => a + v.approvedHalalas, 0)
      if (approved <= kase.deductibleHalalas) {
        throw ruleViolated('The approved amount must be more than the policy deductible.', 'lines')
      }
      if (!mayApproveHalalas(ctx, approved)) {
        throw ruleViolated('That is above your approval limit. Hand it to someone with a higher limit.', 'amountHalalas')
      }
      const payable = payableOf(approved, kase.deductibleHalalas)

      await tx
        .update(insurerLineDecisions)
        .set({ deletedAt: new Date(), updatedBy: ctx.userId })
        .where(and(eq(insurerLineDecisions.reviewId, id), eq(insurerLineDecisions.source, 'review'), isNull(insurerLineDecisions.deletedAt)))
      await tx.insert(insurerLineDecisions).values(
        [...verdicts.entries()].map(([lineId, v]) => ({
          id: ulid(),
          orgId: review.orgId,
          reviewId: id,
          insurerPartnerId: ctx.partnerOrgId,
          caseLineId: lineId,
          source: 'review',
          verdict: v.verdict,
          approvedHalalas: v.approvedHalalas,
          reason: v.reason,
          createdBy: ctx.userId,
          updatedBy: ctx.userId,
        })),
      )
      await updateOpen(tx, ctx, id, {
        status: 'approved',
        approvedHalalas: approved,
        payableHalalas: payable,
        decisionNote: body.note ?? null,
        decidedByMemberId: ctx.memberId,
        decidedByName: actor,
        decidedAt: new Date(),
      })
      await cancelOpenSurvey(tx, ctx, id)
      await recordEvent(tx, ctx, review, actor, 'approved', { note: body.note ?? null, amountHalalas: approved })
      await writeAudit(tx, { actor: principal, action: 'approve', entity: 'insurer_claim_review', entityId: id, after: { approvedHalalas: approved, payableHalalas: payable }, ...metaOf(request) })
      return { id, status: 'approved' as const, approvedHalalas: approved, payableHalalas: payable }
    })
  })

  /* ------------------------------------------------------------------ najm */
  app.get('/partner/insurer/claims/:id/najm', async (request) => {
    const id = idParam(request.params)
    return inPartner(request, 'v', async (tx, ctx) => {
      const { review, kase } = await loadClaim(tx, ctx, id)
      if (!kase.najmRef) {
        throw ruleViolated('The workshop has not entered a Najm report number for this claim.', 'najmRef')
      }
      try {
        return await accidentReportSourceFor('gov_api').fetch({ reportNumber: kase.najmRef, orgId: review.orgId })
      } catch (cause) {
        if (cause instanceof GovAccessNotConfigured) {
          throw externalDependencyUnavailable(cause.messageEn, { en: cause.messageEn, ar: cause.messageAr })
        }
        throw cause
      }
    })
  })

  /* ----------------------------------------------------------- photo bytes */
  app.get('/partner/insurer/claims/:id/photos/:photoId/file', async (request, reply) => {
    const id = idParam(request.params)
    const photoId = ulidSchema.safeParse((request.params as { photoId?: unknown }).photoId)
    if (!photoId.success) throw notFound('Photo')
    const found = await inPartner(request, 'e', async (tx, ctx) => {
      const { kase } = await loadClaim(tx, ctx, id)
      const [photo] = await tx
        .select()
        .from(repairCasePhotos)
        .where(and(eq(repairCasePhotos.id, photoId.data), eq(repairCasePhotos.caseId, kase.id), isNull(repairCasePhotos.deletedAt)))
        .limit(1)
      if (!photo) throw notFound('Photo')
      return photo
    })
    const stream = await deps.mediaStore.read(found.storageKey, found.orgId)
    reply.header('content-type', found.mimeType)
    reply.header('content-disposition', 'inline')
    /* A customer's car: nothing here may survive sign-out in a shared browser. */
    reply.header('cache-control', 'private, no-store')
    return reply.send(stream)
  })
}

/** A decision supersedes any survey still waiting. */
async function cancelOpenSurvey(tx: Tx, ctx: PartnerContext, reviewId: string): Promise<void> {
  await tx
    .update(insurerSurveys)
    .set({ status: 'cancelled', updatedBy: ctx.userId })
    .where(and(eq(insurerSurveys.reviewId, reviewId), inArray(insurerSurveys.status, ['requested', 'scheduled']), isNull(insurerSurveys.deletedAt)))
}
