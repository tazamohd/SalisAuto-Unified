/** Vehicle storage rules: checking a vehicle or tyre set into a slot,
 *  releasing it with its fee, and the storage summary.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `vehicle-storage.repository.ts`; the `vehicles` grant is checked by the
 *  route. The "why" — the rate copied at check-in, the fee recorded but never
 *  invoiced, one item per slot — is written at the top of
 *  `routes/workshop-ops/vehicle-storage.ts`.
 */
import { ulid } from 'ulid'
import { storageFeeHalalas, type StorageCheckInBody } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { assertTransition } from '../../writers/writers'
import * as repo from './vehicle-storage.repository'
import type { StoredItemRow } from './vehicle-storage.repository'

export type { StoredItemRow } from './vehicle-storage.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/* ────────────────────────────────────────────────────────────── check in */

/** The slot is locked first, so two counters cannot put two items in it; the
 *  partial unique indexes in 0029 back that up. */
export async function checkIn(
  tx: Tx,
  principal: Principal,
  body: StorageCheckInBody,
  meta: AuditMeta = {},
): Promise<StoredItemRow> {
  const slot = await repo.lockLiveSlot(tx, body.slotId)
  if (!slot) throw notFound('Storage slot')
  if (slot.status !== 'active') throw ruleViolated(`Slot ${slot.code} is closed.`, 'slotId')
  if (slot.kind === 'tyre' && body.kind === 'vehicle') {
    throw ruleViolated(`Slot ${slot.code} is a tyre rack; a vehicle cannot be stored in it.`, 'slotId')
  }
  if (slot.kind === 'vehicle' && body.kind === 'tyre_set') {
    throw ruleViolated(`Slot ${slot.code} is a vehicle bay; store tyre sets on a rack.`, 'slotId')
  }
  const occupant = await repo.findOccupant(tx, slot.id)
  if (occupant) throw conflict(`Slot ${slot.code} already holds ${occupant.label}.`)

  /* The item, under the caller's RLS; its label and owner are copied from
   * the record, never typed. */
  let label: string
  let customerId: string | null = null
  let vehicleId: string | null = null
  let tyreSetId: string | null = null
  if (body.kind === 'vehicle') {
    const vehicle = await repo.findLiveVehicle(tx, body.vehicleId as string)
    if (!vehicle) throw notFound('Vehicle')
    vehicleId = vehicle.id
    customerId = vehicle.customerId ?? null
    label = `${vehicle.makeModel} · ${vehicle.plate}`
  } else {
    const set = await repo.findLiveTyreSet(tx, body.tyreSetId as string)
    if (!set) throw notFound('Tyre set')
    if (set.status === 'disposed') throw ruleViolated('A disposed tyre set cannot be stored.', 'tyreSetId')
    const owner = await repo.findVehicleOwner(tx, set.vehicleId)
    tyreSetId = set.id
    customerId = owner?.customerId ?? null
    label = `${set.label} · ${set.vehicleLabel}`
  }
  const already = await repo.findStoredItemFor(tx, vehicleId, tyreSetId)
  if (already) throw conflict(`${label} is already in storage.`)

  /* The slot's daily rate is copied onto the stay, so a later rate change never
   * re-prices a car already stored. */
  const row = await repo.insertStoredItem(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: slot.branchId ?? principal.branchId,
    slotId: slot.id,
    kind: body.kind,
    vehicleId,
    tyreSetId,
    customerId,
    label,
    status: 'stored',
    checkedInAt: new Date(),
    dailyRateHalalas: body.dailyRateHalalas ?? slot.dailyRateHalalas,
    notes: body.notes ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Stored item')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'stored_item',
    entityId: row.id,
    after: row,
    ...meta,
  })
  return row
}

/* ─────────────────────────────────────────────────────────────── release */

/** Every started day counts, integer halalas in and out (`storageFeeHalalas`). */
export async function release(tx: Tx, principal: Principal, id: string, meta: AuditMeta = {}): Promise<StoredItemRow> {
  const before = await repo.lockLiveStoredItem(tx, id)
  if (!before) throw notFound('Stored item')
  if (before.status !== 'stored') throw ruleViolated('This item was already released.', 'status')
  assertTransition('storedItem', before.status, 'released')

  const checkedOutAt = new Date()
  const feeHalalas = storageFeeHalalas(new Date(before.checkedInAt), checkedOutAt, before.dailyRateHalalas)
  const after = await repo.updateStoredItemAtVersion(tx, before.id, before.version, {
    status: 'released',
    checkedOutAt,
    feeHalalas,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This item changed since you loaded it.')
  await writeAudit(tx, {
    actor: principal,
    action: 'release',
    entity: 'stored_item',
    entityId: after.id,
    before: { status: before.status },
    after: { status: after.status, checkedOutAt: after.checkedOutAt, feeHalalas: after.feeHalalas },
    ...meta,
  })
  return after
}

/* ────────────────────────────────────────────────────────────── summary */

export async function summary(tx: Tx) {
  const slots = await repo.slotTotals(tx)
  const items = await repo.itemTotals(tx)
  return {
    slots: num(slots?.total),
    activeSlots: num(slots?.active),
    occupiedSlots: num(slots?.occupied),
    freeSlots: num(slots?.free),
    stored: num(items?.stored),
    storedVehicles: num(items?.vehicles),
    storedTyreSets: num(items?.tyre_sets),
    released: num(items?.released),
    accruedHalalas: num(items?.accrued),
    recordedFeesHalalas: num(items?.recorded),
    /** Storage fees are recorded on the stay; nothing invoices them yet. */
    invoiced: false,
  }
}
