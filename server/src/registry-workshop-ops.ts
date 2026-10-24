/** The collections of BLK-013 wave 2 · pack AC — workshop operations A.
 *
 *  Kept in its own module and spread onto the end of `COLLECTIONS`
 *  (`registry.ts`), so five packs adding collections at once meet in one line
 *  of the shared file rather than in a hundred.
 *
 *  Module choices, each the narrowest existing module whose holders do the
 *  work, so no cell of the RBAC matrix moves:
 *
 *   - `jobcards` — bays, workshop photos, checklists, walkarounds. These are
 *     facts about a car on the workshop floor, recorded by the people who hold
 *     `jobcards` (technician `ve`, qc `va`, advisor `vcea`, frontdesk `vc`).
 *   - `vehicles` — tyres, storage, loaner cars. These are assets that belong to
 *     a vehicle or ARE a vehicle, and the counter roles that manage them hold
 *     `vehicles` (advisor/frontdesk `vce`, manager `vcedx`).
 *
 *  Every table here denies the `self` scope outright in RLS (0029), so the
 *  customer's `v` on both modules reads an empty set, never a workshop's bays
 *  or courtesy fleet; the app hides the screens from `self` as well.
 *
 *  Read-only collections (`writable` absent) are written only by the bespoke
 *  routes in `routes/workshop-ops/*`, because each of their writes reads other
 *  rows under a lock (a bay, a loaner, a slot) or appends to a ledger.
 */
import type { PgTable } from 'drizzle-orm/pg-core'
import * as s from './db/schema'
import { count, meta, sarString } from './present'
import type { CollectionDef } from './registry'

const define = <T extends PgTable>(
  def: Omit<CollectionDef, 'table' | 'present'> & {
    table: T
    present: (row: T['$inferSelect']) => unknown
  },
): CollectionDef => def as unknown as CollectionDef

const iso = (value: Date | string | null | undefined): string | null =>
  value ? new Date(value).toISOString() : null

const list = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : [])

export const WORKSHOP_OPS_COLLECTIONS: readonly CollectionDef[] = [
  /** Service bays. What a bay records is its own: code, kind, in service or
   *  blocked. Occupancy is NOT presented here — it is derived from the live job
   *  card holding the bay and served by `GET /workshop/bays/board`, so this
   *  list cannot claim a bay is free while a car sits in it. Writable: adding a
   *  bay or blocking one is an ordinary field write (`blockedSince` is derived
   *  from the status by the writer, never posted). */
  define({
    key: 'serviceBays',
    path: 'service-bays',
    table: s.serviceBays,
    module: 'jobcards',
    entity: 'service_bay',
    search: ['code', 'name', 'nameAr'],
    sortable: ['code', 'name', 'status', 'createdAt'],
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
      status: row.status,
      blockedReason: row.blockedReason ?? null,
      blockedSince: iso(row.blockedSince),
      notes: row.notes ?? null,
    }),
  }),

  /** Walkaround and QC photos — metadata only. `url` points at the gated
   *  byte route, relative to the API root like `inspectionMedia`'s; the
   *  `storageKey` never reaches the wire. Uploaded through
   *  `POST /workshop/qc/:jobId/photos` and `POST /vehicle-walkarounds/:id/photos`. */
  define({
    key: 'workshopPhotos',
    path: 'workshop-photos',
    table: s.workshopPhotos,
    module: 'jobcards',
    entity: 'workshop_photo',
    search: ['caption'],
    sortable: ['createdAt'],
    filterable: ['purpose', 'jobCardId', 'walkaroundId', 'partWarrantyId'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      purpose: row.purpose,
      jobCardId: row.jobCardId ?? null,
      walkaroundId: row.walkaroundId ?? null,
      partWarrantyId: row.partWarrantyId ?? null,
      caption: row.caption ?? null,
      mimeType: row.mimeType,
      sizeBytes: count(row.sizeBytes),
      url: `workshop-photos/${row.id}/file`,
    }),
  }),

  /** Checklist templates — the points a checklist walks, in order. Writable;
   *  `itemCount` is computed by the writer from `items`, and the migration's
   *  CHECK refuses a row where the two disagree. */
  define({
    key: 'checklistTemplates',
    path: 'checklist-templates',
    table: s.checklistTemplates,
    module: 'jobcards',
    entity: 'checklist_template',
    search: ['name', 'nameAr'],
    sortable: ['name', 'createdAt'],
    filterable: ['active'],
    defaultSort: { column: 'name', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      name: row.name,
      nameAr: row.nameAr ?? null,
      items: list<{ key: string; label: string; labelAr?: string }>(row.items),
      itemCount: count(row.itemCount),
      active: row.active,
    }),
  }),

  /** Checklists walked on a vehicle or job card. Written by
   *  `POST /vehicle-checklists` and `POST /vehicle-checklists/:id/answers`,
   *  which validate every answer against the template's points. */
  define({
    key: 'vehicleChecklists',
    path: 'vehicle-checklists',
    table: s.vehicleChecklists,
    module: 'jobcards',
    entity: 'vehicle_checklist',
    search: ['templateName', 'vehicleLabel'],
    sortable: ['createdAt', 'completedAt', 'status'],
    filterable: ['status', 'jobCardId', 'vehicleId', 'templateId'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      templateId: row.templateId,
      templateName: row.templateName,
      jobCardId: row.jobCardId ?? null,
      vehicleId: row.vehicleId ?? null,
      vehicleLabel: row.vehicleLabel,
      items: list<{ key: string; label: string; labelAr?: string }>(row.items),
      answers: list<{ key: string; result: string; note?: string }>(row.answers),
      status: row.status,
      passCount: count(row.passCount),
      failCount: count(row.failCount),
      naCount: count(row.naCount),
      completedAt: iso(row.completedAt),
    }),
  }),

  /** Walkarounds — condition at handover. Damage marks are validated against
   *  the contract's zones and kinds on the way in, so the presented array has a
   *  checked shape. Photos are `workshopPhotos` filtered by `walkaroundId`. */
  define({
    key: 'vehicleWalkarounds',
    path: 'vehicle-walkarounds',
    table: s.vehicleWalkarounds,
    module: 'jobcards',
    entity: 'vehicle_walkaround',
    search: ['vehicleLabel', 'notes'],
    sortable: ['createdAt', 'damageCount'],
    filterable: ['kind', 'jobCardId', 'vehicleId'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      jobCardId: row.jobCardId ?? null,
      vehicleId: row.vehicleId ?? null,
      vehicleLabel: row.vehicleLabel,
      kind: row.kind,
      odometerKm: row.odometerKm ?? null,
      fuelEighths: row.fuelEighths ?? null,
      damage: list<{ zone: string; kind: string; note?: string }>(row.damage),
      damageCount: count(row.damageCount),
      notes: row.notes ?? null,
      recordedBy: row.recordedBy ?? null,
    }),
  }),

  /** Tyre sets — writable; the vehicle is resolved under RLS by the writer and
   *  its label copied, so a set can never name another tenant's car. */
  define({
    key: 'tyreSets',
    path: 'tyre-sets',
    table: s.tyreSets,
    module: 'vehicles',
    entity: 'tyre_set',
    search: ['label', 'vehicleLabel'],
    sortable: ['label', 'createdAt', 'status'],
    filterable: ['status', 'season', 'vehicleId'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      vehicleId: row.vehicleId,
      vehicleLabel: row.vehicleLabel,
      label: row.label,
      season: row.season,
      status: row.status,
      notes: row.notes ?? null,
    }),
  }),

  /** Tyres — writable (position, brand, size, DOT). The tread reading is NOT
   *  writable here: `latestTreadTenthsMm` moves only when a measurement is
   *  appended (`POST /tyres/:id/measurements`), so it is always the ledger's. */
  define({
    key: 'tyres',
    path: 'tyres',
    table: s.tyres,
    module: 'vehicles',
    entity: 'tyre',
    search: ['brand', 'size', 'dotCode'],
    sortable: ['position', 'createdAt', 'latestTreadTenthsMm'],
    filterable: ['tyreSetId', 'vehicleId', 'position'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      tyreSetId: row.tyreSetId,
      vehicleId: row.vehicleId,
      position: row.position,
      brand: row.brand,
      size: row.size,
      dotCode: row.dotCode ?? null,
      latestTreadTenthsMm: row.latestTreadTenthsMm ?? null,
      lastMeasuredAt: iso(row.lastMeasuredAt),
    }),
  }),

  /** The tread ledger — read-only and append-only (a trigger refuses UPDATE
   *  and DELETE). */
  define({
    key: 'tyreMeasurements',
    path: 'tyre-measurements',
    table: s.tyreMeasurements,
    module: 'vehicles',
    entity: 'tyre_measurement',
    search: ['note'],
    sortable: ['measuredAt'],
    filterable: ['tyreId', 'tyreSetId'],
    defaultSort: { column: 'measuredAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      tyreId: row.tyreId,
      tyreSetId: row.tyreSetId,
      treadTenthsMm: count(row.treadTenthsMm),
      pressureKpa: row.pressureKpa ?? null,
      jobCardId: row.jobCardId ?? null,
      note: row.note ?? null,
      measuredAt: iso(row.measuredAt),
      measuredBy: row.measuredBy ?? null,
    }),
  }),

  /** Storage slots — writable. Occupancy is derived from `storedItems`. */
  define({
    key: 'storageSlots',
    path: 'storage-slots',
    table: s.storageSlots,
    module: 'vehicles',
    entity: 'storage_slot',
    search: ['code', 'name'],
    sortable: ['code', 'name', 'status', 'createdAt'],
    filterable: ['status', 'kind'],
    defaultSort: { column: 'code', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      name: row.name,
      kind: row.kind,
      status: row.status,
      dailyRateHalalas: count(row.dailyRateHalalas),
      notes: row.notes ?? null,
    }),
  }),

  /** Stays in storage. Written by the check-in and release routes; the fee is
   *  computed at release in integer halalas and is a recorded charge, not an
   *  invoice. */
  define({
    key: 'storedItems',
    path: 'stored-items',
    table: s.storedItems,
    module: 'vehicles',
    entity: 'stored_item',
    search: ['label'],
    sortable: ['checkedInAt', 'checkedOutAt', 'status'],
    filterable: ['status', 'slotId', 'kind', 'vehicleId', 'tyreSetId'],
    defaultSort: { column: 'checkedInAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      slotId: row.slotId,
      kind: row.kind,
      vehicleId: row.vehicleId ?? null,
      tyreSetId: row.tyreSetId ?? null,
      customerId: row.customerId ?? null,
      label: row.label,
      status: row.status,
      checkedInAt: iso(row.checkedInAt),
      checkedOutAt: iso(row.checkedOutAt),
      dailyRateHalalas: count(row.dailyRateHalalas),
      feeHalalas: row.feeHalalas ?? null,
      notes: row.notes ?? null,
    }),
  }),

  /** The courtesy fleet — writable for the car's own fields. Mileage and fuel
   *  are omitted from the update schema: they move only when a loan returns. */
  define({
    key: 'loanerVehicles',
    path: 'loaner-vehicles',
    table: s.loanerVehicles,
    module: 'vehicles',
    entity: 'loaner_vehicle',
    search: ['plate', 'makeModel', 'vin'],
    sortable: ['plate', 'makeModel', 'status', 'createdAt'],
    filterable: ['status'],
    defaultSort: { column: 'plate', dir: 'asc' },
    codeColumn: 'plate',
    writable: true,
    present: (row) => ({
      ...meta(row),
      plate: row.plate,
      makeModel: row.makeModel,
      vin: row.vin ?? null,
      status: row.status,
      mileageKm: count(row.mileageKm),
      fuelEighths: count(row.fuelEighths),
      notes: row.notes ?? null,
    }),
  }),

  /** Loan agreements — written by the issue and return routes, which lock the
   *  car and are backed by `loaner_agreements_one_out_idx`. */
  define({
    key: 'loanerAgreements',
    path: 'loaner-agreements',
    table: s.loanerAgreements,
    module: 'vehicles',
    entity: 'loaner_agreement',
    search: ['customerName', 'loanerLabel'],
    sortable: ['outAt', 'dueAt', 'returnedAt', 'status'],
    filterable: ['status', 'loanerId', 'customerId', 'jobCardId'],
    defaultSort: { column: 'outAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      loanerId: row.loanerId,
      loanerLabel: row.loanerLabel,
      customerId: row.customerId ?? null,
      customerName: row.customerName,
      jobCardId: row.jobCardId ?? null,
      status: row.status,
      outAt: iso(row.outAt),
      dueAt: iso(row.dueAt),
      returnedAt: iso(row.returnedAt),
      outMileageKm: count(row.outMileageKm),
      inMileageKm: row.inMileageKm ?? null,
      outFuelEighths: count(row.outFuelEighths),
      inFuelEighths: row.inFuelEighths ?? null,
      notes: row.notes ?? null,
    }),
  }),

  /** Odometer history and rollback check (CC-04). Read-only through the generic
   *  router: every row is written by `server/src/odometer.ts` from the three
   *  capture points, and a rollback is refused unless its capture carried a
   *  supervisor override. Gated on `vehicles` — the vehicle screen lists it. */
  define({
    key: 'odometerReadings',
    path: 'odometer-readings',
    table: s.odometerReadings,
    module: 'vehicles',
    entity: 'odometer_reading',
    search: ['overrideReason'],
    sortable: ['recordedAt', 'km', 'source'],
    filterable: ['vehicleId', 'jobCardId', 'source', 'flagged'],
    defaultSort: { column: 'recordedAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      vehicleId: row.vehicleId,
      jobCardId: row.jobCardId ?? null,
      source: row.source,
      km: count(row.km),
      recordedBy: row.recordedBy ?? null,
      recordedAt: iso(row.recordedAt),
      flagged: row.flagged,
      overrideBy: row.overrideBy ?? null,
      overrideReason: row.overrideReason ?? null,
      overrideAt: iso(row.overrideAt),
    }),
  }),

  /** Customer part warranties (GL-07) — one row per part fitted on a job
   *  card, with its warranty window. Read-only here: every write is in
   *  `routes/part-warranties.ts`, which takes the vehicle from the job card and
   *  holds the photo rule on close. Gated on `jobcards`, the people who fit
   *  parts; 0136 denies the `self` scope, so a customer's `v` reads nothing.
   *  Soonest expiry first, which is the order the vehicle history wants. */
  define({
    key: 'partWarranties',
    path: 'part-warranties',
    table: s.customerPartWarranties,
    module: 'jobcards',
    entity: 'part_warranty',
    search: ['partNumber', 'partName', 'vehicleLabel', 'jobCardCode', 'serialNumber'],
    sortable: ['warrantyEnd', 'warrantyStart', 'createdAt', 'status'],
    filterable: ['jobCardId', 'vehicleId', 'customerId', 'status', 'invoiceLineId'],
    defaultSort: { column: 'warrantyEnd', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      jobCardId: row.jobCardId,
      jobCardCode: row.jobCardCode,
      vehicleId: row.vehicleId ?? null,
      vehicleLabel: row.vehicleLabel,
      customerId: row.customerId ?? null,
      invoiceLineId: row.invoiceLineId ?? null,
      partId: row.partId ?? null,
      supplierId: row.supplierId ?? null,
      partNumber: row.partNumber,
      partName: row.partName,
      serialNumber: row.serialNumber ?? null,
      manufactureDate: row.manufactureDate ?? null,
      warrantyStart: row.warrantyStart,
      warrantyEnd: row.warrantyEnd,
      labourWarrantyEnd: row.labourWarrantyEnd ?? null,
      status: row.status,
      fittedAt: iso(row.fittedAt),
      fittedBy: row.fittedBy ?? null,
      notes: row.notes ?? null,
    }),
  }),

  /** Warranty claims against the part's supplier or the OEM (GL-07). Read-only
   *  here; raised and moved by `routes/part-warranties.ts`. Gated on
   *  `procurement`: recovering a failed part's cost is the buying side's
   *  work. A supplier's `v` there reads nothing — 0136's `r_external`. */
  define({
    key: 'partWarrantyClaims',
    path: 'part-warranty-claims',
    table: s.partWarrantyClaims,
    module: 'procurement',
    entity: 'part_warranty_claim',
    codeColumn: 'claimNumber',
    search: ['claimNumber', 'oemName', 'externalReference'],
    sortable: ['createdAt', 'status', 'claimNumber'],
    filterable: ['status', 'partWarrantyId', 'claimAgainst', 'supplierId'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      claimNumber: row.claimNumber,
      partWarrantyId: row.partWarrantyId,
      claimAgainst: row.claimAgainst,
      supplierId: row.supplierId ?? null,
      oemName: row.oemName ?? null,
      reason: row.reason,
      status: row.status,
      claimedHalalas: count(row.claimedHalalas),
      recoveredHalalas: row.recoveredHalalas ?? null,
      settlementKind: row.settlementKind ?? null,
      externalReference: row.externalReference ?? null,
      decisionNotes: row.decisionNotes ?? null,
      submittedAt: iso(row.submittedAt),
      decidedAt: iso(row.decidedAt),
      settledAt: iso(row.settledAt),
    }),
  }),

  /** The fuel log (MM-04). Read-only through the generic router, as the schema
   *  declares: a fill is a receipt, and the import and single create belong to
   *  the bespoke `routes/fuel-logs.ts` writer because `totalHalalas` is derived
   *  once at write time. `litres` is NUMERIC(12,3), so it crosses the driver as
   *  a string and is numbered here. Gated on `vehicles` — the vehicle screen
   *  lists a car's fills. */
  define({
    key: 'fuelLogs',
    path: 'fuel-logs',
    table: s.fuelLogs,
    module: 'vehicles',
    entity: 'fuel_log',
    search: ['vehicleLabel', 'station', 'driverName'],
    sortable: ['filledAt', 'totalHalalas', 'odometerKm'],
    filterable: ['vehicleId', 'driverId'],
    defaultSort: { column: 'filledAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      vehicleId: row.vehicleId,
      vehicleLabel: row.vehicleLabel,
      litres: Number(row.litres),
      priceHalalasPerLitre: count(row.priceHalalasPerLitre),
      totalHalalas: count(row.totalHalalas),
      totalFormatted: sarString(row.totalHalalas),
      odometerKm: row.odometerKm ?? null,
      driverId: row.driverId ?? null,
      driverName: row.driverName ?? null,
      station: row.station,
      filledAt: iso(row.filledAt),
      notes: row.notes ?? null,
    }),
  }),
]
