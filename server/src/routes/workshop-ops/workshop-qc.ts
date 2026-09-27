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
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { writeAudit } from '../../audit/audit'
import { auditLog, jobCards, users, workshopPhotos } from '../../db/schema'
import { withTenant } from '../../db/tenant'
import { notFound } from '../../http/errors'
import { metaOf, principalOf } from '../../http/context'
import type { IntegrationConfig } from '../../integrations/config'
import { VisionScorerUnavailable, visionStatus, type VisionScorer } from '../../integrations/vision'
import { findOne } from '../../query'
import { requirePermission } from '../../security/permissions'
import type { MediaStore } from '../../storage/media'
import { acceptWorkshopPhoto } from '../../storage/workshop-photos'
import { presentRow, type RouteDeps } from '../collections'
import { def, num, requireAnyPermission, rows, unavailable } from './shared'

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
      /* The join to job_cards runs under the caller's RLS, so a decision on a
       * job the caller cannot see is not counted or listed. */
      const [totals] = await rows<{ decisions: number; passes: number; returns: number; jobs: number }>(
        tx,
        sql`
          select
            count(*)::int as decisions,
            count(*) filter (where a.after->>'stage' = 'delivery')::int as passes,
            count(*) filter (where a.after->>'stage' <> 'delivery')::int as returns,
            count(distinct j.id)::int as jobs
          from ${auditLog} a
          join ${jobCards} j on j.id = a.entity_id and j.deleted_at is null
          where a.entity = 'job_card' and a.action = 'transition' and a.before->>'stage' = 'qc'
        `,
      )
      /* Jobs that passed QC the first time they reached a decision — the
       * right-first-time figure, from the same trail. */
      const [firstTime] = await rows<{ passed_first_time: number }>(
        tx,
        sql`
          select count(*)::int as passed_first_time from (
            select distinct on (a.entity_id) a.after->>'stage' as outcome
              from ${auditLog} a
              join ${jobCards} j on j.id = a.entity_id and j.deleted_at is null
             where a.entity = 'job_card' and a.action = 'transition' and a.before->>'stage' = 'qc'
             order by a.entity_id, a.ts asc
          ) first_decisions
          where outcome = 'delivery'
        `,
      )
      const [waiting] = await rows<{ awaiting: number }>(
        tx,
        sql`select count(*)::int as awaiting from ${jobCards} where ${jobCards.deletedAt} is null and ${jobCards.stage} = 'qc'`,
      )
      const [photos] = await rows<{ photos: number }>(
        tx,
        sql`select count(*)::int as photos from ${workshopPhotos} where ${workshopPhotos.deletedAt} is null and ${workshopPhotos.purpose} = 'qc'`,
      )

      const recent = await rows<{
        id: string
        job_id: string
        job_code: string
        vehicle_label: string
        outcome: string | null
        reason: string | null
        actor_id: string | null
        actor_name: string | null
        actor_role: string | null
        ts: string | Date
        photos: number
      }>(
        tx,
        sql`
          select a.id, j.id as job_id, j.code as job_code, j.vehicle_label,
                 a.after->>'stage' as outcome, a.reason, a.actor_id, u.name as actor_name, a.actor_role, a.ts,
                 (select count(*)::int from ${workshopPhotos} p
                   where p.job_card_id = j.id and p.purpose = 'qc' and p.deleted_at is null) as photos
            from ${auditLog} a
            join ${jobCards} j on j.id = a.entity_id and j.deleted_at is null
            left join ${users} u on u.id = a.actor_id
           where a.entity = 'job_card' and a.action = 'transition' and a.before->>'stage' = 'qc'
           order by a.ts desc
           limit ${limit}
        `,
      )

      const decisions = num(totals?.decisions)
      const vision = visionStatus(deps.config, deps.vision)
      return {
        decisions,
        passes: num(totals?.passes),
        returns: num(totals?.returns),
        jobsDecided: num(totals?.jobs),
        passedFirstTime: num(firstTime?.passed_first_time),
        awaitingQc: num(waiting?.awaiting),
        qcPhotos: num(photos?.photos),
        recent: recent.map((row) => ({
          id: row.id,
          jobId: row.job_id,
          jobCode: row.job_code,
          vehicle: row.vehicle_label,
          outcome: row.outcome === 'delivery' ? 'passed' : 'returned',
          reason: row.reason,
          actorId: row.actor_id,
          actorName: row.actor_name,
          actorRole: row.actor_role,
          at: new Date(row.ts).toISOString(),
          photos: num(row.photos),
        })),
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
      const job = await findOne(tx, def('jobs'), jobId)
      const { storageKey, sizeBytes } = await deps.mediaStore.save({
        orgId: principal.orgId,
        mimeType: photo.mimeType,
        bytes: photo.bytes,
      })
      const [row] = await tx
        .insert(workshopPhotos)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: (job.branchId as string | null) ?? principal.branchId,
          purpose: 'qc',
          jobCardId: String(job.id),
          caption,
          storageKey,
          mimeType: photo.mimeType,
          sizeBytes,
          uploadedBy: principal.userId,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Workshop photo')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'workshop_photo',
        entityId: row.id,
        after: row,
        ...metaOf(request),
      })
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
    const row = await withTenant(deps.db, principal, (tx) => findOne(tx, def('workshopPhotos'), id))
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
    const photo = await withTenant(deps.db, principal, async (tx) => {
      const [row] = await tx
        .select()
        .from(workshopPhotos)
        .where(and(eq(workshopPhotos.id, id), isNull(workshopPhotos.deletedAt)))
        .limit(1)
      if (!row) throw notFound('Workshop photo')
      return row
    })
    try {
      /* The unconfigured scorer refuses whatever it is given, so the bytes are
       * only read off disk for a transport that would look at them. */
      const chunks: Buffer[] = []
      if (deps.vision.name !== 'unconfigured') {
        for await (const chunk of await deps.mediaStore.read(photo.storageKey, principal.orgId)) chunks.push(chunk as Buffer)
      }
      return await deps.vision.score({ photoId: photo.id, mimeType: photo.mimeType, bytes: Buffer.concat(chunks) })
    } catch (error) {
      if (error instanceof VisionScorerUnavailable) return unavailable(reply, request, error)
      throw error
    }
  })
}
