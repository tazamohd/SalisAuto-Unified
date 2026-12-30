/** Workshop QC rules: the QC results read model, recording a QC photo,
 *  resolving a photo's file, and asking the vision scorer about a photo.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `workshop-qc.repository.ts`. The route has already checked the `jobcards`
 *  grant before any of this runs. Why the QC decisions are read from the
 *  audit trail and why no defect score is stored is written at the top of
 *  `routes/workshop-ops/workshop-qc.ts`.
 */
import { ulid } from 'ulid'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { notFound } from '../../http/errors'
import type { VisionScorer } from '../../integrations/vision'
import { findOne } from '../../query'
import { collectionByKey } from '../../registry'
import type { MediaStore } from '../../storage/media'
import type { AcceptedPhoto } from '../../storage/workshop-photos'
import * as repo from './workshop-qc.repository'
import type { WorkshopPhotoRow } from './workshop-qc.repository'

export type { WorkshopPhotoRow } from './workshop-qc.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

function collection(key: string) {
  const found = collectionByKey(key)
  if (!found) throw new Error(`collection "${key}" is not registered`)
  return found
}

/* ─────────────────────────────────────────────────────────── QC results */

/** The QC decisions and photos the caller can see. The vision status is
 *  added by the route, which holds the integration config. */
export async function results(tx: Tx, limit: number) {
  const totals = await repo.countDecisions(tx)
  const firstTime = await repo.countPassedFirstTime(tx)
  const waiting = await repo.countAwaiting(tx)
  const photos = await repo.countQcPhotos(tx)
  const recent = await repo.listRecentDecisions(tx, limit)

  const decisions = num(totals?.decisions)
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
  }
}

/* ─────────────────────────────────────────────────────────────── photos */

/** Stores a QC photo of a job's work and records it. The job is resolved
 *  under RLS first, so another tenant's job is a 404 before anything is
 *  saved. */
export async function addPhoto(
  tx: Tx,
  principal: Principal,
  mediaStore: MediaStore,
  jobId: string,
  photo: AcceptedPhoto,
  caption: string | null,
  meta: AuditMeta = {},
): Promise<WorkshopPhotoRow> {
  const job = await findOne(tx, collection('jobs'), jobId)
  const { storageKey, sizeBytes } = await mediaStore.save({
    orgId: principal.orgId,
    mimeType: photo.mimeType,
    bytes: photo.bytes,
  })
  const row = await repo.insertPhoto(tx, {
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
  if (!row) throw notFound('Workshop photo')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'workshop_photo',
    entityId: row.id,
    after: row,
    ...meta,
  })
  return row
}

/** A photo's record, for streaming its bytes — walkaround and QC alike. */
export function photoRecord(tx: Tx, id: string): Promise<Record<string, unknown>> {
  return findOne(tx, collection('workshopPhotos'), id)
}

/** A live photo resolved under RLS, so another tenant's photo id is a 404
 *  before the scorer is even consulted. */
export async function photoForScoring(tx: Tx, id: string): Promise<WorkshopPhotoRow> {
  const row = await repo.findLivePhoto(tx, id)
  if (!row) throw notFound('Workshop photo')
  return row
}

/** Asks the vision scorer about a photo. Nothing is stored either way; an
 *  unconfigured scorer throws `VisionScorerUnavailable`, which the route
 *  answers with the 503 envelope. */
export async function scorePhoto(
  photo: WorkshopPhotoRow,
  orgId: string,
  mediaStore: MediaStore,
  vision: VisionScorer,
) {
  /* The unconfigured scorer refuses whatever it is given, so the bytes are
   * only read off disk for a transport that would look at them. */
  const chunks: Buffer[] = []
  if (vision.name !== 'unconfigured') {
    for await (const chunk of await mediaStore.read(photo.storageKey, orgId)) chunks.push(chunk as Buffer)
  }
  return vision.score({ photoId: photo.id, mimeType: photo.mimeType, bytes: Buffer.concat(chunks) })
}
