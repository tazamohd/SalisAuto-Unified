/** Writers for the pack-AC collections that take generic writes (BLK-013 wave
 *  2) — spread onto the end of `WRITERS` in `writers.ts`.
 *
 *  Each writer only says what is specific to its table. Anything a row states
 *  about ANOTHER row is resolved here under the caller's RLS context — a tyre
 *  set's vehicle, a tyre's set — so a foreign or invisible id is a 404, never a
 *  silent cross-tenant link.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import {
  checklistTemplateCreate,
  checklistTemplateUpdate,
  loanerVehicleCreate,
  loanerVehicleUpdate,
  serviceBayCreate,
  serviceBayUpdate,
  storageSlotCreate,
  storageSlotUpdate,
  tyreCreate,
  tyreSetCreate,
  tyreSetUpdate,
  tyreUpdate,
} from '@salis/contract'
import { serviceBays, storageSlots, tyreSets, vehicles } from '../db/schema'
import type { Tx } from '../db/tenant'
import { notFound } from '../http/errors'
import type { Writer } from './writers'

/** Counted within what the caller can see, the same fallback the zone and
 *  supplier codes use; a collision is the unique index's 409, not a silent
 *  overwrite. */
async function nextCode(tx: Tx, table: typeof serviceBays | typeof storageSlots, prefix: string): Promise<string> {
  const [row] = await tx.select({ value: sql<number>`count(*)::int` }).from(table)
  return `${prefix}-${String((row?.value ?? 0) + 1).padStart(2, '0')}`
}

async function vehicleLabel(tx: Tx, vehicleId: string): Promise<string> {
  const [vehicle] = await tx
    .select({ plate: vehicles.plate, makeModel: vehicles.makeModel })
    .from(vehicles)
    .where(and(eq(vehicles.id, vehicleId), isNull(vehicles.deletedAt)))
    .limit(1)
  if (!vehicle) throw notFound('Vehicle')
  return `${vehicle.makeModel} · ${vehicle.plate}`
}

export const WORKSHOP_OPS_WRITERS: Readonly<Record<string, Writer>> = {
  /* A bay's `blockedSince` is derived from the status move — set when it goes
   * out of service, cleared when it comes back — never typed. */
  serviceBays: {
    create: serviceBayCreate,
    update: serviceBayUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing && !value.code) value.code = await nextCode(ctx.tx, serviceBays, 'BAY')
      if ('status' in value) {
        const wasBlocked = existing?.status === 'blocked'
        if (value.status === 'blocked') {
          value.blockedSince = wasBlocked ? existing?.blockedSince ?? new Date() : new Date()
        } else {
          value.blockedSince = null
        }
      }
      return value
    },
  },

  /* `itemCount` is stored beside `items` and computed here, never accepted —
   * the migration's CHECK refuses a row where they disagree. */
  checklistTemplates: {
    create: checklistTemplateCreate,
    update: checklistTemplateUpdate,
    async toColumns(input) {
      const value = { ...input } as Record<string, unknown>
      if (Array.isArray(value.items)) value.itemCount = value.items.length
      return value
    },
  },

  tyreSets: {
    create: tyreSetCreate,
    update: tyreSetUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) value.vehicleLabel = await vehicleLabel(ctx.tx, String(value.vehicleId))
      return value
    },
  },

  /* The tyre's vehicle is the set's, copied rather than accepted, so a tyre
   * and its set can never disagree about which car they are on. A duplicate
   * position within a set is the partial unique index's 409. */
  tyres: {
    create: tyreCreate,
    update: tyreUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing) {
        const [set] = await ctx.tx
          .select({ id: tyreSets.id, vehicleId: tyreSets.vehicleId })
          .from(tyreSets)
          .where(and(eq(tyreSets.id, String(value.tyreSetId)), isNull(tyreSets.deletedAt)))
          .limit(1)
        if (!set) throw notFound('Tyre set')
        value.vehicleId = set.vehicleId
      }
      return value
    },
  },

  storageSlots: {
    create: storageSlotCreate,
    update: storageSlotUpdate,
    async toColumns(input, ctx, existing) {
      const value = { ...input } as Record<string, unknown>
      if (!existing && !value.code) value.code = await nextCode(ctx.tx, storageSlots, 'SLOT')
      return value
    },
  },

  /* A plate is stored as typed (trimmed by the contract); the unique
   * `(org_id, plate)` index turns a duplicate into a 409 on `plate`. */
  loanerVehicles: {
    create: loanerVehicleCreate,
    update: loanerVehicleUpdate,
    async toColumns(input) {
      return { ...input }
    },
  },
}
