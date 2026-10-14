/** Video Estimates (BLK-013) — walkthrough clips on real estimates, through the
 *  A1 media store.
 *
 *    POST /estimates/:id/videos       upload one clip (multipart)   estimates:e
 *    GET  /estimate-videos/:id/file   the clip's bytes, streamed     estimates:v
 *    GET  /video-estimates            estimates with clips + totals  estimates:v
 *
 *  **Storage.** Bytes go through `MediaStore` (`storage/media.ts`) exactly as
 *  inspection evidence does — local disk under `MEDIA_STORAGE_DIR`, the org
 *  segment in the path, and a `storageKey` that never leaves the server. Only
 *  the three video containers in `ESTIMATE_VIDEO_MIME_TYPES` are accepted here
 *  (the store itself also takes photos; this route narrows it, it does not
 *  edit it), up to `ESTIMATE_VIDEO_MAX_BYTES`.
 *
 *  **Who.** Uploading is `estimates:e` — the roles that edit an estimate
 *  (owner, manager, advisor, test). The technician holds `estimates:v` only,
 *  so a technician's walkthrough is uploaded by the advisor who owns the
 *  estimate; widening `e` to technicians would also let them edit prices.
 *  Streaming is `estimates:v` under the row's RLS, so another tenant's clip is
 *  a 404, never a 403.
 *
 *  **Staff-only.** `estimate_videos` denies the customer `self` scope (see
 *  `drizzle/0043`): no customer-portal screen presents an estimate's
 *  attachments, and whether a customer viewed a clip is not recorded. The
 *  summary says so with `customerViewingTracked: false` rather than a zero.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { ESTIMATE_VIDEO_MAX_BYTES, ESTIMATE_VIDEO_MIME_TYPES, estimateVideoCaption } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { estimateVideos, estimates } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { findOne } from '../query'
import { requirePermission } from '../security/permissions'
import type { MediaStore } from '../storage/media'
import { presentRow, type RouteDeps } from './collections'

export interface EstimateVideoRouteDeps extends RouteDeps {
  mediaStore: MediaStore
}

/** The per-estimate list is capped like every collection page. */
export const VIDEO_ESTIMATE_ROW_LIMIT = 200

function videosDef() {
  const def = collectionByKey('estimateVideos')
  if (!def) throw new Error('collection "estimateVideos" is not registered')
  return def
}

function estimatesDef() {
  const def = collectionByKey('estimates')
  if (!def) throw new Error('collection "estimates" is not registered')
  return def
}

async function rows<T>(tx: Tx, query: ReturnType<typeof sql>): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

export function registerEstimateVideoRoutes(app: FastifyInstance, deps: EstimateVideoRouteDeps): void {
  /** `?caption=` on the query string rather than a multipart field, for the
   *  reason `inspection.ts` gives: `request.file()` only reliably sees fields
   *  that arrived before the file part. */
  app.post('/estimates/:id/videos', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'e')
    const { id: estimateParam } = request.params as { id: string }
    const captionParsed = estimateVideoCaption.optional().safeParse((request.query as { caption?: string }).caption)
    if (!captionParsed.success) throw badRequest('A caption may not exceed 300 characters.', 'caption')

    const file = await request.file()
    if (!file) throw badRequest('Expected a multipart file upload in field "file".', 'file')
    if (!ESTIMATE_VIDEO_MIME_TYPES.includes(file.mimetype)) {
      throw badRequest(`"${file.mimetype}" is not an accepted video type (MP4, MOV or WebM).`, 'file')
    }
    const bytes = await file.toBuffer()
    if (bytes.byteLength === 0) throw badRequest('The uploaded file is empty.', 'file')
    if (bytes.byteLength > ESTIMATE_VIDEO_MAX_BYTES) {
      throw badRequest(`A video may not exceed ${Math.round(ESTIMATE_VIDEO_MAX_BYTES / (1024 * 1024))} MB.`, 'file')
    }

    const created = await withTenant(deps.db, principal, async (tx) => {
      /* Under the caller's RLS: another tenant's estimate 404s here, before a
       * byte is written. */
      const estimate = await findOne(tx, estimatesDef(), estimateParam)
      const { storageKey, sizeBytes } = await deps.mediaStore.save({
        orgId: principal.orgId,
        mimeType: file.mimetype,
        bytes,
      })
      const id = ulid()
      const [row] = await tx
        .insert(estimateVideos)
        .values({
          id,
          orgId: principal.orgId,
          branchId: (estimate.branchId as string | null) ?? principal.branchId,
          estimateId: String(estimate.id),
          storageKey,
          mimeType: file.mimetype,
          sizeBytes,
          caption: captionParsed.data?.trim() || null,
          uploadedBy: principal.userId,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Estimate video')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'estimate_video',
        entityId: id,
        /* The storage key is kept out of the audit payload too — it is a
         * server-side pointer, not a fact about the estimate. */
        after: { estimateId: row.estimateId, mimeType: row.mimeType, sizeBytes: row.sizeBytes, caption: row.caption },
        ...metaOf(request),
      })
      return presentRow(videosDef(), principal, row as unknown as Record<string, unknown>)
    })

    reply.code(201)
    return created
  })

  app.get('/estimate-videos/:id/file', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'v')
    const { id } = request.params as { id: string }
    const row = await withTenant(deps.db, principal, (tx) => findOne(tx, videosDef(), id))
    const stream = await deps.mediaStore.read(String(row.storageKey), principal.orgId)
    reply.header('content-type', String(row.mimeType))
    reply.header('content-disposition', 'inline')
    reply.header('cache-control', 'private, max-age=3600')
    return reply.send(stream)
  })

  app.get('/video-estimates', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const [totals] = await rows<{ videos: number; estimates: number }>(
        tx,
        sql`
          select count(*)::int as videos, count(distinct ${estimateVideos.estimateId})::int as estimates
            from ${estimateVideos}
           where ${estimateVideos.deletedAt} is null
        `,
      )
      const byStatus = await rows<{ status: string; estimates: number }>(
        tx,
        sql`
          select e.status as status, count(distinct e.id)::int as estimates
            from ${estimates} e
            join ${estimateVideos} v on v.estimate_id = e.id and v.deleted_at is null
           where e.deleted_at is null
           group by 1 order by 1
        `,
      )
      const list = await tx
        .select({
          id: estimates.id,
          code: estimates.code,
          customerName: estimates.customerName,
          vehicleLabel: estimates.vehicleLabel,
          status: estimates.status,
          totalHalalas: estimates.totalHalalas,
          videos: sql<number>`count(${estimateVideos.id})::int`,
          lastUploadAt: sql<string>`max(${estimateVideos.createdAt})`,
        })
        .from(estimates)
        .innerJoin(
          estimateVideos,
          and(eq(estimateVideos.estimateId, estimates.id), isNull(estimateVideos.deletedAt)),
        )
        .where(isNull(estimates.deletedAt))
        .groupBy(estimates.id)
        .orderBy(sql`max(${estimateVideos.createdAt}) desc`, estimates.id)
        .limit(VIDEO_ESTIMATE_ROW_LIMIT + 1)

      return {
        videos: totals?.videos ?? 0,
        estimatesWithVideo: totals?.estimates ?? 0,
        byStatus,
        estimates: list.slice(0, VIDEO_ESTIMATE_ROW_LIMIT).map((row) => ({
          estimateId: row.id,
          code: row.code,
          customerName: row.customerName,
          vehicleLabel: row.vehicleLabel,
          status: row.status,
          totalHalalas: Number(row.totalHalalas),
          videos: row.videos,
          lastUploadAt: new Date(row.lastUploadAt).toISOString(),
        })),
        truncated: list.length > VIDEO_ESTIMATE_ROW_LIMIT,
        /* No customer-facing path serves these clips, so a view is never
         * recorded — named, not zeroed. */
        customerViewingTracked: false,
      }
    })
  })
}
