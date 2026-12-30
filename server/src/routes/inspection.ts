/** Digital Vehicle Health Check — inspection findings and their photo/video
 *  evidence (Sprint 2, P0).
 *
 *  Three things live here that the generic collection router cannot do:
 *
 *  - **Creating a finding.** The matrix gives technician `jobcards: 've'` —
 *    view and edit, never create — because creating a *job card* is an
 *    advisor/frontdesk act. Recording a finding while walking an inspection is
 *    the technician's own act, so it is gated on `e` rather than `c` here,
 *    the same reasoning `POST /jobs/:id/transition` already uses. The front
 *    desk (`c` without `e`) may record one thing here: the arrival walkaround
 *    and its photos, while the card is at check-in. The grant is checked in
 *    this file, that limit in the service, which has the card.
 *  - **Uploading a file's bytes.** Multipart, not JSON — the generic writer
 *    never sees this shape, which is also why
 *    `WRITERS.inspectionMedia.create` is `z.never()`.
 *  - **The customer-facing report.** A hand-picked aggregate across two
 *    tables, shaped for reading rather than editing, and built with a SQL
 *    select that never names `internal_note` at all (see
 *    `packages/contract/src/entities/inspection.ts`).
 *
 *  The rules (the GL-06 review gates, pricing a released finding onto its
 *  estimate, the report's shape) live in `modules/inspection/inspection.service.ts`
 *  and the queries in `inspection.repository.ts`; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import type { z } from 'zod'
import {
  inspectionFindingAdvisorReleaseBody,
  inspectionFindingCreateBody,
  inspectionFindingRequestCheckBody,
  inspectionFindingSupervisorDecisionBody,
  type InspectionFindingsSummary,
  type InspectionMediaKind,
  type InspectionMediaStage,
} from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { hasPermission, requirePermission } from '../security/permissions'
import { maxBytesFor, mediaKindForMimeType, type MediaStore } from '../storage/media'
import { presentRow, type RouteDeps } from './collections'
import * as inspection from '../modules/inspection/inspection.service'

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

function parseBody<S extends z.ZodTypeAny>(schema: S, body: unknown): z.infer<S> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request body.', issue?.path.join('.'))
  }
  return parsed.data
}

export function registerInspectionRoutes(app: FastifyInstance, deps: InspectionRouteDeps): void {
  app.post('/job-cards/:id/inspection-findings', async (request, reply) => {
    const principal = principalOf(request)
    if (!hasPermission(principal, 'jobcards', 'e')) requirePermission(principal, 'jobcards', 'c')
    const parsed = inspectionFindingCreateBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid finding.', issue?.path.join('.'))
    }
    const { id: jobCardIdParam } = request.params as { id: string }

    const created = await withTenant(deps.db, principal, async (tx) => {
      const row = await inspection.createFinding(tx, principal, jobCardIdParam, parsed.data, metaOf(request))
      return presentRow(findingsDef(), principal, row)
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
    const intakeOnly = !hasPermission(principal, 'jobcards', 'e')
    if (intakeOnly) requirePermission(principal, 'jobcards', 'c')
    const { id: findingIdParam } = request.params as { id: string }
    const stageQuery = (request.query as { stage?: string }).stage
    const stage: InspectionMediaStage = stageQuery === 'after' ? 'after' : 'before'

    /* An intake-only caller may send photos and nothing larger, so the parser
     * stops there instead of at the video ceiling. */
    const file = await request.file(intakeOnly ? { limits: { fileSize: maxBytesFor('photo') + 1 } } : undefined)
    if (!file) throw badRequest('Expected a multipart file upload in field "file".', 'file')

    const kind: InspectionMediaKind = mediaKindForMimeType(file.mimetype)
    /* Before the body is held in memory; the service applies the whole rule. */
    if (intakeOnly) inspection.assertArrivalPhoto(principal, { kind, stage })
    const bytes = await file.toBuffer()
    if (bytes.byteLength === 0) throw badRequest('The uploaded file is empty.', 'file')
    const ceiling = maxBytesFor(kind)
    if (bytes.byteLength > ceiling) {
      throw badRequest(`A ${kind} may not exceed ${Math.round(ceiling / (1024 * 1024))} MB.`, 'file')
    }

    const created = await withTenant(deps.db, principal, async (tx) => {
      const row = await inspection.addMedia(
        tx,
        principal,
        deps.mediaStore,
        findingIdParam,
        { mimeType: file.mimetype, bytes, kind, stage },
        metaOf(request),
      )
      return presentRow(mediaDef(), principal, row)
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

    const row = await withTenant(deps.db, principal, (tx) => inspection.findMedia(tx, id))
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
    const row = await withTenant(deps.db, principal, (tx) => inspection.findMedia(tx, id))
    const signed = await deps.mediaStore.signedUrl(String(row.storageKey), String(row.orgId), String(row.mimeType))
    return signed ?? { url: `inspection-media/${String(row.id)}/file`, expiresAt: null }
  })

  /* ------------------------------------------------ GL-06 review gates
   *
   * Photo finding → supervisor → service advisor → customer. Each route below
   * moves `review_status` exactly one step; the gates themselves are in the
   * service (see the matching note there). */

  /** `POST /inspection-findings/:id/request-check` — the technician, with
   *  photo evidence attached, asks a supervisor whether the customer should
   *  hear about this finding. Same `jobcards:e` gate as recording it. */
  app.post('/inspection-findings/:id/request-check', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const body = parseBody(inspectionFindingRequestCheckBody, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const after = await inspection.requestCheck(tx, principal, id, body, metaOf(request))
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

    return withTenant(deps.db, principal, async (tx) => {
      const after = await inspection.supervisorDecision(tx, principal, id, body, metaOf(request))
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
      const after = await inspection.advisorRelease(tx, principal, id, body, metaOf(request))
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

    return withTenant(deps.db, principal, (tx) => inspection.summary(tx, principal))
  })

  /** `GET /jobs/:id/health-check-report` — the customer-facing read.
   *
   *  Not a redaction of `inspectionFindingRow`: the `select()` in the
   *  repository never names `internal_note` or `recorded_by`, so there is no
   *  code path on which either reaches this process's memory for a request to
   *  this route, whoever the caller is. RLS (`job_cards`' own `r_self`, and
   *  the matching narrowing on the two DVHC tables) is what keeps the *rows*
   *  to the caller's own vehicle; staff roles read the identical shape when
   *  previewing what the customer sees. */
  app.get('/jobs/:id/health-check-report', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, (tx) => inspection.healthCheckReport(tx, principal, id))
  })
}
