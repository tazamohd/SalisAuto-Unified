/** Vehicle & tyre storage — check-in, release and the storage summary
 *  (BLK-013 wave 2 · pack AC).
 *
 *  `Vehicle-Storage` was a zero-stat kit. Slots are a generic collection
 *  (`storageSlots`); a stay is written here, because checking in has to lock
 *  the slot and releasing has to compute the fee.
 *
 *  **Money.** A slot carries a daily rate in halalas; the rate is copied onto
 *  the stay at check-in so a later rate change never re-prices a car already
 *  stored. At release the fee is `storageFeeHalalas` — every started day
 *  counts, integer halalas in and out. The fee is a RECORDED charge: nothing
 *  here raises an invoice for it, and the summary says so (`invoiced: false`)
 *  rather than letting the figure read as revenue.
 *
 *  **One item per slot, one slot per item.** Checked under a lock here, and
 *  backed by partial unique indexes in 0029, so two counters cannot put two
 *  cars in one slot or one car in two.
 *
 *  Gated on `vehicles`: `c` to check in, `e` to release, `v` to read — the
 *  counter roles (advisor/frontdesk `vce`) that receive and return cars.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { storageCheckInBody, storageFeeHalalas } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { storageSlots, storedItems, tyreSets, vehicles } from '../../db/schema'
import { withTenant } from '../../db/tenant'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { metaOf, principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import { presentRow, type RouteDeps } from '../collections'
import { def, num, parseBody, rows } from './shared'
import { assertTransition } from '../../writers'

export function registerVehicleStorageRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/vehicle-storage/items', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'c')
    const body = parseBody(storageCheckInBody, request.body, 'Invalid check-in.')

    const created = await withTenant(deps.db, principal, async (tx) => {
      const [slot] = await tx
        .select()
        .from(storageSlots)
        .where(and(eq(storageSlots.id, body.slotId), isNull(storageSlots.deletedAt)))
        .limit(1)
        .for('update')
      if (!slot) throw notFound('Storage slot')
      if (slot.status !== 'active') throw ruleViolated(`Slot ${slot.code} is closed.`, 'slotId')
      if (slot.kind === 'tyre' && body.kind === 'vehicle') {
        throw ruleViolated(`Slot ${slot.code} is a tyre rack; a vehicle cannot be stored in it.`, 'slotId')
      }
      if (slot.kind === 'vehicle' && body.kind === 'tyre_set') {
        throw ruleViolated(`Slot ${slot.code} is a vehicle bay; store tyre sets on a rack.`, 'slotId')
      }
      const [occupant] = await tx
        .select({ label: storedItems.label })
        .from(storedItems)
        .where(and(eq(storedItems.slotId, slot.id), eq(storedItems.status, 'stored'), isNull(storedItems.deletedAt)))
        .limit(1)
      if (occupant) throw conflict(`Slot ${slot.code} already holds ${occupant.label}.`)

      /* The item, under the caller's RLS; its label and owner are copied from
       * the record, never typed. */
      let label: string
      let customerId: string | null = null
      let vehicleId: string | null = null
      let tyreSetId: string | null = null
      if (body.kind === 'vehicle') {
        const [vehicle] = await tx
          .select()
          .from(vehicles)
          .where(and(eq(vehicles.id, body.vehicleId as string), isNull(vehicles.deletedAt)))
          .limit(1)
        if (!vehicle) throw notFound('Vehicle')
        vehicleId = vehicle.id
        customerId = vehicle.customerId ?? null
        label = `${vehicle.makeModel} · ${vehicle.plate}`
      } else {
        const [set] = await tx
          .select()
          .from(tyreSets)
          .where(and(eq(tyreSets.id, body.tyreSetId as string), isNull(tyreSets.deletedAt)))
          .limit(1)
        if (!set) throw notFound('Tyre set')
        if (set.status === 'disposed') throw ruleViolated('A disposed tyre set cannot be stored.', 'tyreSetId')
        const [owner] = await tx
          .select({ customerId: vehicles.customerId })
          .from(vehicles)
          .where(eq(vehicles.id, set.vehicleId))
          .limit(1)
        tyreSetId = set.id
        customerId = owner?.customerId ?? null
        label = `${set.label} · ${set.vehicleLabel}`
      }
      const [already] = await tx
        .select({ id: storedItems.id })
        .from(storedItems)
        .where(
          and(
            eq(storedItems.status, 'stored'),
            isNull(storedItems.deletedAt),
            vehicleId ? eq(storedItems.vehicleId, vehicleId) : eq(storedItems.tyreSetId, tyreSetId as string),
          ),
        )
        .limit(1)
      if (already) throw conflict(`${label} is already in storage.`)

      const [row] = await tx
        .insert(storedItems)
        .values({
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
        .returning()
      if (!row) throw notFound('Stored item')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'stored_item',
        entityId: row.id,
        after: row,
        ...metaOf(request),
      })
      return presentRow(def('storedItems'), principal, row as Record<string, unknown>)
    })
    reply.code(201)
    return created
  })

  app.post('/vehicle-storage/items/:id/release', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'e')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const [before] = await tx
        .select()
        .from(storedItems)
        .where(and(eq(storedItems.id, id), isNull(storedItems.deletedAt)))
        .limit(1)
        .for('update')
      if (!before) throw notFound('Stored item')
      if (before.status !== 'stored') throw ruleViolated('This item was already released.', 'status')
      assertTransition('storedItem', before.status, 'released')

      const checkedOutAt = new Date()
      const feeHalalas = storageFeeHalalas(new Date(before.checkedInAt), checkedOutAt, before.dailyRateHalalas)
      const [after] = await tx
        .update(storedItems)
        .set({ status: 'released', checkedOutAt, feeHalalas, updatedBy: principal.userId })
        .where(and(eq(storedItems.id, before.id), eq(storedItems.version, before.version)))
        .returning()
      if (!after) throw conflict('This item changed since you loaded it.')
      await writeAudit(tx, {
        actor: principal,
        action: 'release',
        entity: 'stored_item',
        entityId: after.id,
        before: { status: before.status },
        after: { status: after.status, checkedOutAt: after.checkedOutAt, feeHalalas: after.feeHalalas },
        ...metaOf(request),
      })
      return presentRow(def('storedItems'), principal, after as Record<string, unknown>)
    })
  })

  app.get('/vehicle-storage/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const [slots] = await rows<{ total: number; active: number; occupied: number; free: number }>(
        tx,
        sql`
          select count(*)::int as total,
                 count(*) filter (where s.status = 'active')::int as active,
                 count(*) filter (where exists (
                   select 1 from ${storedItems} i
                    where i.slot_id = s.id and i.status = 'stored' and i.deleted_at is null))::int as occupied,
                 count(*) filter (where s.status = 'active' and not exists (
                   select 1 from ${storedItems} i
                    where i.slot_id = s.id and i.status = 'stored' and i.deleted_at is null))::int as free
            from ${storageSlots} s
           where s.deleted_at is null
        `,
      )
      /* Accrued is what the stays in storage would cost if released now — the
       * same every-started-day rule `storageFeeHalalas` applies, in SQL, in
       * integer halalas. */
      const [items] = await rows<{
        stored: number
        released: number
        vehicles: number
        tyre_sets: number
        accrued: string | number
        recorded: string | number
      }>(
        tx,
        sql`
          select count(*) filter (where status = 'stored')::int as stored,
                 count(*) filter (where status = 'released')::int as released,
                 count(*) filter (where status = 'stored' and kind = 'vehicle')::int as vehicles,
                 count(*) filter (where status = 'stored' and kind = 'tyre_set')::int as tyre_sets,
                 coalesce(sum(greatest(1, ceil(extract(epoch from (now() - checked_in_at)) / 86400))::bigint
                              * daily_rate_halalas) filter (where status = 'stored'), 0)::bigint as accrued,
                 coalesce(sum(fee_halalas) filter (where status = 'released'), 0)::bigint as recorded
            from ${storedItems}
           where deleted_at is null
        `,
      )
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
    })
  })
}
