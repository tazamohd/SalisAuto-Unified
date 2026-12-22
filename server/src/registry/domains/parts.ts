/** Parts: the parts catalogue and warehouse zones.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import * as s from '../../db/schema'
import { count, meta, sarString } from '../../present'
import { define, type CollectionDef } from '../types'

export const PARTS_COLLECTIONS: readonly CollectionDef[] = [
  /* ----------------------------------------------------------------- parts */
  define({
    key: 'parts',
    path: 'inventory',
    table: s.parts,
    module: 'inventory',
    entity: 'part',
    search: ['name', 'sku'],
    sortable: ['name', 'sku', 'onHand', 'priceHalalas', 'createdAt'],
    filterable: ['backorderable'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'sku',
    writable: true,
    present: (row) => ({
      ...meta(row),
      name: row.name,
      sku: row.sku,
      stock: count(row.onHand),
      reorder: count(row.reorderLevel),
      price: sarString(row.priceHalalas),
      priceHalalas: count(row.priceHalalas),
      costHalalas: row.costHalalas ?? null,
      /* Whether that cost is an estimate (task 3.3.1, decision D2): a part
       *  with no cost of its own takes the price it was last bought for. */
      costIsEstimated: row.costIsEstimated,
      reserved: count(row.reserved),
      available: count(row.onHand) - count(row.reserved),
      /* Which bay this part is put away in (BLK-004). The zone code rather
       * than a ULID, because that is what the floor and `InternalWarehouse.tsx`
       * group on, and a composite FK keeps it honest. Null until the part is
       * put away. */
      zoneCode: row.zoneCode ?? null,
    }),
  }),

  /* Warehouse zones (BLK-004) — the bays stock is put away in, which
   * `InternalWarehouse.tsx` rendered as a hardcoded six-row array with
   * invented capacity, utilisation and item counts.
   *
   * What is presented here is only what the zone row records. There is no
   * `itemCount` and no `utilization` field, deliberately: those are facts
   * about stock, and the screen derives them by grouping `parts` on
   * `zoneCode`, so they cannot drift from the inventory they describe.
   * `capacityUnits` is recorded, because how big a bay is is a property of
   * the bay and nothing in the ledger knows it.
   *
   * Writable through the generic router under `inventory` — the same module
   * as the parts it holds — with one lifecycle move (active <-> maintenance)
   * as an ordinary field write, so no bespoke router is needed. */
  define({
    key: 'warehouseZones',
    path: 'warehouse-zones',
    table: s.warehouseZones,
    module: 'inventory',
    entity: 'warehouse_zone',
    search: ['code', 'name', 'nameAr'],
    sortable: ['code', 'name', 'capacityUnits', 'status', 'createdAt'],
    filterable: ['status', 'kind'],
    defaultSort: { column: 'code', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      name: row.name,
      nameAr: row.nameAr ?? null,
      kind: row.kind,
      capacityUnits: count(row.capacityUnits),
      status: row.status,
      maintenanceSince: row.maintenanceSince
        ? new Date(row.maintenanceSince as string | Date).toISOString()
        : null,
      notes: row.notes ?? null,
    }),
  }),
]
