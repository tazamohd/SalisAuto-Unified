/** BLK-013 wave 2 pack AD: VIN decodes, towing and estimate videos.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import * as s from '../../db/schema'
import { meta, sarString } from '../../present'
import { define, type CollectionDef } from '../types'

export const VEHICLE_SERVICE_COLLECTIONS: readonly CollectionDef[] = [
  // ── BLK-013 wave 2 · pack AD ──
  /** The VIN decode log (VIN Decoder). Read-only through the generic router:
   *  a row is written only by `POST /vin/decode`, which runs the offline
   *  decoder in `@salis/contract` and records what it returned, and is updated
   *  only by `POST /vin/decodes/:id/save-to-vehicle`. Gated on `vehicles`, the
   *  module the decoded VIN ends up on. */
  define({
    key: 'vinDecodes',
    path: 'vin/decodes',
    table: s.vinDecodes,
    module: 'vehicles',
    entity: 'vin_decode',
    search: ['vin', 'manufacturer', 'make'],
    sortable: ['createdAt', 'vin'],
    filterable: ['matched', 'valid', 'checkDigit'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      vin: row.vin,
      wmi: row.wmi,
      valid: row.valid,
      matched: row.matched,
      manufacturer: row.manufacturer ?? null,
      make: row.make ?? null,
      country: row.country ?? null,
      modelYear: row.modelYear ?? null,
      checkDigit: row.checkDigit,
      vehicleId: row.vehicleId ?? null,
      savedAt: row.savedAt ? new Date(row.savedAt).toISOString() : null,
      decodedAt: new Date(row.createdAt).toISOString(),
    }),
  }),

  /** Partner tow operators (Towing). A flat directory, writable through the
   *  generic router under `jobcards` — the module the workshop's operational
   *  records (job cards, diagnostics, inspections) already live under. */
  define({
    key: 'towProviders',
    path: 'towing/providers',
    table: s.towProviders,
    module: 'jobcards',
    entity: 'tow_provider',
    search: ['name', 'phone'],
    sortable: ['name', 'status', 'createdAt'],
    filterable: ['status'],
    defaultSort: { column: 'name', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      name: row.name,
      phone: row.phone ?? '',
      status: row.status,
      notes: row.notes ?? '',
    }),
  }),

  /** A provider's trucks (Towing). Writable; the writer checks the provider is
   *  visible to the caller before a truck can point at it. */
  define({
    key: 'towTrucks',
    path: 'towing/trucks',
    table: s.towTrucks,
    module: 'jobcards',
    entity: 'tow_truck',
    search: ['plate', 'driverName'],
    sortable: ['plate', 'status', 'createdAt'],
    filterable: ['providerId', 'status', 'kind'],
    defaultSort: { column: 'plate', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      providerId: row.providerId,
      plate: row.plate,
      kind: row.kind,
      status: row.status,
      driverName: row.driverName ?? '',
    }),
  }),

  /** Tow requests (Towing Assistance, Towing Services, Routing Optimizer).
   *  Writable through the generic router; `WRITERS.towRequests` assigns the
   *  code, enforces the status lifecycle and stamps the status timestamps, so
   *  none of them can be typed. Coordinates are integer micro-degrees or null. */
  define({
    key: 'towRequests',
    path: 'towing/requests',
    table: s.towRequests,
    module: 'jobcards',
    entity: 'tow_request',
    search: ['code', 'vehicleLabel', 'pickupLocation', 'dropLocation', 'contactName'],
    sortable: ['code', 'status', 'requestedAt', 'createdAt'],
    filterable: ['status', 'providerId', 'truckId', 'vehicleId', 'customerId'],
    defaultSort: { column: 'requestedAt', dir: 'desc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      code: row.code,
      customerId: row.customerId ?? null,
      vehicleId: row.vehicleId ?? null,
      vehicleLabel: row.vehicleLabel ?? '',
      contactName: row.contactName ?? '',
      contactPhone: row.contactPhone ?? '',
      pickupLocation: row.pickupLocation,
      pickupLatMicro: row.pickupLatMicro ?? null,
      pickupLngMicro: row.pickupLngMicro ?? null,
      dropLocation: row.dropLocation,
      dropLatMicro: row.dropLatMicro ?? null,
      dropLngMicro: row.dropLngMicro ?? null,
      status: row.status,
      providerId: row.providerId ?? null,
      truckId: row.truckId ?? null,
      feeHalalas: row.feeHalalas ?? null,
      fee: row.feeHalalas == null ? null : sarString(row.feeHalalas),
      requestedAt: new Date(row.requestedAt).toISOString(),
      etaAt: row.etaAt ? new Date(row.etaAt).toISOString() : null,
      dispatchedAt: row.dispatchedAt ? new Date(row.dispatchedAt).toISOString() : null,
      arrivedAt: row.arrivedAt ? new Date(row.arrivedAt).toISOString() : null,
      completedAt: row.completedAt ? new Date(row.completedAt).toISOString() : null,
      cancelledAt: row.cancelledAt ? new Date(row.cancelledAt).toISOString() : null,
      notes: row.notes ?? '',
    }),
  }),

  /** Video walkthroughs on an estimate (Video Estimates). Read-only here: the
   *  bytes arrive only through `POST /estimates/:id/videos` (multipart) and
   *  leave only through `GET /estimate-videos/:id/file`. `storageKey` is never
   *  presented. Gated on `estimates`, the record the clip belongs to. */
  define({
    key: 'estimateVideos',
    path: 'estimate-videos',
    table: s.estimateVideos,
    module: 'estimates',
    entity: 'estimate_video',
    search: ['caption'],
    sortable: ['createdAt'],
    filterable: ['estimateId'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      estimateId: row.estimateId,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      caption: row.caption ?? '',
      uploadedBy: row.uploadedBy ?? null,
      uploadedAt: new Date(row.createdAt).toISOString(),
      /* Relative to the API root, same convention as `inspectionMedia.url`. */
      url: `estimate-videos/${row.id}/file`,
    }),
  }),
]
