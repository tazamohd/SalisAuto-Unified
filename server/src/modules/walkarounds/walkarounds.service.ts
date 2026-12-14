/** Walkarounds rules: recording a vehicle's condition at handover (with the
 *  odometer reading it carries), attaching the photos that evidence it, and
 *  the summary that names what is not tracked.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `walkarounds.repository.ts`. The route has already checked the `jobcards`
 *  grant and accepted the photo before any of this runs. The "why" is written
 *  at the top of `routes/workshop-ops/walkarounds.ts`.
 */
import { ulid } from 'ulid'
import type { z } from 'zod'
import type { walkaroundCreate } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { notFound } from '../../http/errors'
import { recordOdometerReading } from '../../odometer'
import { findOne } from '../../query'
import { collectionByKey, type CollectionDef } from '../../registry'
import type { MediaStore } from '../../storage/media'
import * as repo from './walkarounds.repository'

export type { WalkaroundPhotoRow, WalkaroundRow } from './walkarounds.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

function def(key: string): CollectionDef {
  const found = collectionByKey(key)
  if (!found) throw new Error(`collection "${key}" is not registered`)
  return found
}

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/** Record a walkaround against a job card, a vehicle, or both. */
export async function recordWalkaround(
  tx: Tx,
  principal: Principal,
  body: z.infer<typeof walkaroundCreate>,
  meta: AuditMeta = {},
): Promise<repo.WalkaroundRow> {
  let jobCardId: string | null = null
  let vehicleId: string | null = body.vehicleId ?? null
  let vehicleLabel = ''
  let branchId = principal.branchId
  if (body.jobCardId) {
    const job = await findOne(tx, def('jobs'), body.jobCardId)
    jobCardId = String(job.id)
    vehicleId = vehicleId ?? ((job.vehicleId as string | null) ?? null)
    vehicleLabel = String(job.vehicleLabel ?? '')
    branchId = (job.branchId as string | null) ?? branchId
  }
  if (vehicleId) {
    const vehicle = await repo.findVehicleLabelParts(tx, vehicleId)
    if (!vehicle) throw notFound('Vehicle')
    vehicleLabel = vehicleLabel || `${vehicle.makeModel} · ${vehicle.plate}`
  }

  const row = await repo.insertWalkaround(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId,
    jobCardId,
    vehicleId,
    vehicleLabel,
    kind: body.kind,
    odometerKm: body.odometerKm ?? null,
    fuelEighths: body.fuelEighths ?? null,
    damage: body.damage,
    damageCount: body.damage.length,
    notes: body.notes ?? null,
    recordedBy: principal.userId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Walkaround')
  /* Walkaround is the second odometer capture point. A reading recorded here
   * also moves the vehicle's latest known mileage and, if it is a rollback,
   * is refused unless the body carried a supervisor override. */
  if (typeof body.odometerKm === 'number' && vehicleId) {
    await recordOdometerReading(tx, principal, {
      vehicleId,
      jobCardId,
      source: 'walkaround',
      km: body.odometerKm,
      override: body.odometerOverride ?? null,
    })
  }
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'vehicle_walkaround',
    entityId: row.id,
    after: row,
    ...meta,
  })
  return row
}

/** Store a photo's bytes and record it against the walkaround. */
export async function addWalkaroundPhoto(
  tx: Tx,
  principal: Principal,
  mediaStore: MediaStore,
  walkaroundId: string,
  photo: { mimeType: string; bytes: Buffer; caption: string | null },
  meta: AuditMeta = {},
): Promise<repo.WalkaroundPhotoRow> {
  const walkaround = await findOne(tx, def('vehicleWalkarounds'), walkaroundId)
  const { storageKey, sizeBytes } = await mediaStore.save({
    orgId: principal.orgId,
    mimeType: photo.mimeType,
    bytes: photo.bytes,
  })
  const row = await repo.insertWalkaroundPhoto(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: (walkaround.branchId as string | null) ?? principal.branchId,
    purpose: 'walkaround',
    walkaroundId: String(walkaround.id),
    jobCardId: (walkaround.jobCardId as string | null) ?? null,
    caption: photo.caption,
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

export async function walkaroundSummary(tx: Tx) {
  const totals = await repo.walkaroundTotals(tx)
  const photos = await repo.walkaroundPhotoCount(tx)
  return {
    walkarounds: num(totals?.total),
    checkin: num(totals?.checkin),
    checkout: num(totals?.checkout),
    withDamage: num(totals?.with_damage),
    damageMarks: num(totals?.marks),
    photos: num(photos?.photos),
    /** Nothing sends a walkaround to a customer, and nothing reviews one. */
    sharingTracked: false,
    reviewTracked: false,
  }
}
