/** Digital Vehicle Health Check — inspection findings and their photo/video
 *  evidence (Sprint 2, P0).
 *
 *  Three things live here that the generic collection router cannot do:
 *
 *  - **Creating a finding.** The matrix gives technician `jobcards: 've'` —
 *    view and edit, never create — because creating a *job card* is an
 *    advisor/frontdesk act. Recording a finding while walking an inspection is
 *    the technician's own act, so it is gated on `e` rather than `c` here,
 *    the same reasoning `POST /jobs/:id/transition` already uses.
 *  - **Uploading a file's bytes.** Multipart, not JSON — the generic writer
 *    never sees this shape, which is also why
 *    `WRITERS.inspectionMedia.create` is `z.never()`.
 *  - **The customer-facing report.** A hand-picked aggregate across two
 *    tables, shaped for reading rather than editing, and built with a SQL
 *    select that never names `internal_note` at all (see
 *    `packages/contract/src/entities/inspection.ts`).
 */
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { ulid } from 'ulid'
import type { z } from 'zod'
import {
  CUSTOMER_VISIBLE_REVIEW_STATUSES,
  inspectionFindingAdvisorReleaseBody,
  inspectionFindingCreateBody,
  inspectionFindingRequestCheckBody,
  inspectionFindingSupervisorDecisionBody,
  type InspectionFindingReviewStatus,
  type HealthCheckReport,
  type InspectionFindingsSummary,
  type InspectionAnnotation,
  type InspectionMediaKind,
  type InspectionMediaStage,
  type InspectionSeverity,
} from '@salis/contract'
import { computeInvoiceTotals } from '@salis/contract/rules'
import { writeAudit } from '../audit/audit'
import { estimateLines, estimates, inspectionFindings, inspectionMedia, jobCards } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { findOne } from '../query'
import { requireDifferentApprover, requirePermission } from '../security/permissions'
import { assertTransition } from '../writers'
import { maxBytesFor, mediaKindForMimeType, type MediaStore } from '../storage/media'
import { presentRow, type RouteDeps } from './collections'

export interface InspectionRouteDeps extends RouteDeps {
  mediaStore: MediaStore
}

function findingsDef() {
  const found = collectionByKey('inspectionFindings')
  if (!found) throw new Error('collection "inspectionFindings" is not registered')
  return found
}

function mediaDef() {
  const found = collectionByKey('inspectionMedia')
  if (!found) throw new Error('collection "inspectionMedia" is not registered')
  return found
}

function jobsDef() {
  const found = collectionByKey('jobs')
  if (!found) throw new Error('collection "jobs" is not registered')
  return found
}

export function registerInspectionRoutes(app: FastifyInstance, deps: InspectionRouteDeps): void {
  app.post('/job-cards/:id/inspection-findings', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const parsed = inspectionFindingCreateBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid finding.', issue?.path.join('.'))
    }
    const { id: jobCardIdParam } = request.params as { id: string }

    const created = await withTenant(deps.db, principal, async (tx) => {
      /* Under the caller's own RLS: a job card not visible to them (wrong
       * tenant, wrong branch, or — for a technician — not assigned to them)
       * 404s here rather than at the insert's foreign key. */
      const job = await findOne(tx, jobsDef(), jobCardIdParam)

      const [row] = await tx
        .insert(inspectionFindings)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: principal.branchId,
          jobCardId: String(job.id),
          category: parsed.data.category,
          categoryAr: parsed.data.categoryAr ?? null,
          item: parsed.data.item,
          itemAr: parsed.data.itemAr ?? null,
          severity: parsed.data.severity,
          internalNote: parsed.data.internalNote ?? null,
          customerNote: parsed.data.customerNote ?? null,
          estimateLineId: parsed.data.estimateLineId ?? null,
          recordedBy: principal.userId,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        } as never)
        .returning()
      if (!row) throw notFound('Inspection finding')

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'inspection_finding',
        entityId: String((row as { id: string }).id),
        after: row as Record<string, unknown>,
        ...metaOf(request),
      })
      return presentRow(findingsDef(), principal, row as Record<string, unknown>)
    })

    reply.code(201)
    return created
  })

  /** `POST /inspection-findings/:id/media` — the only place a file's bytes
   *  can enter the system. `?stage=before|after` on the query string rather
   *  than a second multipart field: `request.file()` only reliably sees
   *  fields that arrived *before* the file part in the stream, which would
   *  make correctness depend on client form-field ordering. */
  app.post('/inspection-findings/:id/media', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const { id: findingIdParam } = request.params as { id: string }
    const stageQuery = (request.query as { stage?: string }).stage
    const stage: InspectionMediaStage = stageQuery === 'after' ? 'after' : 'before'

    const file = await request.file()
    if (!file) throw badRequest('Expected a multipart file upload in field "file".', 'file')

    const kind: InspectionMediaKind = mediaKindForMimeType(file.mimetype)
    const bytes = await file.toBuffer()
    if (bytes.byteLength === 0) throw badRequest('The uploaded file is empty.', 'file')
    const ceiling = maxBytesFor(kind)
    if (bytes.byteLength > ceiling) {
      throw badRequest(`A ${kind} may not exceed ${Math.round(ceiling / (1024 * 1024))} MB.`, 'file')
    }

    const created = await withTenant(deps.db, principal, async (tx) => {
      const finding = await findOne(tx, findingsDef(), findingIdParam)
      const { storageKey, sizeBytes } = await deps.mediaStore.save({
        orgId: principal.orgId,
        mimeType: file.mimetype,
        bytes,
      })

      const [row] = await tx
        .insert(inspectionMedia)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: principal.branchId,
          findingId: String(finding.id),
          jobCardId: String(finding.jobCardId),
          kind,
          stage,
          storageKey,
          mimeType: file.mimetype,
          sizeBytes,
          annotations: [],
          uploadedBy: principal.userId,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        } as never)
        .returning()
      if (!row) throw notFound('Inspection media')

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'inspection_media',
        entityId: String((row as { id: string }).id),
        after: row as Record<string, unknown>,
        ...metaOf(request),
      })
      return presentRow(mediaDef(), principal, row as Record<string, unknown>)
    })

    reply.code(201)
    return created
  })

  /** `GET /inspection-media/:id/file` — the only path to the bytes. `url` in
   *  the presented row always points here rather than at a storage path, so
   *  every read is gated the same way the row is (RLS + `jobcards:v`). */
  app.get('/inspection-media/:id/file', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }

    const row = await withTenant(deps.db, principal, (tx) => findOne(tx, mediaDef(), id))
    const stream = await deps.mediaStore.read(String(row.storageKey), String(row.orgId))
    reply.header('content-type', String(row.mimeType))
    reply.header('content-disposition', 'inline')
    reply.header('cache-control', 'private, max-age=3600')
    return reply.send(stream)
  })

  /** `GET /inspection-media/:id/url` — where the client may fetch the bytes
   *  from. With object storage, a signed URL for this one object that expires
   *  in `S3_SIGNED_URL_TTL_SECONDS`; on local disk, the gated `/file` path
   *  above. Same gate as the bytes, so a URL is never handed to someone who
   *  could not have read the file. */
  app.get('/inspection-media/:id/url', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }
    const row = await withTenant(deps.db, principal, (tx) => findOne(tx, mediaDef(), id))
    const signed = await deps.mediaStore.signedUrl(String(row.storageKey), String(row.orgId), String(row.mimeType))
    return signed ?? { url: `inspection-media/${String(row.id)}/file`, expiresAt: null }
  })

  /* ------------------------------------------------ GL-06 review gates
   *
   * Photo finding → supervisor → service advisor → customer. Each route below
   * moves `review_status` exactly one step, through the declared lifecycle,
   * and stamps that stage's actor and time. The generic PATCH carries no
   * `reviewStatus`, the CHECKs in `drizzle/0131` refuse a state whose earlier
   * stamps are missing, and RLS shows a customer only what an advisor
   * released — so there is no path round a gate. The customer's answer is
   * settled by the estimate's approval paths (`services/finding-review.ts`). */

  /** `POST /inspection-findings/:id/request-check` — the technician, with
   *  photo evidence attached, asks a supervisor whether the customer should
   *  hear about this finding. Same `jobcards:e` gate as recording it. */
  app.post('/inspection-findings/:id/request-check', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const body = parseBody(inspectionFindingRequestCheckBody, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await lockFinding(tx, id)
      gate(before.reviewStatus, 'check_requested')

      const [photo] = await tx
        .select({ id: inspectionMedia.id })
        .from(inspectionMedia)
        .where(
          and(
            eq(inspectionMedia.findingId, before.id),
            eq(inspectionMedia.kind, 'photo'),
            isNull(inspectionMedia.deletedAt),
          ),
        )
        .limit(1)
      if (!photo) throw ruleViolated('Attach at least one photo before asking for a check.', 'media')

      const after = await moveFinding(tx, before, {
        reviewStatus: 'check_requested',
        checkRequestedBy: principal.userId,
        checkRequestedAt: new Date(),
        checkRequestNote: body.note ?? null,
        updatedBy: principal.userId,
      })
      await auditMove(tx, request, principal, before, after)
      return presentRow(findingsDef(), principal, after)
    })
  })

  /** `POST /inspection-findings/:id/supervisor-decision` — worth telling the
   *  customer, or not (with the note saying why). `jobcards:a` is the
   *  workshop's approval grant (owner, manager, advisor, qc), and the person
   *  who asked for the check cannot answer it — the same segregation of
   *  duties estimate approval applies. */
  app.post('/inspection-findings/:id/supervisor-decision', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'a')
    const body = parseBody(inspectionFindingSupervisorDecisionBody, request.body)
    const { id } = request.params as { id: string }
    const target: InspectionFindingReviewStatus =
      body.decision === 'approve' ? 'supervisor_approved' : 'supervisor_declined'

    return withTenant(deps.db, principal, async (tx) => {
      const before = await lockFinding(tx, id)
      gate(before.reviewStatus, target)
      requireDifferentApprover(principal, before.checkRequestedBy)

      const after = await moveFinding(tx, before, {
        reviewStatus: target,
        supervisorDecidedBy: principal.userId,
        supervisorDecidedAt: new Date(),
        supervisorNote: body.note ?? null,
        updatedBy: principal.userId,
      })
      await auditMove(tx, request, principal, before, after, body.note ?? null)
      return presentRow(findingsDef(), principal, after)
    })
  })

  /** `POST /inspection-findings/:id/advisor-release` — the advisor's review:
   *  the customer wording, the price, and the estimate it goes on. Appends
   *  one line to that estimate (which bumps its version, so any approval link
   *  already sent goes stale and must be reissued for the new scope),
   *  recomputes the totals the way `PATCH /estimates/:id` does, links the
   *  finding to the line, and only then makes it visible to the customer.
   *  Gated on `estimates:e` — this writes an estimate. */
  app.post('/inspection-findings/:id/advisor-release', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'e')
    const body = parseBody(inspectionFindingAdvisorReleaseBody, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await lockFinding(tx, id)
      gate(before.reviewStatus, 'advisor_released')

      const estimate = await lockOpenEstimateFor(tx, body.estimateId, before.jobCardId)
      const { lineId, estimateAfter } = await appendFindingLine(tx, principal, estimate, body)

      const after = await moveFinding(tx, before, {
        reviewStatus: 'advisor_released',
        advisorReleasedBy: principal.userId,
        advisorReleasedAt: new Date(),
        customerNote: body.customerNote,
        customerPriceHalalas: body.priceHalalas,
        estimateLineId: lineId,
        updatedBy: principal.userId,
      })

      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'estimate',
        entityId: estimate.id,
        before: { totalHalalas: estimate.totalHalalas, version: estimate.version },
        after: { totalHalalas: estimateAfter.totalHalalas, version: estimateAfter.version, addedLineId: lineId, findingId: before.id },
        ...metaOf(request),
      })
      await auditMove(tx, request, principal, before, after)
      return presentRow(findingsDef(), principal, after)
    })
  })

  /** `GET /inspection-findings/summary` — the Vehicle Inspections tiles, as
   *  aggregates: the distinct number of vehicles with a live finding (a row
   *  count cannot give it), and exact totals the paged reads cannot, because
   *  they cap theirs at `COUNT_CEILING`. Same permission as the findings collection's read (`jobcards:v`);
   *  RLS on both tables bounds it to what the caller may see. The `org_id`
   *  predicate is the planner-side echo, never the boundary. A job card with no
   *  `vehicle_id` counts by its label so a walk-in is not silently dropped. */
  app.get('/inspection-findings/summary', async (request): Promise<InspectionFindingsSummary> => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const [row] = await tx
        .select({
          vehicles: sql<number>`count(distinct coalesce(${jobCards.vehicleId}, ${jobCards.vehicleLabel}))::int`,
          total: sql<number>`count(*)::int`,
          failed: sql<number>`count(*) filter (where ${inspectionFindings.severity} <> 'ok')::int`,
          unsafe: sql<number>`count(*) filter (where ${inspectionFindings.severity} = 'unsafe')::int`,
          awaitingReview: sql<number>`count(*) filter (where ${inspectionFindings.reviewStatus} in ('check_requested','supervisor_approved'))::int`,
        })
        .from(inspectionFindings)
        .innerJoin(jobCards, eq(jobCards.id, inspectionFindings.jobCardId))
        .where(
          and(
            eq(inspectionFindings.orgId, principal.orgId),
            isNull(inspectionFindings.deletedAt),
            isNull(jobCards.deletedAt),
          ),
        )
      return {
        vehicles: row?.vehicles ?? 0,
        total: row?.total ?? 0,
        failed: row?.failed ?? 0,
        unsafe: row?.unsafe ?? 0,
        awaitingReview: row?.awaitingReview ?? 0,
      }
    })
  })

  /** `GET /jobs/:id/health-check-report` — the customer-facing read.
   *
   *  Not a redaction of `inspectionFindingRow`: the `select()` below never
   *  names `internal_note` or `recorded_by`, so there is no code path on
   *  which either reaches this process's memory for a request to this route,
   *  whoever the caller is. RLS (`job_cards`' own `r_self`, and the matching
   *  narrowing on the two DVHC tables) is what keeps the *rows* to the
   *  caller's own vehicle; staff roles read the identical shape when
   *  previewing what the customer sees. */
  app.get('/jobs/:id/health-check-report', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const job = await findOne(tx, jobsDef(), id)
      const jobCardId = String(job.id)

      const findingRows = await tx
        .select({
          id: inspectionFindings.id,
          category: inspectionFindings.category,
          categoryAr: inspectionFindings.categoryAr,
          item: inspectionFindings.item,
          itemAr: inspectionFindings.itemAr,
          severity: inspectionFindings.severity,
          customerNote: inspectionFindings.customerNote,
        })
        .from(inspectionFindings)
        .where(
          and(
            eq(inspectionFindings.jobCardId, jobCardId),
            isNull(inspectionFindings.deletedAt),
            /* GL-06: a customer reads only what an advisor released. RLS
             * (`r_self`, drizzle/0131) is the boundary; this predicate is the
             * planner-side echo of it. Staff keep the full live report — the
             * workshop reads every finding (`jobcard-evidence.test.ts`). */
            principal.scope === 'self'
              ? inArray(inspectionFindings.reviewStatus, [...CUSTOMER_VISIBLE_REVIEW_STATUSES])
              : undefined,
          ),
        )
        .orderBy(asc(inspectionFindings.createdAt))

      const mediaRows = await tx
        .select({
          id: inspectionMedia.id,
          findingId: inspectionMedia.findingId,
          kind: inspectionMedia.kind,
          stage: inspectionMedia.stage,
          annotations: inspectionMedia.annotations,
        })
        .from(inspectionMedia)
        .where(and(eq(inspectionMedia.jobCardId, jobCardId), isNull(inspectionMedia.deletedAt)))
        .orderBy(asc(inspectionMedia.createdAt))

      const mediaByFinding = new Map<string, typeof mediaRows>()
      for (const m of mediaRows) {
        const list = mediaByFinding.get(m.findingId) ?? []
        list.push(m)
        mediaByFinding.set(m.findingId, list)
      }

      const report: HealthCheckReport = {
        jobCardId,
        vehicle: String(job.vehicleLabel ?? ''),
        findings: findingRows.map((f) => ({
          id: f.id,
          category: f.category,
          categoryAr: f.categoryAr ?? null,
          item: f.item,
          itemAr: f.itemAr ?? null,
          severity: f.severity as InspectionSeverity,
          customerNote: f.customerNote ?? null,
          media: (mediaByFinding.get(f.id) ?? []).map((m) => ({
            id: m.id,
            kind: m.kind as InspectionMediaKind,
            stage: m.stage as InspectionMediaStage,
            annotations: (m.annotations ?? []) as InspectionAnnotation[],
            /* Relative to the API root — see the identical comment in
             * `registry.ts`'s `inspectionMedia` collection. */
            url: `inspection-media/${m.id}/file`,
          })),
        })),
      }
      return report
    })
  })
}

/* ------------------------------------------------------ GL-06 helpers */

type FindingRow = typeof inspectionFindings.$inferSelect

function parseBody<S extends z.ZodTypeAny>(schema: S, body: unknown): z.infer<S> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request body.', issue?.path.join('.'))
  }
  return parsed.data
}

/** The finding, locked for the move, under the caller's own RLS — a finding
 *  on a job the caller cannot see is a 404, never a 403. */
async function lockFinding(tx: Tx, id: string): Promise<FindingRow> {
  const [row] = await tx
    .select()
    .from(inspectionFindings)
    .where(and(eq(inspectionFindings.id, id), isNull(inspectionFindings.deletedAt)))
    .limit(1)
    .for('update')
  if (!row) throw notFound('Inspection finding')
  return row
}

/** A repeat of the step just taken is a 409 (it already happened — reload);
 *  any move the lifecycle does not declare, including one that skips a gate,
 *  is a 422 from the table. */
function gate(from: string, to: InspectionFindingReviewStatus): void {
  if (from === to) throw conflict('This finding is already at that stage.')
  assertTransition('inspectionFindingReview', from, to, { allowSame: false })
}

/** Writes the move, guarded on the status and version just read so a racing
 *  move on the same finding loses cleanly instead of overwriting. */
async function moveFinding(
  tx: Tx,
  before: FindingRow,
  values: Partial<typeof inspectionFindings.$inferInsert>,
): Promise<Record<string, unknown>> {
  const [after] = await tx
    .update(inspectionFindings)
    .set(values)
    .where(
      and(
        eq(inspectionFindings.id, before.id),
        eq(inspectionFindings.version, before.version),
        eq(inspectionFindings.reviewStatus, before.reviewStatus),
      ),
    )
    .returning()
  if (!after) throw conflict('This finding changed since you loaded it.')
  return after as Record<string, unknown>
}

type EstimateRow = typeof estimates.$inferSelect

/** The estimate a released finding is priced onto, locked: it must belong to
 *  the finding's own job card and still take lines (`draft` or `sent`). */
async function lockOpenEstimateFor(tx: Tx, estimateId: string, jobCardId: string): Promise<EstimateRow> {
  const [estimate] = await tx
    .select()
    .from(estimates)
    .where(and(eq(estimates.id, estimateId), isNull(estimates.deletedAt)))
    .limit(1)
    .for('update')
  if (!estimate) throw notFound('Estimate')
  if (estimate.jobCardId !== jobCardId) {
    throw ruleViolated('The estimate belongs to a different job card than this finding.', 'estimateId')
  }
  if (estimate.status !== 'draft' && estimate.status !== 'sent') {
    throw ruleViolated(`A finding cannot be added to an estimate that is ${estimate.status}.`, 'estimateId')
  }
  return estimate
}

/** Appends the advisor's line (qty 1 at the advisor's price) after the
 *  estimate's last line and recomputes the header from every live line, the
 *  way `PATCH /estimates/:id` does, keeping the discount. The version guard
 *  makes a concurrent estimate edit lose cleanly. */
async function appendFindingLine(
  tx: Tx,
  principal: Principal,
  estimate: EstimateRow,
  body: z.infer<typeof inspectionFindingAdvisorReleaseBody>,
): Promise<{ lineId: string; estimateAfter: EstimateRow }> {
  const lines = await tx
    .select()
    .from(estimateLines)
    .where(and(eq(estimateLines.estimateId, estimate.id), isNull(estimateLines.deletedAt)))
  const lineId = ulid()
  await tx.insert(estimateLines).values({
    id: lineId,
    orgId: estimate.orgId,
    branchId: estimate.branchId,
    estimateId: estimate.id,
    description: body.lineDescription,
    descriptionAr: body.lineDescriptionAr ?? null,
    kind: body.lineKind,
    qty: 1,
    unitPriceHalalas: body.priceHalalas,
    sort: lines.reduce((max, l) => Math.max(max, l.sort), -1) + 1,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })

  const totals = computeInvoiceTotals(
    [...lines, { qty: 1, unitPriceHalalas: body.priceHalalas }].map((l) => ({ qty: l.qty, unitPriceHalalas: l.unitPriceHalalas })),
    estimate.discountHalalas,
  )
  const [estimateAfter] = await tx
    .update(estimates)
    .set({ ...totals, updatedBy: principal.userId })
    .where(and(eq(estimates.id, estimate.id), eq(estimates.version, estimate.version)))
    .returning()
  if (!estimateAfter) throw conflict('This estimate changed since you loaded it.')
  return { lineId, estimateAfter }
}

async function auditMove(
  tx: Tx,
  request: FastifyRequest,
  principal: Principal,
  before: FindingRow,
  after: Record<string, unknown>,
  reason: string | null = null,
): Promise<void> {
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'inspection_finding',
    entityId: before.id,
    before: { reviewStatus: before.reviewStatus },
    after: { reviewStatus: after.reviewStatus },
    reason,
    ...metaOf(request),
  })
}
