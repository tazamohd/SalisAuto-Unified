/** Delivery sign-off rules: one signature per job card, the bytes stored
 *  before the row is written, the audit row, and the workshop-flow step that
 *  closes a card signed off after its invoice was paid.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route). Queries live in `delivery.repository.ts`. The route has already
 *  checked the `jobcards` grant and the upload itself (type, size) before any
 *  of this runs, and presents the rows this returns; the "why" is written at
 *  the top of `routes/delivery.ts`.
 */
import { ulid } from 'ulid'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound } from '../../http/errors'
import { findOne } from '../../query'
import { collectionByKey } from '../../registry'
import type { MediaStore } from '../../storage/media'
import type { autoAdvanceJob } from '../stage-gates/stage-gates.service'
import * as repo from './delivery.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

function signoffsDef() {
  const found = collectionByKey('deliverySignoffs')
  if (!found) throw new Error('collection "deliverySignoffs" is not registered')
  return found
}

function jobsDef() {
  const found = collectionByKey('jobs')
  if (!found) throw new Error('collection "jobs" is not registered')
  return found
}

/** Moves a job card one stage on by itself — `autoAdvanceJob` in
 *  `modules/stage-gates/stage-gates.service.ts`, handed in by the route under
 *  the same name (as `routes/estimates.ts` hands it to its service), so the
 *  route still names the workshop flow it drives. */
export type AdvanceSignedOffJob = typeof autoAdvanceJob

/** The uploaded signature, already checked by the route. */
export interface SignatureUpload {
  mimeType: string
  bytes: Buffer
}

/** Captures the customer's sign-off on a job card: stores the bytes, writes
 *  the row and its audit entry, then lets the workshop flow close the card. */
export async function captureSignoff(
  tx: Tx,
  principal: Principal,
  mediaStore: MediaStore,
  jobCardIdParam: string,
  upload: SignatureUpload,
  autoAdvanceJob: AdvanceSignedOffJob,
  meta: AuditMeta = {},
): Promise<Record<string, unknown>> {
  /* Under the caller's own RLS: a job card not visible to them (wrong
   * tenant, wrong branch) 404s here rather than at the insert's foreign
   * key. */
  const job = await findOne(tx, jobsDef(), jobCardIdParam)
  const jobCardId = String(job.id)

  const customerName = await repo.lockJobCustomerName(tx, jobCardId)
  if (customerName === undefined) throw notFound('Job card')

  const existing = await repo.findLiveSignoffForJob(tx, jobCardId)
  if (existing) {
    throw conflict('A signature has already been captured for this job card.')
  }

  const { storageKey, sizeBytes } = await mediaStore.save({
    orgId: principal.orgId,
    mimeType: upload.mimeType,
    bytes: upload.bytes,
  })

  const row = await repo.insertSignoff(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: principal.branchId,
    jobCardId,
    signedByName: customerName,
    agreedAt: new Date(),
    checklist: {},
    odometerOut: null,
    storageKey,
    mimeType: upload.mimeType,
    sizeBytes,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Delivery sign-off')

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'delivery_signoff',
    entityId: String((row as { id: string }).id),
    after: row as Record<string, unknown>,
    ...meta,
  })
  /* Workshop flow: signed off after the invoice was paid closes the card. */
  await autoAdvanceJob(tx, principal, jobCardId, 'invoiced', 'closed', 'delivery signed off', meta)
  return row as Record<string, unknown>
}

/** A sign-off row the caller can see; another tenant's id is a 404. */
export function loadSignoff(tx: Tx, id: string) {
  return findOne(tx, signoffsDef(), id)
}
