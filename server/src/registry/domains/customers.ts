/** Tenancy, customers and vehicles: branches, customers, vehicles and their parties, drivers, fleets, the service catalogue.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import { formatPhone } from '@salis/contract'
import * as s from '../../db/schema'
import { count, dateUS, kilometres, meta, sarString } from '../../present'
import { isoDateOf, isoTimestamp, driverDerived } from '../../modules/compliance-reports/compliance-reports.derive'
import { context, openStored } from '../../security/encrypted-fields'
import { withPartnerIds, partnerIdOfRow } from '../derive'
import { define, type CollectionDef } from '../types'

export const CUSTOMER_COLLECTIONS: readonly CollectionDef[] = [
  /* ----------------------------------------------------------------- tenancy */
  define({
    /** Read-only directory of the organization's branches, so a transfer
     *  destination is *picked* rather than typed as a raw ULID (F-017). Gated
     *  on `dashboard:v` — the one module every operating role holds view on —
     *  because a branch name is directory data, not a privilege; external
     *  roles (supplier, customer) hold no dashboard grant and are refused.
     *  Not `writable`: branches are created by administration flows that do
     *  not exist yet, never through the generic router. */
    key: 'branches',
    path: 'branches',
    table: s.branches,
    module: 'dashboard',
    entity: 'branch',
    /* Writable since 0053: a branch's own address, phone and pin are edited
     * from Branches (admin) so the public directory can list it. The module
     * stays `dashboard` because every role's branch picker reads this list on
     * `dashboard:v`; an edit needs `dashboard:e` (owner, manager, accountant,
     * superadmin). No operating role holds `dashboard:c`, so creating a branch
     * is still an administration flow that does not exist yet — only the
     * `test` account can POST here. `WRITERS.branches` keeps `isMain` and the
     * tenant out of the body either way. Not deletable: `dashboard:d` is held
     * by advisor, technician, frontdesk and the rest for the sake of
     * notifications, and none of them removes a branch. */
    writable: true,
    deletable: false,
    search: ['name', 'city'],
    sortable: ['name', 'city', 'createdAt'],
    /* ── a6-defects/minors ── */
    /* `orgId` so a platform principal's branch picker can pin its own org
     * (RLS admits every tenant's branches to `platform`). For a tenant it is
     * a no-op: RLS already narrows the list to its org. */
    filterable: ['isMain', 'orgId'],
    /* ── end ── */
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      name: row.name,
      nameAr: row.nameAr ?? '',
      city: row.city ?? '',
      isMain: row.isMain,
      address: row.address ?? '',
      phone: row.phone ?? '',
      latMicro: row.latMicro ?? null,
      lngMicro: row.lngMicro ?? null,
      geofenceLatMicro: row.geofenceLatMicro ?? null,
      geofenceLngMicro: row.geofenceLngMicro ?? null,
      geofenceRadiusM: row.geofenceRadiusM ?? null,
      requireLocation: row.requireLocation,
      requireBiometric: row.requireBiometric,
      pdplNoticeAr: row.pdplNoticeAr ?? null,
      pdplNoticeEn: row.pdplNoticeEn ?? null,
    }),
  }),

  /* ------------------------------------------------ customers and vehicles */
  define({
    key: 'customers',
    path: 'customers',
    table: s.customers,
    module: 'customers',
    entity: 'customer',
    search: ['name', 'phone', 'email'],
    sortable: ['name', 'phone', 'totalSpentHalalas', 'vehicleCount', 'createdAt'],
    /* `id`: how a list labels the customers on its visible page (their phone on
     * the job-card list) without reading the whole register. */
    filterable: ['id', 'type', 'fleetId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    /* Finance F1-05: the customer's partner id, one query per page. */
    augment: (tx, rows) => withPartnerIds(tx, rows, 'customer'),
    present: (row) => ({
      ...meta(row),
      name: row.name,
      /* Stored in E.164 since drizzle/0185; shown the way the design writes it. */
      phone: formatPhone(row.phone),
      vehicles: count(row.vehicleCount),
      spent: sarString(row.totalSpentHalalas),
      lastVisitAt: isoTimestamp(row.lastVisitAt),
      type: row.type,
      email: row.email,
      totalSpentHalalas: count(row.totalSpentHalalas),
      /* F-027: exposed so the `customers.fleetId → vehicles.customerId` join a
       * fleet needs to list its vehicles is reachable client-side. */
      fleetId: row.fleetId,
      partnerId: partnerIdOfRow(row),
    }),
  }),

  define({
    key: 'vehicles',
    path: 'vehicles',
    table: s.vehicles,
    module: 'vehicles',
    entity: 'vehicle',
    search: ['plate', 'makeModel', 'ownerName', 'vin'],
    sortable: ['plate', 'makeModel', 'mileageKm', 'status', 'createdAt'],
    filterable: ['status', 'customerId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      plate: row.plate,
      make: row.makeModel,
      owner: row.ownerName ?? '',
      mileage: kilometres(row.mileageKm),
      last: row.lastServiceLabel ?? '',
      status: row.status,
      mileageKm: count(row.mileageKm),
      vin: row.vin,
      customerId: row.customerId,
      vehicleBrand: row.vehicleBrand ?? null,
      vehicleSeries: row.vehicleSeries ?? null,
      vehicleModel: row.vehicleModel ?? null,
      vehicleYear: row.vehicleYear ?? null,
      engine: row.engine ?? null,
      gearbox: row.gearbox ?? null,
      colour: row.colour ?? null,
      fuel: row.fuel ?? null,
      engineOil: row.engineOil ?? null,
      tyreSize: row.tyreSize ?? null,
    }),
  }),

  /* Vehicle party roles (V5-05): owner, operator, driver, payer and the rest,
   * each independent of the others. Filtered by `vehicleId` so the Vehicle
   * screen reads one car's roles; `active` is coerced to a boolean by the list
   * layer, so `?filter[active]=true` narrows to current roles. */
  define({
    key: 'vehicleParties',
    path: 'vehicle-parties',
    table: s.vehicleParties,
    module: 'vehicles',
    entity: 'vehicle_party',
    search: ['partyName'],
    sortable: ['role', 'startDate', 'createdAt'],
    filterable: ['vehicleId', 'role', 'partyType', 'partyId', 'active'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      vehicleId: row.vehicleId,
      role: row.role,
      partyType: row.partyType,
      partyId: row.partyId,
      partyName: row.partyName ?? null,
      startDate: isoDateOf(row.startDate),
      endDate: isoDateOf(row.endDate),
      active: Boolean(row.active),
      notes: row.notes ?? null,
    }),
  }),
  /* MM-01: the driver master record. Gated on `vehicles` — the same module
   * the vehicle register is, because a driver is read next to the car they
   * are assigned to, and a role that may see the fleet may see who drives
   * it. The licence and iqama are narrower: see `DRIVER_PAPERS`. */
  define({
    key: 'drivers',
    path: 'drivers',
    table: s.drivers,
    module: 'vehicles',
    entity: 'driver',
    /* `licenceNumber` is sealed at rest (OC-02), so it is searched through its
     * blind index — by whole number, not by fragment. `query.ts` makes that
     * swap from `security/encrypted-fields.ts`; the other three are plain
     * columns and still match on substring. */
    search: ['name', 'licenceNumber', 'vehicleLabel', 'vehiclePlate'],
    sortable: ['name', 'licenceExpiresOn', 'status', 'createdAt'],
    filterable: ['status', 'vehicleId'],
    defaultSort: { column: 'name', dir: 'asc' },
    writable: true,
    present: (row) => {
      /* The papers' states are derived here, on read, and never stored: they
       * are a function of the recorded date and today's date, so a stored copy
       * would be wrong by tomorrow. `driverDerived` is the same arithmetic the
       * expiry engine counts with. */
      const licence = driverDerived(isoDateOf(row.licenceExpiresOn))
      const iqama = driverDerived(isoDateOf(row.iqamaExpiresOn))
      return {
        ...meta(row),
        name: row.name,
        /* Sealed at rest; opened here so the roster shows what is on the card to
         * the roles permitted to read it; `REDACTIONS` drops it for the rest. */
        licenceNumber: openStored(row.licenceNumber as string | null, context('drivers', 'licence_number')),
        /* The raw `YYYY-MM-DD`, not a display string: a screen compares it with
         * today to say whether the licence is still inside its term. */
        licenceExpiresOn: isoDateOf(row.licenceExpiresOn),
        licenceState: licence?.state ?? 'valid',
        licenceDaysRemaining: licence?.daysRemaining ?? null,
        iqamaNumber: openStored(row.iqamaNumber as string | null, context('drivers', 'iqama_number')),
        iqamaExpiresOn: isoDateOf(row.iqamaExpiresOn),
        /* Null when the driver holds no permit on record: a state for a
         * document nobody recorded would be a statement about nothing. */
        iqamaState: iqama?.state ?? null,
        iqamaDaysRemaining: iqama?.daysRemaining ?? null,
        vehicleId: row.vehicleId ?? null,
        vehicleLabel: row.vehicleLabel ?? null,
        vehiclePlate: row.vehiclePlate ?? null,
        phone: row.phone ?? null,
        status: row.status,
        notes: row.notes ?? null,
      }
    },
  }),

  define({
    key: 'fleets',
    path: 'fleets',
    table: s.fleets,
    module: 'customers',
    entity: 'fleet',
    search: ['name', 'contactName'],
    sortable: ['name', 'vehicleCount', 'contractValueHalalas', 'renewalDate', 'createdAt'],
    filterable: ['contractStatus', 'contractType'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      name: row.name,
      vehicles: count(row.vehicleCount),
      active: count(row.activeCount),
      contract: row.contractStatus,
      /* F-027 contract terms. */
      contractType: row.contractType ?? '',
      contractValue: sarString(row.contractValueHalalas),
      contractValueHalalas: count(row.contractValueHalalas),
      start: dateUS(row.contractStartDate),
      end: dateUS(row.contractEndDate),
      renewal: dateUS(row.renewalDate),
      contact: row.contactName ?? '',
      contactPhone: row.contactPhone ?? '',
    }),
  }),

  define({
    key: 'services',
    path: 'services',
    table: s.services,
    module: 'jobcards',
    entity: 'service',
    search: ['label'],
    sortable: ['label', 'createdAt'],
    filterable: [],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    /** The design carries this table as `[icon, label]` tuples and the service
     *  picker destructures it positionally, so this is the one collection that
     *  presents as an array. It therefore carries no entity metadata — JSON
     *  drops non-index properties on an array — and is read-only. */
    present: (row) => [row.icon, row.label],
  }),
]
