/** QC results, QC photos and the (unconfigured) vision scorer
 *  (BLK-013 wave 2 · pack AC).
 *
 *  `Computer-Vision-QC` was BLOCKED: it was designed around a model scoring a
 *  repaired car's photos, and there is no model. What the workshop DOES record
 *  about quality is real and was never shown together:
 *
 *   - **The QC decisions.** Every move out of the `qc` stage is a transition in
 *     the append-only audit trail — `qc → delivery` is a pass (gated on
 *     `jobcards:a` and the segregation-of-duties check), `qc → repair` a return
 *     for rework. `/reports/workshop` already reads the pass rate this way; this
 *     serves the decisions themselves. The audit log is org-scoped, so the join
 *     to `job_cards` is what narrows a branch-scoped QC inspector to their own
 *     branch's decisions — RLS on `job_cards`, not a WHERE clause.
 *   - **The QC photos**, new in `workshop_photos` and stored in the A1 media
 *     store, streamed back only through `GET /workshop-photos/:id/file`.
 *
 *  What is absent and says so: an automated defect score. The scorer is an
 *  adapter (`integrations/vision.ts`) whose default refuses with a 503 naming
 *  the settings it lacks; its mock scores nothing and flags `mock: true`. No
 *  score is persisted anywhere.
 *
 *  The rules live in `modules/workshop-qc/workshop-qc.service.ts` and the
 *  queries in its repository; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import { withTenant } from '../../db/tenant'
import { metaOf, principalOf } from '../../http/context'
import type { IntegrationConfig } from '../../integrations/config'
import { VisionScorerUnavailable, visionStatus, type VisionScorer } from '../../integrations/vision'
import * as workshopQc from '../../modules/workshop-qc/workshop-qc.service'
import { requirePermission } from '../../security/permissions'
import type { MediaStore } from '../../storage/media'
import { acceptWorkshopPhoto } from '../../storage/workshop-photos'
import { presentRow, type RouteDeps } from '../collections'
import { def, requireAnyPermission, unavailable } from './shared'

export interface WorkshopQcDeps extends RouteDeps {
  mediaStore: MediaStore
  vision: VisionScorer
  config: IntegrationConfig
}

const DEFAULT_LIMIT = 50
const MAX_LIMIT = 200

function limitOf(raw: unknown): number {
  const value = Number(raw)
  if (!Number.isInteger(value) || value < 1) return DEFAULT_LIMIT
  return Math.min(value, MAX_LIMIT)
}

export function registerWorkshopQcRoutes(app: FastifyInstance, deps: WorkshopQcDeps): void {
  app.get('/workshop/qc/results', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const limit = limitOf((request.query as { limit?: unknown }).limit)

    return withTenant(deps.db, principal, async (tx) => {
      const results = await workshopQc.results(tx, limit)
      const vision = visionStatus(deps.config, deps.vision)
      return {
        ...results,
        /** Automated scoring, stated rather than implied. `configured` is false
         *  in every deployment today; `transport` is `mock` only in dev/test. */
        vision: {
          configured: vision.configured,
          transport: deps.vision.name,
          requires: vision.requires,
          state: vision.state,
        },
        defectScoreTracked: false,
      }
    })
  })

  /** `POST /workshop/qc/:jobId/photos?caption=…` — a QC photo of a job's work.
   *  `jobcards:e` or `a`: the technician photographs their finished repair,
   *  the QC inspector (who holds `va`, not `e`) photographs what they checked.
   *  The caption rides on the query string for the reason the DVHC upload puts
   *  `stage` there: a multipart field after the file is not reliably seen. */
  app.post('/workshop/qc/:jobId/photos', async (request, reply) => {
    const principal = principalOf(request)
    requireAnyPermission(principal, [
      ['jobcards', 'e'],
      ['jobcards', 'a'],
    ])
    const { jobId } = request.params as { jobId: string }
    const caption = String((request.query as { caption?: unknown }).caption ?? '').slice(0, 200) || null
    const photo = await acceptWorkshopPhoto(await request.file())

    const created = await withTenant(deps.db, principal, async (tx) => {
      const row = await workshopQc.addPhoto(tx, principal, deps.mediaStore, jobId, photo, caption, metaOf(request))
      return presentRow(def('workshopPhotos'), principal, row as Record<string, unknown>)
    })
    reply.code(201)
    return created
  })

  /** `GET /workshop-photos/:id/file` — the only path to a photo's bytes, gated
   *  like the row (RLS + `jobcards:v`), for walkaround and QC photos alike. */
  app.get('/workshop-photos/:id/file', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }
    const row = await withTenant(deps.db, principal, (tx) => workshopQc.photoRecord(tx, id))
    const stream = await deps.mediaStore.read(String(row.storageKey), principal.orgId)
    reply.header('content-type', String(row.mimeType))
    reply.header('content-disposition', 'inline')
    reply.header('cache-control', 'private, max-age=3600')
    return reply.send(stream)
  })

  /** `POST /workshop/qc/photos/:id/vision-score` — ask the vision scorer. 503
   *  by default; the mock answers with no score and `mock: true`. Nothing is
   *  stored either way. */
  app.post('/workshop/qc/photos/:id/vision-score', async (request, reply) => {
    const principal = principalOf(request)
    requireAnyPermission(principal, [
      ['jobcards', 'a'],
      ['jobcards', 'e'],
    ])
    const { id } = request.params as { id: string }
    /* Resolved under RLS first, so another tenant's photo id is a 404 before
     * the scorer is even consulted. */
    const photo = await withTenant(deps.db, principal, (tx) => workshopQc.photoForScoring(tx, id))
    try {
      return await workshopQc.scorePhoto(photo, principal.orgId, deps.mediaStore, deps.vision)
    } catch (error) {
      if (error instanceof VisionScorerUnavailable) return unavailable(reply, request, error)
      throw error
    }
  })
}
