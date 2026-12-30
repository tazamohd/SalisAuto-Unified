/** Part warranties (GL-07): recording a replaced part on its job card, the
 *  photos of the new and the old part, closing the part line, supplier/OEM
 *  claims and the garage's photo rule.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `part-warranties.repository.ts`; the grants (`jobcards`, `procurement`,
 *  `settings:e`) are checked by the route. The "why" of the photo rule and
 *  of the close's locking is written at the top of `routes/part-warranties.ts`.
 *
 *  Every lookup runs under the caller's RLS, so another tenant's job card,
 *  line, invoice line, part or supplier is a 404 — never a 403.
 */
import { ulid } from 'ulid'
import {
  PART_PHOTO_PURPOSE,
  PART_WARRANTY_PHOTOS_FLAG,
  missingPartPhotos,
  type PartPhotoKind,
  type PartWarrantyClaimCreate,
  type PartWarrantyClaimTransition,
  type PartWarrantyCreate,
  type PartWarrantySettings,
} from '@salis/contract'
import { checkTransition } from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import { nextDocumentCode } from '../../db/document-sequences'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, notFound, ruleViolated } from '../../http/errors'
import { findOne } from '../../query'
import { collectionByKey } from '../../registry'
import type { MediaStore } from '../../storage/media'
import type { AcceptedPhoto } from '../../storage/workshop-photos'
import { assertTransition } from '../../writers/writers'
import * as repo from './part-warranties.repository'
import type { ClaimRow, PhotoRow, WarrantyRow } from './part-warranties.repository'

export type { ClaimRow, PhotoRow, WarrantyRow } from './part-warranties.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** What the photo rule says, as `GET`/`PUT /part-warranty-settings` answer it. */
export interface PhotoRule {
  photosRequired: boolean
  configured: boolean
}

function collectionDef(key: string) {
  const found = collectionByKey(key)
  if (!found) throw new Error(`collection "${key}" is not registered`)
  return found
}

const PHOTO_WORDS: Readonly<Record<PartPhotoKind, string>> = {
  new: 'a photo of the new part before fitting',
  old: 'a photo of the old part removed',
}

/* ─────────────────────────────────────────────────────────── photo rule */

/** The stored flag, or null when the garage has configured nothing. */
async function photosFlag(tx: Tx, orgId: string): Promise<boolean | null> {
  const row = await repo.findPhotosFlag(tx, orgId)
  return row ? row.enabled : null
}

async function photoCounts(tx: Tx, partWarrantyId: string): Promise<Record<PartPhotoKind, number>> {
  const rows = await repo.countPhotosByPurpose(tx, partWarrantyId)
  const byPurpose = new Map(rows.map((r) => [r.purpose, Number(r.n)]))
  return {
    new: byPurpose.get(PART_PHOTO_PURPOSE.new) ?? 0,
    old: byPurpose.get(PART_PHOTO_PURPOSE.old) ?? 0,
  }
}

/** `configured: false` is the absent row: photos are optional. */
export async function photoRule(tx: Tx, principal: Principal): Promise<PhotoRule> {
  const stored = await photosFlag(tx, principal.orgId)
  return { photosRequired: stored === true, configured: stored !== null }
}

/** Switches the photo rule: updates the garage's flag row, or creates it. */
export async function setPhotoRule(
  tx: Tx,
  principal: Principal,
  input: PartWarrantySettings,
  meta: AuditMeta = {},
): Promise<PhotoRule> {
  const existing = await repo.lockPhotosFlag(tx, principal.orgId)
  const row = existing
    ? await repo.updateFlag(tx, existing.id, {
        enabled: input.photosRequired,
        source: 'override',
        updatedBy: principal.userId,
        updatedAt: new Date(),
      })
    : await repo.insertFlag(tx, {
        id: ulid(),
        orgId: principal.orgId,
        branchId: null,
        featureKey: PART_WARRANTY_PHOTOS_FLAG,
        enabled: input.photosRequired,
        source: 'override',
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })
  if (!row) throw notFound('Feature flag')
  await writeAudit(tx, {
    actor: principal,
    action: existing ? 'update' : 'create',
    entity: 'feature_flag',
    entityId: row.id,
    ...(existing ? { before: existing } : {}),
    after: row,
    ...meta,
  })
  return { photosRequired: row.enabled, configured: true }
}

/* ─────────────────────────────────────────────────────────── part lines */

/** The part line, locked for the rest of the transaction. RLS decides
 *  visibility, so a row the caller may not see is a 404 here too. */
async function lockWarranty(tx: Tx, id: string): Promise<WarrantyRow> {
  const row = await repo.lockWarranty(tx, id)
  if (!row) throw notFound('Part warranty')
  return row
}

/** A part or supplier the body names must be one the caller can see; RLS
 *  decides, so another tenant's id is the same 404 as one that never existed. */
async function requirePart(tx: Tx, id: string): Promise<void> {
  const row = await repo.findPartId(tx, id)
  if (!row) throw notFound('Part')
}

async function requireSupplier(tx: Tx, id: string): Promise<void> {
  const row = await repo.findSupplierId(tx, id)
  if (!row) throw notFound('Supplier')
}

/** Records a replaced part on a job card. The line takes its job card,
 *  vehicle and customer from the job card in the URL — never from a body. */
export async function createWarranty(
  tx: Tx,
  principal: Principal,
  jobRef: string,
  body: PartWarrantyCreate,
  meta: AuditMeta = {},
): Promise<WarrantyRow> {
  const job = await findOne(tx, collectionDef('jobs'), jobRef)
  const jobCardId = String(job.id)
  if (job.stage === 'closed') {
    throw conflict('This job card is closed. A part fitted on a later visit belongs on that visit’s job card.')
  }

  let partNumber = body.partNumber
  let partName = body.partName
  if (body.invoiceLineId) {
    const line = await repo.findInvoiceLineOnJobCard(tx, body.invoiceLineId, jobCardId)
    /* A line on another job card's invoice is as absent as one in another
     * tenant: the warranty must name what this car was billed for. */
    if (!line) throw notFound('Invoice line')
    if (line.kind !== 'part') throw ruleViolated('Only a part line on the invoice carries a part warranty.', 'invoiceLineId')
    partNumber ??= line.partSku ?? undefined
    partName ??= line.description
  }
  if (!partNumber) throw badRequest('The invoice line has no part number; enter the part number as invoiced.', 'partNumber')
  if (!partName) throw badRequest('Name the part.', 'partName')
  if (body.partId) await requirePart(tx, body.partId)
  if (body.supplierId) await requireSupplier(tx, body.supplierId)

  const row = await repo.insertWarranty(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: (job.branchId as string | null) ?? principal.branchId,
    jobCardId,
    jobCardCode: String(job.code),
    vehicleId: (job.vehicleId as string | null) ?? null,
    vehicleLabel: String(job.vehicleLabel),
    customerId: (job.customerId as string | null) ?? null,
    invoiceLineId: body.invoiceLineId ?? null,
    partId: body.partId ?? null,
    supplierId: body.supplierId ?? null,
    partNumber,
    partName,
    serialNumber: body.serialNumber ?? null,
    manufactureDate: body.manufactureDate ?? null,
    warrantyStart: body.warrantyStart,
    warrantyEnd: body.warrantyEnd,
    labourWarrantyEnd: body.labourWarrantyEnd ?? null,
    status: 'pending',
    notes: body.notes ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Part warranty')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'part_warranty',
    entityId: row.id,
    after: row,
    ...meta,
  })
  return row
}

/** Stores a photo of the new or the old part. Only while the line is open —
 *  a photo of the new part "before fitting" taken after the line closed would
 *  not be one. The line is locked first, so a photo cannot land mid-close. */
export async function addPhoto(
  tx: Tx,
  principal: Principal,
  mediaStore: MediaStore,
  id: string,
  kind: PartPhotoKind,
  caption: string | null,
  photo: AcceptedPhoto,
  meta: AuditMeta = {},
): Promise<PhotoRow> {
  const warranty = await lockWarranty(tx, id)
  if (warranty.status !== 'pending') {
    throw conflict('This part line is already closed; its photos are part of the record.')
  }
  const { storageKey, sizeBytes } = await mediaStore.save({
    orgId: principal.orgId,
    mimeType: photo.mimeType,
    bytes: photo.bytes,
  })
  const row = await repo.insertPhoto(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: warranty.branchId ?? principal.branchId,
    purpose: PART_PHOTO_PURPOSE[kind],
    jobCardId: String(warranty.jobCardId),
    partWarrantyId: String(warranty.id),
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

/** Closes the part line (pending -> fitted). When the garage's photo rule is
 *  on, a line without both photos is refused with a 422 naming what is
 *  missing. The line is locked and moved with a conditional update, so two
 *  closes produce one fitted line and one conflict. */
export async function closeWarranty(
  tx: Tx,
  principal: Principal,
  id: string,
  meta: AuditMeta = {},
): Promise<WarrantyRow> {
  const warranty = await lockWarranty(tx, id)
  if (warranty.status === 'fitted') throw conflict('This part line is already closed.')
  assertTransition('partWarranty', String(warranty.status), 'fitted')

  const required = (await photosFlag(tx, principal.orgId)) === true
  const missing = missingPartPhotos(required, await photoCounts(tx, String(warranty.id)))
  if (missing.length > 0) {
    throw ruleViolated(
      `This garage requires part photos before a part line is closed. Add ${missing.map((k) => PHOTO_WORDS[k]).join(' and ')}.`,
      'photos',
    )
  }

  const closed = await repo.markFitted(tx, String(warranty.id), {
    status: 'fitted',
    fittedAt: new Date(),
    fittedBy: principal.userId,
    updatedBy: principal.userId,
    updatedAt: new Date(),
  })
  if (!closed) throw conflict('This part line is already closed.')
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'part_warranty',
    entityId: closed.id,
    before: warranty,
    after: closed,
    reason: required ? 'part fitted; required photos present' : 'part fitted',
    ...meta,
  })
  return closed
}

/* ─────────────────────────────────────────────────────────────── claims */

/** Raises a draft claim against the supplier or the OEM, on a fitted part. */
export async function raiseClaim(
  tx: Tx,
  principal: Principal,
  id: string,
  body: PartWarrantyClaimCreate,
  meta: AuditMeta = {},
): Promise<ClaimRow> {
  const warranty = await findOne(tx, collectionDef('partWarranties'), id)
  if (warranty.status !== 'fitted') {
    throw ruleViolated('A claim is raised on a part that was fitted. Close the part line first.', 'status')
  }
  let supplierId: string | null = null
  if (body.claimAgainst === 'supplier') {
    supplierId = body.supplierId ?? (warranty.supplierId as string | null) ?? null
    if (!supplierId) throw badRequest('Choose the supplier the claim is against.', 'supplierId')
    await requireSupplier(tx, supplierId)
  }
  const claimNumber = await nextDocumentCode(tx, 'PWC', { yearly: false })
  const row = await repo.insertClaim(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: (warranty.branchId as string | null) ?? principal.branchId,
    claimNumber,
    partWarrantyId: String(warranty.id),
    claimAgainst: body.claimAgainst,
    supplierId,
    oemName: body.claimAgainst === 'oem' ? (body.oemName ?? null) : null,
    reason: body.reason,
    status: 'draft',
    claimedHalalas: body.claimedHalalas ?? 0,
    externalReference: body.externalReference ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Warranty claim')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'part_warranty_claim',
    entityId: row.id,
    after: row,
    ...meta,
  })
  return row
}

/** Moves a claim along its lifecycle, stamping the moment each step
 *  happened. The claim is locked, and the update only lands if the status
 *  is still the one that was checked. */
export async function transitionClaim(
  tx: Tx,
  principal: Principal,
  id: string,
  body: PartWarrantyClaimTransition,
  meta: AuditMeta = {},
): Promise<ClaimRow> {
  const resolved = await findOne(tx, collectionDef('partWarrantyClaims'), id)
  const claim = await repo.lockClaim(tx, String(resolved.id))
  if (!claim) throw notFound('Warranty claim')
  if (claim.status === body.to) throw conflict(`This claim is already ${body.to}.`)
  const failure = checkTransition('partWarrantyClaim', claim.status, body.to, { allowSame: false })
  if (failure) throw ruleViolated(failure.message, 'to')

  const now = new Date()
  const moved = await repo.moveClaim(tx, claim.id, claim.status, {
    status: body.to,
    ...(body.to === 'submitted' ? { submittedAt: now } : {}),
    ...(body.to === 'accepted' || body.to === 'rejected' ? { decidedAt: now } : {}),
    ...(body.to === 'settled'
      ? { settledAt: now, settlementKind: body.settlementKind, recoveredHalalas: body.recoveredHalalas ?? null }
      : {}),
    ...(body.notes ? { decisionNotes: body.notes } : {}),
    ...(body.externalReference ? { externalReference: body.externalReference } : {}),
    updatedBy: principal.userId,
    updatedAt: now,
  })
  if (!moved) throw conflict('This claim changed while you were moving it. Reload and try again.')
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'part_warranty_claim',
    entityId: moved.id,
    before: claim,
    after: moved,
    reason: body.notes ?? null,
    ...meta,
  })
  return moved
}
