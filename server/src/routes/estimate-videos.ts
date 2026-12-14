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
 *
 *  The rules live in `modules/estimate-videos/estimate-videos.service.ts` and
 *  the queries in `estimate-videos.repository.ts`; this file is the HTTP half.
 */
import type { FastifyInstance } from 'fastify'
import { ESTIMATE_VIDEO_MAX_BYTES, ESTIMATE_VIDEO_MIME_TYPES, estimateVideoCaption } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import type { MediaStore } from '../storage/media'
import { presentRow, type RouteDeps } from './collections'
import * as estimateVideos from '../modules/estimate-videos/estimate-videos.service'

export interface EstimateVideoRouteDeps extends RouteDeps {
  mediaStore: MediaStore
}

function videosDef() {
  const def = collectionByKey('estimateVideos')
  if (!def) throw new Error('collection "estimateVideos" is not registered')
  return def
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
      const row = await estimateVideos.recordEstimateVideo(
        tx,
        principal,
        deps.mediaStore,
        estimateParam,
        { mimeType: file.mimetype, bytes, caption: captionParsed.data },
        metaOf(request),
      )
      return presentRow(videosDef(), principal, row as unknown as Record<string, unknown>)
    })

    reply.code(201)
    return created
  })

  app.get('/estimate-videos/:id/file', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'v')
    const { id } = request.params as { id: string }
    const row = await withTenant(deps.db, principal, (tx) => estimateVideos.findEstimateVideo(tx, id))
    const stream = await deps.mediaStore.read(String(row.storageKey), principal.orgId)
    reply.header('content-type', String(row.mimeType))
    reply.header('content-disposition', 'inline')
    reply.header('cache-control', 'private, max-age=3600')
    return reply.send(stream)
  })

  app.get('/video-estimates', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'v')
    return withTenant(deps.db, principal, (tx) => estimateVideos.videoEstimateSummary(tx))
  })
}
