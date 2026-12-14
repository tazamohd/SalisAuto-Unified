/** Estimate videos rules: recording an uploaded walkthrough clip against an
 *  estimate, reading one clip's row for streaming, and the Video Estimates
 *  summary.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `estimate-videos.repository.ts`. The route has already checked the
 *  `estimates` grant and the file's type and size before any of this runs.
 *  The "why" — the media store, who may upload, staff-only — is written at
 *  the top of `routes/estimate-videos.ts`.
 */
import { ulid } from 'ulid'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { notFound } from '../../http/errors'
import { findOne } from '../../query'
import { collectionByKey } from '../../registry'
import type { MediaStore } from '../../storage/media'
import * as repo from './estimate-videos.repository'

export type { EstimateVideoRow } from './estimate-videos.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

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

/** Store the clip's bytes and record it against the estimate. */
export async function recordEstimateVideo(
  tx: Tx,
  principal: Principal,
  mediaStore: MediaStore,
  estimateId: string,
  upload: { mimeType: string; bytes: Buffer; caption: string | undefined },
  meta: AuditMeta = {},
): Promise<repo.EstimateVideoRow> {
  /* Under the caller's RLS: another tenant's estimate 404s here, before a
   * byte is written. */
  const estimate = await findOne(tx, estimatesDef(), estimateId)
  const { storageKey, sizeBytes } = await mediaStore.save({
    orgId: principal.orgId,
    mimeType: upload.mimeType,
    bytes: upload.bytes,
  })
  const id = ulid()
  const row = await repo.insertEstimateVideo(tx, {
    id,
    orgId: principal.orgId,
    branchId: (estimate.branchId as string | null) ?? principal.branchId,
    estimateId: String(estimate.id),
    storageKey,
    mimeType: upload.mimeType,
    sizeBytes,
    caption: upload.caption?.trim() || null,
    uploadedBy: principal.userId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Estimate video')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'estimate_video',
    entityId: id,
    /* The storage key is kept out of the audit payload too — it is a
     * server-side pointer, not a fact about the estimate. */
    after: { estimateId: row.estimateId, mimeType: row.mimeType, sizeBytes: row.sizeBytes, caption: row.caption },
    ...meta,
  })
  return row
}

/** One clip's row, under the caller's RLS: another tenant's clip is a 404. */
export function findEstimateVideo(tx: Tx, id: string): Promise<Record<string, unknown>> {
  return findOne(tx, videosDef(), id)
}

export async function videoEstimateSummary(tx: Tx) {
  const totals = await repo.videoTotals(tx)
  const byStatus = await repo.estimatesWithVideoByStatus(tx)
  const list = await repo.estimatesWithVideo(tx, VIDEO_ESTIMATE_ROW_LIMIT + 1)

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
}
