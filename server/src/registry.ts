/** One description per collection, and the routes are generated from it.
 *
 *  The alternative — thirty-five hand-written routers — guarantees that the
 *  twenty-ninth forgets the soft-delete filter or the permission check. A
 *  single description names the table, the permission module it is gated by,
 *  the columns `?q=` searches, the columns `?sort=` and `?filter[]=` accept,
 *  and how a row is presented to a screen. Everything else is uniform.
 *
 *  `present` is what keeps the mock → HTTP swap non-destructive: it returns the
 *  exact shape `app/src/data/generated/tables.ts` carries today, with the
 *  entity metadata added, so no screen has to change.
 */
import type { PgTable } from 'drizzle-orm/pg-core'
import type { ModuleId } from '@salis/contract'
// ── BLK-013 wave 2 · pack AH2 ──
import { checkTemplatePlaceholders, type TemplateKind } from '@salis/contract'
/* ── V5-09: the runner's own parser decides whether a definition runs ── */
import { parseWorkflowSteps } from '@salis/contract'
/* ── BLK-013 pack U ── */
import { averageRating } from '@salis/contract'
/* ── end pack U ── */
/* finance F1-03 */
import { LEGACY_JOURNAL_LABEL, isCorporateCustomerKind, moveStateOfStatus } from '@salis/contract'
import * as s from './db/schema'
import type { Tx } from './db/tenant'
import { inArray, or } from 'drizzle-orm'
import { zatcaShareable as zatcaQrVisible } from './zatca/share'
import { NO_MOVE, moveFactsOf, type MoveFacts } from './accounting/document-postings'
import {
  count,
  dateGB,
  dateUS,
  kilometres,
  meta,
  sarNumber,
  sarString,
} from './present'
import {
  NONCONFORMITY_FINISHED,
  OBLIGATION_FINISHED,
  contractDerived,
  isOverdue,
  isoDateOf,
  isoTimestamp,
  driverDerived,
} from './compliance-derive'
import { WORKSHOP_OPS_COLLECTIONS } from './registry-workshop-ops'
import {
  orderLinesOf,
  quotationLinesOf,
  requestLinesOf,
  type OrderLine,
  type QuotationLine,
  type RequestLine,
} from './parts-network-lines'
import { FUEL_COLLECTIONS } from './registry-fuel'
import { PAYMENT_COLLECTIONS, matchedPaymentsOf, type MatchedPayment } from './registry-payments'
/* OC-02: sealed identifier columns (`security/encrypted-fields.ts`). */
import { context, openStored } from './security/encrypted-fields'

/** A corporate, insurer or fleet customer an invoice is open on (finance F1-07, D1). */
interface AccountCustomer {
  name: string
  nameAr: string | null
}

/** The row as it comes out of the driver. Each `define` call below narrows it
 *  to the table's own inferred type; the erased form is what the generic
 *  router works with. */
type DbRow = Record<string, unknown>

/** A table a collection's search reaches through, rather than on.
 *
 *  A journal entry is a header and the lines that make it up, and the words a
 *  bookkeeper remembers — "Accounts Payable", "2000" — live on the lines, not
 *  on the header. So the ledger's search reads a second table, correlated on
 *  the entry's id: the related table is read under the same row-level
 *  security as the entry itself, so a search can never reach a row the
 *  caller may not read. */
export interface RelationSearch {
  /** The related table — the lines of the entry. */
  table: PgTable
  /** The column on `table` that points at this collection's `id`. */
  foreignKey: string
  /** Columns on `table` the term is matched against. */
  columns: readonly string[]
  /** A second table the relation joins to, for a value that lives there — an
   *  account's name lives in the chart, not on the line. */
  join?: {
    /** The table joined in — the chart of accounts. */
    table: PgTable
    /** The column on the related table that points at the joined table. */
    foreignKey: string
    /** Columns on the joined table the term is matched against. */
    columns: readonly string[]
  }
}

export interface CollectionDef {
  /** The key `app/src/data/repository.ts` uses. */
  key: string
  /** The path segment under the API root, e.g. `customers`. */
  path: string
  table: PgTable
  /** Permission module from `RBAC.md`. */
  module: ModuleId
  /** Further modules any one of which grants a letter on this collection, as
   *  `module` does (finance F1-05: a partner is read by whoever reads
   *  customers *or* suppliers). The generic router passes when the principal
   *  holds the letter on `module` or on one of these; the writer narrows a
   *  write to the modules the row's own kind needs. */
  alsoModules?: readonly ModuleId[]
  /** Name recorded in the audit log. */
  entity: string
  /** Columns `?q=` searches, as `ilike`. */
  search: readonly string[]
  /** Tables `?q=` searches *through* — the rows that name this collection's
   *  records from outside. A collection whose records are named by other rows
   *  (a journal entry by its lines) cannot be searched on its own columns
   *  alone: the words a reader remembers live on the other side. */
  searchRelations?: readonly RelationSearch[]
  /** Columns `?sort=` accepts. Anything else is a 400 rather than a silent
   *  fallback, so a typo in a sort key is visible instead of ignored. */
  sortable: readonly string[]
  /** Columns `?filter[x]=` accepts, matched for equality. */
  filterable: readonly string[]
  defaultSort: { column: string; dir: 'asc' | 'desc' }
  /** Human business code, when the design shows one (`INV-2026-0142`). Detail
   *  routes accept either it or the ULID. */
  codeColumn?: string
  /** `services` presents as a two-element tuple because that is the shape the
   *  design's service picker destructures; everything else presents as an
   *  object. Hence `unknown` rather than a record. */
  present: (row: DbRow) => unknown
  /** Adds read-only fields held in another table to the rows `listRows` and
   *  `findOne` return, in one query per page (finance F1-04: the payment-state
   *  twin of a journal entry). Runs inside the caller's RLS transaction. */
  augment?: (tx: Tx, rows: DbRow[]) => Promise<DbRow[]>
  /** Collections that take writes through the generic router. Estimates,
   *  invoices and payments are not here: they carry line items, derived money
   *  and idempotency, and have their own routers. */
  writable?: boolean
  /** A dedicated router owns this path end-to-end (list shape, guards, writes).
   *  The generic collection router stays out so the two cannot collide on the
   *  same URL — `rbac-matrix` serves the merged matrix, not raw rows. */
  bespoke?: boolean
  /** `false` keeps `DELETE /:id` and `bulk-delete` off a writable collection
   *  whose rows are edited but never removed this way. The generated delete
   *  checks `d` on the module, and for `dashboard` nearly every operating role
   *  holds `d` (notifications need it), so a collection gated there that is
   *  merely editable would otherwise be deletable by an advisor. */
  deletable?: boolean
}

const define = <T extends PgTable>(
  def: Omit<CollectionDef, 'table' | 'present'> & {
    table: T
    present: (row: T['$inferSelect']) => unknown
  },
): CollectionDef => def as unknown as CollectionDef

/* ── finance F1-05: partner resolution for presenters ── */

interface PartnerSummary {
  id: string
  name: string
  nameAr: string | null
}

/** Partners by any id a ledger row may hold for them: the partner's own id,
 *  or the customer / supplier id F1-04 stored. Under the caller's RLS. */
async function partnersByAnyId(tx: Tx, keys: readonly string[]): Promise<Map<string, PartnerSummary>> {
  const byKey = new Map<string, PartnerSummary>()
  if (keys.length === 0) return byKey
  const found = await tx
    .select({
      id: s.partners.id,
      name: s.partners.name,
      nameAr: s.partners.nameAr,
      customerId: s.partners.customerId,
      supplierId: s.partners.supplierId,
    })
    .from(s.partners)
    .where(
      or(
        inArray(s.partners.id, [...keys]),
        inArray(s.partners.customerId, [...keys]),
        inArray(s.partners.supplierId, [...keys]),
      ),
    )
  /* The partner's own id wins over a back-reference (COALESCE order). */
  for (const p of found) {
    const summary = { id: p.id, name: p.name, nameAr: p.nameAr }
    if (p.customerId && !byKey.has(p.customerId)) byKey.set(p.customerId, summary)
    if (p.supplierId && !byKey.has(p.supplierId)) byKey.set(p.supplierId, summary)
  }
  for (const p of found) byKey.set(p.id, { id: p.id, name: p.name, nameAr: p.nameAr })
  return byKey
}

const partnerOfRow = (row: object): PartnerSummary | null =>
  (row as { partner?: PartnerSummary | null }).partner ?? null

/** Adds each customer's / supplier's partner id to its row. */
async function withPartnerIds(tx: Tx, rows: DbRow[], side: 'customer' | 'supplier'): Promise<DbRow[]> {
  const ids = rows.map((row) => String(row.id))
  if (ids.length === 0) return rows
  const column = side === 'customer' ? s.partners.customerId : s.partners.supplierId
  const found = await tx
    .select({ id: s.partners.id, ref: column })
    .from(s.partners)
    .where(inArray(column, ids))
  const byRef = new Map(found.map((p) => [String(p.ref), p.id]))
  return rows.map((row) => ({ ...row, partnerRowId: byRef.get(String(row.id)) ?? null }))
}

const partnerIdOfRow = (row: object): string | null =>
  (row as { partnerRowId?: string | null }).partnerRowId ?? null

/** The name of the technician each card is assigned to, read from the roster
 *  once for the whole page.
 *
 *  A role that may read a job card does not necessarily hold the technician
 *  roster — the accountant bills the card and holds no roster grant at all —
 *  so the name is resolved here, inside the caller's transaction, and travels
 *  on the card itself. Resolving it in the browser meant that such a role saw
 *  a card with a technician on it and was told there was none. */
async function withAssignedTechNames(tx: Tx, rows: DbRow[]): Promise<DbRow[]> {
  const ids = [
    ...new Set(
      rows
        .map((row) => (row as { assignedTechId?: string | null }).assignedTechId)
        .filter((id): id is string => typeof id === 'string' && id.length > 0),
    ),
  ]
  if (ids.length === 0) return rows
  const found = await tx
    .select({ id: s.technicians.id, name: s.technicians.name })
    .from(s.technicians)
    .where(inArray(s.technicians.id, ids))
  const byId = new Map(found.map((t) => [String(t.id), t.name]))
  return rows.map((row) => {
    const techId = (row as { assignedTechId?: string | null }).assignedTechId
    return { ...row, assignedTechName: techId ? (byId.get(String(techId)) ?? null) : null }
  })
}

const assignedTechNameOfRow = (row: object): string | null =>
  (row as { assignedTechName?: string | null }).assignedTechName ?? null

export const COLLECTIONS: readonly CollectionDef[] = [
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
    filterable: ['type', 'fleetId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    /* Finance F1-05: the customer's partner id, one query per page. */
    augment: (tx, rows) => withPartnerIds(tx, rows, 'customer'),
    present: (row) => ({
      ...meta(row),
      name: row.name,
      phone: row.phone,
      vehicles: count(row.vehicleCount),
      spent: sarString(row.totalSpentHalalas),
      last: row.lastVisitLabel ?? '',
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
   * it. */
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
         * the roles already permitted to read it. Sealing changed where the
         * plaintext lives, not who may see it. */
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

  /* ------------------------------------------------------------- workshop */
  define({
    key: 'jobs',
    path: 'jobs',
    table: s.jobCards,
    module: 'jobcards',
    entity: 'job_card',
    search: ['code', 'customerName', 'vehicleLabel'],
    sortable: ['code', 'customerName', 'status', 'priority', 'createdAt'],
    filterable: ['id', 'status', 'stage', 'priority', 'service', 'assignedTechId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    augment: withAssignedTechNames,
    present: (row) => ({
      ...meta(row),
      id: row.code,
      cust: row.customerName,
      veh: row.vehicleLabel,
      /* The linked customer and vehicle records, when the card was opened
       * against them — so a screen fetches the right person and car by id
       * instead of matching a display name two customers can share. */
      customerId: row.customerId ?? null,
      vehicleId: row.vehicleId ?? null,
      /* The label's parts and the check-in odometer (0052). Null on a card
       * that was opened with a label only. */
      vehicleBrand: row.vehicleBrand ?? null,
      vehicleSeries: row.vehicleSeries ?? null,
      vehicleModel: row.vehicleModel ?? null,
      vehicleYear: row.vehicleYear ?? null,
      odometerKm: row.odometerKm ?? null,
      /* The check-in intake (0173), as the counter recorded it. Null where
       * nothing was read — never a zero or an empty list standing in for "not
       * recorded" — so a screen can tell a car that arrived dry from a card
       * whose fuel nobody noted. Belongings and add-ons come back as arrays
       * because that is what they are; an untouched card holds none. */
      complaint: row.complaint ?? null,
      fuelEighths: row.fuelEighths ?? null,
      belongings: row.belongings ?? [],
      addOnsAccepted: row.addOnsAccepted ?? [],
      reportedIssues: row.reportedIssues ?? null,
      svc: row.service,
      st: row.status,
      pr: row.priority,
      stage: row.stage,
      assignedTechId: row.assignedTechId,
      /* The technician's name, resolved once for the page (see
       * `withAssignedTechNames`). It travels with the card so a role that may
       * read the card but not the roster still sees who is working on it. */
      assignedTechName: assignedTechNameOfRow(row),
      /* The appointment this job card was opened from (DF-007), or null for a
       * car that arrived at the counter. */
      appointmentId: row.appointmentId ?? null,
      /* CC-02: the expected duration, where it came from and who set it, and
       * the job this one redoes when it is a comeback. Null on a card from
       * before the garage started setting durations — which is why the
       * efficiency KPI is withheld per technician rather than shown as 0. */
      expectedMinutes: row.expectedMinutes ?? null,
      expectedSource: row.expectedSource ?? null,
      expectedSetBy: row.expectedSetBy ?? null,
      redoesJobCardId: row.redoesJobCardId ?? null,
      /* CC-08: the live finish estimate the job-timer routes keep, from
       * `expectedMinutes` above. The customer reads their own job through
       * this same presenter, so the ETA needs no separate customer route. */
      etaAt: row.etaAt ? new Date(row.etaAt).toISOString() : null,
      etaPaused: row.etaPaused,
    }),
  }),

  define({
    key: 'appointments',
    path: 'appointments',
    table: s.appointments,
    module: 'appointments',
    entity: 'appointment',
    search: ['customerName', 'vehicleLabel', 'plate', 'serviceLabel', 'technicianName'],
    sortable: ['scheduledDate', 'startMinute', 'bay', 'status', 'createdAt'],
    filterable: ['status', 'bay', 'scheduledDate', 'technicianId'],
    defaultSort: { column: 'startMinute', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      time: row.timeLabel,
      cust: row.customerName,
      veh: row.vehicleLabel,
      vehicleBrand: row.vehicleBrand ?? null,
      vehicleSeries: row.vehicleSeries ?? null,
      vehicleModel: row.vehicleModel ?? null,
      vehicleYear: row.vehicleYear ?? null,
      vin: row.vin ?? null,
      plate: row.plate,
      svc: row.serviceLabel,
      status: row.status,
      bay: row.bay,
      tech: row.technicianName ?? '',
      technicianId: row.technicianId ?? null,
      customerId: row.customerId ?? null,
      mins: count(row.durationMins),
      scheduledDate: row.scheduledDate,
      startMinute: count(row.startMinute),
      /* The series this booking is one date of, or null for a one-off (0088). */
      seriesId: row.seriesId ?? null,
    }),
  }),

  /* A booking that repeats. Read-only through the generic router: the plan
   * is written by the series route, which materialises the bookings it
   * promises and checks the bay for each of them — a write that reads other
   * rows, so it is not the generic field write the collection router does. */
  define({
    key: 'appointmentSeries',
    path: 'appointment-series',
    table: s.appointmentSeries,
    module: 'appointments',
    entity: 'appointment_series',
    search: ['customerName', 'vehicleLabel', 'plate', 'serviceLabel', 'technicianName'],
    sortable: ['scheduledDate', 'endDate', 'status', 'createdAt'],
    filterable: ['status', 'frequency', 'bay', 'technicianId'],
    defaultSort: { column: 'scheduledDate', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      time: row.timeLabel,
      cust: row.customerName,
      veh: row.vehicleLabel,
      vehicleBrand: row.vehicleBrand ?? null,
      vehicleSeries: row.vehicleSeries ?? null,
      vehicleModel: row.vehicleModel ?? null,
      vehicleYear: row.vehicleYear ?? null,
      vin: row.vin ?? null,
      plate: row.plate,
      svc: row.serviceLabel,
      bay: row.bay,
      tech: row.technicianName ?? '',
      technicianId: row.technicianId ?? null,
      customerId: row.customerId ?? null,
      mins: count(row.durationMins),
      scheduledDate: row.scheduledDate,
      endDate: row.endDate,
      startMinute: count(row.startMinute),
      frequency: row.frequency,
      status: row.status,
      firstAppointmentId: row.firstAppointmentId ?? null,
    }),
  }),

  define({
    key: 'estimates',
    path: 'estimates',
    table: s.estimates,
    module: 'estimates',
    entity: 'estimate',
    search: ['code', 'customerName', 'vehicleLabel'],
    sortable: ['code', 'customerName', 'totalHalalas', 'status', 'createdAt'],
    filterable: ['status', 'jobCardId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    present: (row) => ({
      ...meta(row),
      id: row.code,
      cust: row.customerName,
      veh: row.vehicleLabel,
      amount: sarString(row.totalHalalas),
      status: row.status,
      /* The VAT breakdown EstimateDetail / DiagnosticReport need (F-029). The
       * schema has carried these since the estimate router summed them from the
       * lines; `present()` omitted all but the total, so no screen could show a
       * subtotal-plus-VAT split without recomputing it client-side — which §5b
       * forbids. */
      subtotalHalalas: count(row.subtotalHalalas),
      taxHalalas: count(row.taxHalalas),
      discountHalalas: count(row.discountHalalas),
      totalHalalas: count(row.totalHalalas),
      jobCardId: row.jobCardId,
      /* The submitter, for the SOD row check: whoever raised the estimate may
       * not also approve it (F-004 client half). `approvedBy` is exposed beside
       * it so a screen can show who did approve, once one has. */
      submittedBy: row.submittedBy ?? null,
      approvedBy: row.approvedBy ?? null,
      /* The customer's e-signature (DF-007), beside the internal approval and
       * never instead of it: `customerSignedAt` is the customer saying yes,
       * `approvedBy` is the shop authorising the spend. A screen showing one as
       * the other would misstate who agreed to what. */
      customerSignedAt: row.customerSignedAt
        ? new Date(row.customerSignedAt as string | Date).toISOString()
        : null,
      customerSignatureChannel: row.customerSignatureChannel ?? null,
      /* Set only when staff recorded the signature on the customer's behalf
       * (0181): who, why, and how the customer said yes. */
      customerSignedByUserId: row.customerSignedByUserId ?? null,
      customerSignedByName: row.customerSignedByName ?? null,
      customerSignatureNote: row.customerSignatureNote ?? null,
      customerSignatureMethod: row.customerSignatureMethod ?? null,
      /* The column has been on the schema since the estimate router accepted
       * it on create; `present()` never exposed it, so no screen could refuse
       * an approval on an expired estimate or show the customer a deadline —
       * both of which need the date on the wire, not just enforced server-side
       * on write. Read-only here: nothing changes what a create/patch accepts. */
      validUntil: row.validUntil ? new Date(row.validUntil as string | Date).toISOString() : null,
    }),
  }),

  /* Canned Jobs — predefined, priced service packages (build-order item 5).
   * Read-only through the generic router, same as `estimates` itself: no
   * `writable` here, because every write needs the same full-replace-lines-
   * and-recompute-price transaction `estimates`' bespoke routes already run,
   * which `server/src/routes/canned-jobs.ts` provides at this same path. */
  define({
    key: 'cannedJobs',
    path: 'canned-jobs',
    table: s.cannedJobs,
    module: 'estimates',
    entity: 'canned_job',
    search: ['name', 'category'],
    sortable: ['name', 'priceHalalas', 'createdAt'],
    filterable: ['active', 'category'],
    defaultSort: { column: 'name', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      name: row.name,
      nameAr: row.nameAr ?? null,
      category: row.category ?? null,
      description: row.description ?? null,
      active: row.active,
      customerVisible: row.customerVisible,
      priceHalalas: count(row.priceHalalas),
      lineCount: count(row.lineCount),
      /* CC-02: which job-card service this package is the garage's standard
       * bundle for, and the standard job time a job card's expected duration
       * prefills from. Both null on a package that makes no such claim. */
      service: row.service ?? null,
      standardMinutes: row.standardMinutes ?? null,
    }),
  }),

  /* Declined Job Tracking & Follow-Up (Sprint 1, P0). Read + follow-up-`PATCH`
   * only — `writable: true` is what turns `PATCH` on at all (§`registerOne`),
   * and `WRITERS.declinedJobs.create` is `z.never()`, so a direct
   * `POST /declined-jobs` always 400s: every row is created by
   * `POST /estimates/:id/lines/:lineId/decline` or the whole-estimate
   * `/reject` fan-out, never by the generic collection route. */
  define({
    key: 'declinedJobs',
    path: 'declined-jobs',
    table: s.declinedJobs,
    module: 'estimates',
    entity: 'declined_job',
    search: ['customerName', 'vehicleLabel', 'description'],
    sortable: ['declinedAt', 'followUpDate', 'valueHalalas', 'status', 'createdAt'],
    filterable: ['status', 'estimateId', 'reasonCategory', 'safetySeverity', 'advisorId'],
    defaultSort: { column: 'declinedAt', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      estimateId: row.estimateId,
      estimateLineId: row.estimateLineId ?? null,
      jobCardId: row.jobCardId ?? null,
      customer: row.customerName,
      vehicle: row.vehicleLabel,
      advisorId: row.advisorId ?? null,
      description: row.description,
      reasonCategory: row.reasonCategory,
      reasonNotes: row.reasonNotes ?? null,
      safetySeverity: row.safetySeverity,
      value: sarString(row.valueHalalas),
      valueHalalas: count(row.valueHalalas),
      status: row.status,
      followUpDate: row.followUpDate ?? null,
      followUpNotes: row.followUpNotes ?? null,
      declinedAt: row.declinedAt ? new Date(row.declinedAt as string | Date).toISOString() : null,
      resolvedAt: row.resolvedAt ? new Date(row.resolvedAt as string | Date).toISOString() : null,
    }),
  }),

  /* Digital Vehicle Health Check — inspection findings (Sprint 2, P0). Read +
   * `PATCH` (severity/notes/estimate-line link) through the generic router;
   * `writable: true` is what turns `PATCH` on, and
   * `WRITERS.inspectionFindings.create` is `z.never()` — every row is born
   * from `POST /job-cards/:id/inspection-findings`
   * (`server/src/routes/inspection.ts`), the bespoke route gated on
   * `jobcards:e` rather than `jobcards:c`, because the matrix gives
   * technician view-and-edit on job cards and never create — and creating a
   * finding while walking an inspection is exactly the technician's own act. */
  define({
    key: 'inspectionFindings',
    path: 'inspection-findings',
    table: s.inspectionFindings,
    module: 'jobcards',
    entity: 'inspection_finding',
    search: ['category', 'item'],
    sortable: ['createdAt', 'severity'],
    filterable: ['jobCardId', 'severity', 'estimateLineId', 'reviewStatus'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => {
      const at = (value: unknown) => (value ? new Date(value as string | Date).toISOString() : null)
      return {
        ...meta(row),
        jobCardId: row.jobCardId,
        category: row.category,
        categoryAr: row.categoryAr ?? null,
        item: row.item,
        itemAr: row.itemAr ?? null,
        severity: row.severity,
        internalNote: row.internalNote ?? null,
        customerNote: row.customerNote ?? null,
        estimateLineId: row.estimateLineId ?? null,
        recordedBy: row.recordedBy ?? null,
        /* GL-06 review flow: each stage's actor and time. */
        reviewStatus: row.reviewStatus,
        checkRequestedBy: row.checkRequestedBy ?? null,
        checkRequestedAt: at(row.checkRequestedAt),
        checkRequestNote: row.checkRequestNote ?? null,
        supervisorDecidedBy: row.supervisorDecidedBy ?? null,
        supervisorDecidedAt: at(row.supervisorDecidedAt),
        supervisorNote: row.supervisorNote ?? null,
        advisorReleasedBy: row.advisorReleasedBy ?? null,
        advisorReleasedAt: at(row.advisorReleasedAt),
        customerPriceHalalas: row.customerPriceHalalas ?? null,
        customerDecidedBy: row.customerDecidedBy ?? null,
        customerDecidedAt: at(row.customerDecidedAt),
        customerDecisionSource: row.customerDecisionSource ?? null,
      }
    },
  }),

  /* The evidence attached to a finding above. Read + `PATCH` (annotations
   * only) through the generic router; `WRITERS.inspectionMedia.create` is
   * `z.never()` — every row is born from the multipart upload route, the only
   * place a file's bytes can arrive. `url` never exposes the on-disk
   * `storageKey`; it points at the gated streaming route instead. */
  define({
    key: 'inspectionMedia',
    path: 'inspection-media',
    table: s.inspectionMedia,
    module: 'jobcards',
    entity: 'inspection_media',
    search: [],
    sortable: ['createdAt'],
    filterable: ['findingId', 'jobCardId', 'kind', 'stage'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      findingId: row.findingId,
      jobCardId: row.jobCardId,
      kind: row.kind,
      stage: row.stage,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      annotations: row.annotations ?? [],
      uploadedBy: row.uploadedBy ?? null,
      /* Relative to the API root, no leading slash — the same convention
       * every bespoke action path in the app's `api.ts`/`inspection-api.ts`
       * uses (`jobs/:id/transition`, `inspection-findings/:id/media`), so the
       * client can join it onto `API_URL` (which already carries `/api/v1`)
       * without knowing this is a special case. */
      url: `inspection-media/${row.id}/file`,
    }),
  }),

  /* Customer sign-off at delivery (Sprint 2, P0). Read + `PATCH` (checklist,
   * odometer) through the generic router; `WRITERS.deliverySignoffs.create`
   * is `z.never()` — every row is born from
   * `POST /job-cards/:id/delivery-signoff` (`server/src/routes/delivery.ts`),
   * the multipart route that is the only place a signature image's bytes can
   * arrive. `url` never exposes the on-disk `storageKey`; it points at the
   * gated streaming route instead, same convention as `inspectionMedia`. */
  define({
    key: 'deliverySignoffs',
    path: 'delivery-signoffs',
    table: s.deliverySignoffs,
    module: 'jobcards',
    entity: 'delivery_signoff',
    search: [],
    sortable: ['createdAt'],
    filterable: ['jobCardId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      jobCardId: row.jobCardId,
      signedByName: row.signedByName,
      agreedAt: row.agreedAt ? new Date(row.agreedAt as string | Date).toISOString() : null,
      checklist: row.checklist ?? {},
      odometerOut: row.odometerOut ?? null,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      url: `delivery-signoffs/${row.id}/signature`,
    }),
  }),

  /* A gate pass — the one-time permission for a vehicle to leave the yard
   * (MM-09). Read-only through the generic router: a pass is born from
   * `POST /job-cards/:id/gate-pass` and spent by `POST /gate-passes/scan`
   * (`server/src/routes/gate-pass.ts`), and there is no `PATCH` in between —
   * which is what makes the pass single-use. A generic `PATCH` that could set
   * `status` would let anyone holding `jobcards:e` mint a second exit for a
   * pass that was already spent, so the collection offers reads and the two
   * bespoke routes own every write. `usedBy` is the guard who let the vehicle
   * out: the row says not only that the car left but who released it. */
  define({
    key: 'gatePasses',
    path: 'gate-passes',
    table: s.gatePasses,
    module: 'jobcards',
    entity: 'gate_pass',
    search: ['code', 'vehicleLabel', 'customerName', 'jobCardCode'],
    sortable: ['expiresAt', 'usedAt', 'createdAt'],
    filterable: ['jobCardId', 'status'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      jobCardId: row.jobCardId,
      code: row.code,
      status: row.status,
      expiresAt: row.expiresAt ? new Date(row.expiresAt as string | Date).toISOString() : null,
      vehicleLabel: row.vehicleLabel ?? null,
      customerName: row.customerName ?? null,
      jobCardCode: row.jobCardCode ?? null,
      usedAt: row.usedAt ? new Date(row.usedAt as string | Date).toISOString() : null,
    }),
  }),

  /* ------------------------------------------------------------- invoicing */
  define({
    key: 'invoices',
    path: 'invoices',
    table: s.invoices,
    module: 'invoices',
    entity: 'invoice',
    search: ['code', 'customerName'],
    sortable: ['code', 'customerName', 'dueDate', 'totalHalalas', 'status', 'createdAt'],
    filterable: ['status', 'customerId', 'jobCardId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    /* Finance F1-06: the invoice's move (`out_invoice`), its payment state and
     * its residual, from the entry's mutable twin. One query per page; an
     * invoice with no posted entry has none. */
    augment: async (tx, rows) => {
      const facts = await moveFactsOf(
        tx,
        'invoice',
        rows.map((row) => String(row.id)),
      )
      /* Finance F1-07: the payments matched against each move, and whether a
       * still-open invoice is the account of a corporate, insurer or fleet
       * customer (released on account at the gate, D1). */
      const matched = await matchedPaymentsOf(
        tx,
        [...facts.values()].flatMap((f) => (f.moveId ? [f.moveId] : [])),
      )
      const customerIds = [...new Set(rows.flatMap((row) => (typeof row.customerId === 'string' ? [row.customerId] : [])))]
      const accountCustomers = new Map(
        customerIds.length
          ? (
              await tx
                .select({ customerId: s.partners.customerId, kind: s.partners.customerKind, name: s.partners.name, nameAr: s.partners.nameAr })
                .from(s.partners)
                .where(inArray(s.partners.customerId, customerIds))
            )
              .filter((p) => isCorporateCustomerKind(p.kind))
              .map((p) => [String(p.customerId), { name: p.name, nameAr: p.nameAr ?? null }] as const)
          : [],
      )
      return rows.map((row) => {
        const move = facts.get(String(row.id)) ?? NO_MOVE
        return {
          ...row,
          move,
          matchedPayments: move.moveId ? (matched.get(move.moveId) ?? []) : [],
          onAccountCustomer: typeof row.customerId === 'string' ? (accountCustomers.get(row.customerId) ?? null) : null,
        }
      })
    },
    present: (row) => ({
      ...meta(row),
      id: row.code,
      moveId: (row as { move?: MoveFacts }).move?.moveId ?? null,
      matchedPayments: (row as { matchedPayments?: MatchedPayment[] }).matchedPayments ?? [],
      onAccount:
        Boolean((row as { onAccountCustomer?: AccountCustomer | null }).onAccountCustomer) &&
        !['paid', 'draft', 'cancelled', 'credited'].includes(String(row.status)) &&
        !['paid', 'in_payment', 'reversed'].includes(String((row as { move?: MoveFacts }).move?.paymentState ?? '')),
      /* The account the vehicle is released on (D1): the partner's name in both
       * languages, for the delivery desk. */
      onAccountPartnerName: (row as { onAccountCustomer?: AccountCustomer | null }).onAccountCustomer?.name ?? null,
      onAccountPartnerNameAr: (row as { onAccountCustomer?: AccountCustomer | null }).onAccountCustomer?.nameAr ?? null,
      paymentState: (row as { move?: MoveFacts }).move?.paymentState ?? null,
      residualHalalas: (row as { move?: MoveFacts }).move?.residualHalalas ?? null,
      cust: row.customerName,
      /* Finance F1-07: the billed customer, so the Register Payment wizard can
       * offer a partner's open invoices. */
      customerId: row.customerId ?? null,
      amount: sarString(row.totalHalalas),
      due: dateUS(row.dueDate),
      status: row.status,
      subtotalHalalas: count(row.subtotalHalalas),
      taxHalalas: count(row.taxHalalas),
      discountHalalas: count(row.discountHalalas),
      totalHalalas: count(row.totalHalalas),
      paidHalalas: count(row.paidHalalas),
      /* Issued credit notes (`drizzle/0032`): the total credited, and the part
       * of it that reduced the receivable. The balance is net of the latter —
       * the rest of a credit was already paid and is refundable instead. */
      creditedHalalas: count(row.creditedHalalas),
      creditAppliedHalalas: count(row.creditAppliedHalalas),
      balanceHalalas:
        count(row.totalHalalas) - count(row.paidHalalas) - count(row.creditAppliedHalalas),
      issuedAt: row.issuedAt ? new Date(row.issuedAt).toISOString() : null,
      /* ZATCA Phase 2: a standard invoice is not shareable until cleared, so
       * its QR is withheld while it is pending clearance or was rejected. */
      qrCode: zatcaQrVisible(row) ? row.qrCode : null,
      zatcaStatus: row.zatcaStatus ?? null,
      zatcaProfile: row.zatcaProfile ?? null,
      zatcaUuid: row.zatcaUuid ?? null,
      icv: row.icv ?? null,
      jobCardId: row.jobCardId ?? null,
      /* The estimate this was raised from (DF-007), so a screen can walk the
       * chain back without a second lookup. */
      estimateId: row.estimateId ?? null,
      /* The buyer's VAT number was already on the wire; the seller's was not,
       * so no screen could show the real registration a document was actually
       * issued under — only a literal a screen hardcoded. Null until issued:
       * `POST /invoices/:id/issue` is what captures it, from the organization,
       * onto the row. */
      buyerVatNumber: row.buyerVatNumber ?? null,
      sellerVatNumber: row.sellerVatNumber ?? null,
    }),
  }),

  define({
    key: 'invoiceLines',
    path: 'invoice-lines',
    table: s.invoiceLines,
    module: 'invoices',
    entity: 'invoice_line',
    search: ['description', 'partSku'],
    sortable: ['sort', 'createdAt'],
    filterable: ['invoiceId', 'kind'],
    defaultSort: { column: 'sort', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      desc: row.description,
      ar: row.descriptionAr ?? '',
      kind: row.kind,
      qty: row.qty,
      unit: sarNumber(row.unitPriceHalalas),
      part: row.partSku ?? '',
      unitPriceHalalas: count(row.unitPriceHalalas),
      invoiceId: row.invoiceId,
      /* Finance F1-06: the line's tax and income-account override (null = the
       * defaults). */
      taxId: row.taxId ?? null,
      incomeAccountId: row.incomeAccountId ?? null,
    }),
  }),

  define({
    key: 'invoicePayments',
    path: 'payments',
    table: s.payments,
    module: 'payments',
    entity: 'payment',
    search: ['reference', 'method'],
    sortable: ['paidOn', 'amountHalalas', 'createdAt'],
    filterable: ['invoiceId', 'method'],
    defaultSort: { column: 'paidOn', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      date: dateGB(row.paidOn),
      method: row.method,
      ar_method: row.methodAr ?? '',
      ref: row.reference ?? '',
      amount: sarNumber(row.amountHalalas),
      amountHalalas: count(row.amountHalalas),
      invoiceId: row.invoiceId,
    }),
  }),

  define({
    key: 'receipts',
    path: 'receipts',
    table: s.receipts,
    module: 'payments',
    entity: 'receipt',
    search: ['code', 'customerName', 'invoiceCode'],
    sortable: ['code', 'receiptDate', 'amountHalalas', 'createdAt'],
    filterable: ['status', 'method'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    present: (row) => ({
      ...meta(row),
      id: row.code,
      date: dateUS(row.receiptDate),
      customer: row.customerName,
      invoice: row.invoiceCode ?? '',
      method: row.method,
      amount: sarString(row.amountHalalas),
      status: row.status,
      amountHalalas: count(row.amountHalalas),
    }),
  }),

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

  /* ------------------------------------------------------------------ team */
  define({
    key: 'technicians',
    path: 'technicians',
    table: s.technicians,
    module: 'technicians',
    entity: 'technician',
    search: ['name', 'specialty'],
    sortable: ['name', 'activeJobs', 'rating', 'createdAt'],
    filterable: [],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      name: row.name,
      specialty: row.specialty ?? '',
      jobs: count(row.activeJobs),
      rating: row.rating == null ? '' : row.rating.toFixed(1),
    }),
  }),

  define({
    key: 'departments',
    path: 'admin/departments',
    table: s.departments,
    /* Split from 'admin' (F-038): Staff-Directory/HR-Management/Departments
     * are all 'hr'-module screens, and HR (and Accountant, who also holds an
     * 'hr' grant) need to read this collection without gaining 'admin'
     * itself — branches, users, integrations and templates are not an HR
     * concern. See packages/contract/src/rbac.ts's 'departments' module. */
    module: 'departments',
    entity: 'department',
    search: ['name', 'head', 'costCenter'],
    sortable: ['name', 'headcount', 'createdAt'],
    filterable: [],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      name: row.name,
      head: row.head ?? '',
      headcount: count(row.headcount),
      costCenter: row.costCenter ?? '',
      branch: row.branchLabel ?? '',
      icon: row.icon ?? '',
    }),
    /* F-039: the collection had no writer at all — DepartmentFormModal's "Add
     * Department" 404'd for every role, owner and superadmin included. */
    writable: true,
  }),

  /* ------------------------------------------------------------------- CRM */
  define({
    key: 'leads',
    path: 'crm/leads',
    table: s.leads,
    module: 'crm',
    entity: 'lead',
    search: ['name', 'company', 'source'],
    sortable: ['name', 'valueHalalas', 'score', 'stage', 'createdAt'],
    filterable: ['stage', 'source'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      name: row.name,
      company: row.company ?? '',
      value: sarString(row.valueHalalas),
      source: row.source ?? '',
      stage: row.stage,
      date: dateUS(row.leadDate),
      score: count(row.score),
    }),
  }),

  define({
    key: 'opportunities',
    path: 'crm/opportunities',
    table: s.opportunities,
    module: 'crm',
    entity: 'opportunity',
    search: ['name', 'company', 'ownerName'],
    sortable: ['name', 'valueHalalas', 'stage', 'closeDate', 'createdAt'],
    filterable: ['stage'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      name: row.name,
      company: row.company ?? '',
      value: sarString(row.valueHalalas),
      stage: row.stage,
      prob: `${count(row.probabilityPct)}%`,
      close: dateUS(row.closeDate),
      owner: row.ownerName ?? '',
    }),
  }),

  define({
    key: 'campaigns',
    path: 'crm/campaigns',
    table: s.campaigns,
    module: 'crm',
    entity: 'campaign',
    search: ['name'],
    sortable: ['name', 'reach', 'conversions', 'createdAt'],
    filterable: ['type', 'status'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      name: row.name,
      type: row.type,
      status: row.status,
      start: dateUS(row.startDate),
      end: dateUS(row.endDate),
      reach: count(row.reach),
      opens: count(row.opens),
      clicks: count(row.clicks),
      conversions: count(row.conversions),
      budget: sarString(row.budgetHalalas),
      spent: sarString(row.spentHalalas),
    }),
  }),

  define({
    key: 'segments',
    path: 'crm/segments',
    table: s.segments,
    module: 'crm',
    entity: 'segment',
    search: ['name', 'rules'],
    sortable: ['name', 'memberCount', 'createdAt'],
    filterable: [],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      name: row.name,
      count: count(row.memberCount),
      rules: row.rules ?? '',
      lastUpdated: row.lastUpdatedLabel ?? '',
    }),
  }),

  define({
    key: 'crmTasks',
    path: 'crm/tasks',
    table: s.crmTasks,
    module: 'crm',
    entity: 'crm_task',
    search: ['title', 'assignedTo'],
    sortable: ['title', 'dueDate', 'priority', 'status', 'createdAt'],
    filterable: ['status', 'priority', 'type'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      title: row.title,
      assigned: row.assignedTo ?? '',
      due: dateUS(row.dueDate),
      priority: row.priority,
      status: row.status,
      type: row.type ?? '',
    }),
  }),

  define({
    /** Customer feedback (F-027). Gated on `crm` — the module the customer
     *  success surfaces live under. Writable, so the capture form persists;
     *  read-back is tenant-scoped by RLS like everything else. */
    key: 'feedback',
    path: 'customer-feedback',
    table: s.customerFeedback,
    module: 'crm',
    entity: 'customer_feedback',
    search: ['comment', 'customerName'],
    sortable: ['rating', 'createdAt'],
    filterable: ['rating', 'jobCardId', 'customerId'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      rating: count(row.rating),
      comment: row.comment ?? '',
      customer: row.customerName ?? '',
      jobCardId: row.jobCardId,
      customerId: row.customerId,
    }),
  }),

  /* ------------------------------------------------------------ accounting */
  define({
    key: 'chartOfAccounts',
    path: 'accounting/coa',
    table: s.chartOfAccounts,
    module: 'accounting',
    entity: 'account',
    search: ['code', 'name', 'nameAr'],
    sortable: ['code', 'name', 'balanceHalalas'],
    filterable: ['type', 'parentId', 'accountType', 'groupId', 'deprecated'],
    defaultSort: { column: 'code', dir: 'asc' },
    codeColumn: 'code',
    /* Finance F1-01: an accountant adds, edits and archives accounts here.
     * `type` is derived from `accountType` (the 0147 trigger), and the balance
     * moves only by posting — neither is in `accountCreate`. Deleting an
     * account the ledger has used is refused by its writer. */
    writable: true,
    deletable: true,
    present: (row) => ({
      ...meta(row),
      code: row.code,
      name: row.name,
      nameAr: row.nameAr ?? '',
      type: row.type,
      accountType: row.accountType,
      reconcile: row.reconcile,
      deprecated: row.deprecated,
      currency: row.currency ?? '',
      note: row.note ?? '',
      groupId: row.groupId,
      parentId: row.parentId,
      odooExternalId: row.odooExternalId ?? '',
      balance: sarString(row.balanceHalalas),
      balanceHalalas: count(row.balanceHalalas),
      children: count(row.childrenCount),
    }),
  }),

  define({
    /* Odoo's `account.group` (finance F1-01, `drizzle/0147`): headings over
     * ranges of account codes. Org-level; the writer pins `branchId` null. */
    key: 'accountGroups',
    path: 'accounting/account-groups',
    table: s.accountGroups,
    module: 'accounting',
    entity: 'account_group',
    search: ['name', 'nameAr', 'codePrefixStart'],
    sortable: ['codePrefixStart', 'name'],
    filterable: ['parentId'],
    defaultSort: { column: 'codePrefixStart', dir: 'asc' },
    writable: true,
    deletable: true,
    present: (row) => ({
      ...meta(row),
      codePrefixStart: row.codePrefixStart,
      codePrefixEnd: row.codePrefixEnd,
      name: row.name,
      nameAr: row.nameAr ?? '',
      parentId: row.parentId,
      odooExternalId: row.odooExternalId ?? '',
    }),
  }),

  define({
    /* Odoo's `account.journal` (finance F1-03, `drizzle/0149`). Org-level but
     * for cash journals, which may belong to a branch; `r_branch` shows a
     * branch the organization's journals and its own cash journal. Retired
     * with `active`, never deleted: entries and their numbers name it. */
    key: 'accountJournals',
    path: 'accounting/journals',
    table: s.accountJournals,
    module: 'accounting',
    entity: 'account_journal',
    search: ['code', 'name', 'nameAr'],
    sortable: ['code', 'name', 'type'],
    filterable: ['type', 'active', 'branchId'],
    defaultSort: { column: 'code', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    deletable: false,
    present: (row) => ({
      ...meta(row),
      code: row.code,
      name: row.name,
      nameAr: row.nameAr ?? '',
      type: row.type,
      defaultAccountId: row.defaultAccountId,
      suspenseAccountId: row.suspenseAccountId,
      profitAccountId: row.profitAccountId,
      lossAccountId: row.lossAccountId,
      branchId: row.branchId,
      cashBranchId: row.type === 'cash' ? row.branchId : null,
      active: row.active,
      odooExternalId: row.odooExternalId ?? '',
    }),
  }),

  define({
    key: 'journalEntries',
    path: 'accounting/journal-entries',
    table: s.journalEntries,
    module: 'accounting',
    entity: 'journal_entry',
    search: ['code', 'ref', 'narration'],
    /* The ledger's search reaches the lines an entry posted to and the
     * accounts those lines hit — "Accounts Payable" and "2000" are how a
     * bookkeeper remembers a posting, and neither word is on the header. The
     * lines are read through an `exists` correlated on the entry's id, so they
     * are read under the entry's own row-level security.
     *
     * The facets this answers are named in the contract
     * (`journalSearchFacet`: code, reference, narration, accountCode,
     * accountName, lineNarration) and `server/tests/journal-entry-search.test.ts`
     * proves each one is reachable. */
    searchRelations: [
      {
        table: s.journalLines,
        foreignKey: 'journalEntryId',
        columns: ['accountCode', 'narration'],
        join: {
          table: s.chartOfAccounts,
          foreignKey: 'accountId',
          columns: ['name'],
        },
      },
    ],
    sortable: ['code', 'entryDate', 'debitHalalas', 'status'],
    filterable: ['status'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    /* Finance F1-04: the payment state and residual live in the entry's
     * mutable twin (`journal_entry_payment_state`), not on the frozen row. One
     * query per page; an entry with no twin (a plain entry, or any posted
     * before 0150) simply has no payment state. */
    augment: async (tx, rows) => {
      const ids = rows.map((row) => String(row.id))
      if (ids.length === 0) return rows
      const twins = await tx
        .select({
          id: s.journalEntryPaymentState.journalEntryId,
          paymentState: s.journalEntryPaymentState.paymentState,
          residual: s.journalEntryPaymentState.amountResidualHalalas,
        })
        .from(s.journalEntryPaymentState)
        .where(inArray(s.journalEntryPaymentState.journalEntryId, ids))
      const byId = new Map(twins.map((twin) => [twin.id, twin]))
      /* Finance F1-05: the partner, by its own id (postings from F1-05 on) or
       * by the customer / supplier id F1-04 stored (resolved through the
       * partner's back-reference; 0106 forbids rewriting those rows). */
      const partnerKeys = [...new Set(rows.flatMap((row) => (row.partnerId ? [String(row.partnerId)] : [])))]
      const partnerByKey = await partnersByAnyId(tx, partnerKeys)
      return rows.map((row) => ({
        ...row,
        twin: byId.get(String(row.id)) ?? null,
        partner: row.partnerId ? (partnerByKey.get(String(row.partnerId)) ?? null) : null,
      }))
    },
    present: (row) => ({
      ...meta(row),
      id: row.code,
      date: dateUS(row.entryDate),
      ref: row.ref ?? '',
      narration: row.narration ?? '',
      debit: sarString(row.debitHalalas),
      credit: sarString(row.creditHalalas),
      status: row.status,
      /* Finance F1-03: the journal's code, which is the prefix of the
       * entry's own number (`INV/2026/00001`; a journal's code cannot change
       * once it has numbered an entry). An entry posted before journals has
       * no journal and is shown as a legacy entry. */
      journal: row.journalId ? row.code.split('/')[0] : LEGACY_JOURNAL_LABEL.en,
      journalAr: row.journalId ? row.code.split('/')[0] : LEGACY_JOURNAL_LABEL.ar,
      journalId: row.journalId,
      /* Finance F1-04 (Odoo `account.move`). `moveType` of an entry posted
       * before 0150 is the column default `entry`; its `state` is derived from
       * `status`, as the trigger does for new rows. */
      moveType: row.moveType,
      state: row.state ?? moveStateOfStatus(row.status),
      partnerId: row.partnerId,
      /* F1-05: the resolved partner (see `augment`). */
      resolvedPartnerId: partnerOfRow(row)?.id ?? null,
      partnerName: partnerOfRow(row)?.name ?? null,
      partnerNameAr: partnerOfRow(row)?.nameAr ?? null,
      invoiceDate: row.invoiceDate,
      invoiceDateDue: row.invoiceDateDue,
      reversedEntryId: row.reversedEntryId,
      paymentState: (row as typeof row & { twin?: { paymentState: string } | null }).twin?.paymentState ?? null,
      amountResidualHalalas:
        (row as typeof row & { twin?: { residual: number } | null }).twin?.residual ?? null,
    }),
  }),

  /* Odoo's `account.payment.term` (finance F1-05, `drizzle/0151`).
   * Org-level. Deletable only while no partner names it (the writer's
   * `beforeDelete`, 409 in both languages); `active` retires one otherwise. */
  define({
    key: 'paymentTerms',
    path: 'accounting/payment-terms',
    table: s.paymentTerms,
    module: 'accounting',
    entity: 'payment_term',
    search: ['name', 'nameAr'],
    sortable: ['name', 'createdAt'],
    filterable: ['active'],
    defaultSort: { column: 'name', dir: 'asc' },
    writable: true,
    deletable: true,
    present: (row) => ({
      ...meta(row),
      name: row.name,
      nameAr: row.nameAr ?? '',
      lines: row.lines,
      active: row.active,
      odooExternalId: row.odooExternalId ?? '',
    }),
  }),

  /* Odoo's `account.tax` (finance F1-06, `drizzle/0152`). Org-level.
   * Deletable only while no document line or journal line names it (the
   * writer's `beforeDelete`, 409 in both languages); `active` retires one
   * otherwise. `accountCode` / `refundAccountCode` are read-only conveniences
   * so a list needs no second query. */
  define({
    key: 'accountTaxes',
    path: 'accounting/taxes',
    table: s.accountTaxes,
    module: 'accounting',
    entity: 'account_tax',
    search: ['code', 'name', 'nameAr'],
    sortable: ['code', 'name', 'sequence', 'createdAt'],
    filterable: ['active', 'typeTaxUse', 'treatment'],
    defaultSort: { column: 'sequence', dir: 'asc' },
    writable: true,
    deletable: true,
    augment: async (tx, rows) => {
      const ids = [
        ...new Set(rows.flatMap((r) => [r.accountId, r.refundAccountId]).filter((v): v is string => typeof v === 'string')),
      ]
      if (ids.length === 0) return rows
      const accounts = await tx
        .select({ id: s.chartOfAccounts.id, code: s.chartOfAccounts.code })
        .from(s.chartOfAccounts)
        .where(inArray(s.chartOfAccounts.id, ids))
      const codeById = new Map(accounts.map((a) => [a.id, a.code]))
      return rows.map((r) => ({
        ...r,
        accountCode: r.accountId ? (codeById.get(String(r.accountId)) ?? null) : null,
        refundAccountCode: r.refundAccountId ? (codeById.get(String(r.refundAccountId)) ?? null) : null,
      }))
    },
    present: (row) => ({
      ...meta(row),
      code: row.code,
      name: row.name,
      nameAr: row.nameAr ?? null,
      typeTaxUse: row.typeTaxUse,
      amountType: row.amountType,
      amountBps: count(row.amountBps),
      treatment: row.treatment,
      accountId: row.accountId ?? null,
      accountCode: (row as { accountCode?: string | null }).accountCode ?? null,
      refundAccountId: row.refundAccountId ?? null,
      refundAccountCode: (row as { refundAccountCode?: string | null }).refundAccountCode ?? null,
      priceInclude: row.priceInclude,
      sequence: row.sequence,
      active: row.active,
      odooExternalId: row.odooExternalId ?? null,
    }),
  }),

  /* The boxes of the VAT return (finance F1-06). Read-only. */
  define({
    key: 'taxGrids',
    path: 'accounting/tax-grids',
    table: s.taxGrids,
    module: 'accounting',
    entity: 'tax_grid',
    search: ['code', 'name', 'nameAr'],
    sortable: ['code', 'name', 'createdAt'],
    filterable: ['kind'],
    defaultSort: { column: 'code', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      code: row.code,
      name: row.name,
      nameAr: row.nameAr ?? null,
      kind: row.kind,
      sign: row.sign,
    }),
  }),

  /* Odoo's `res.partner` (finance F1-05, `drizzle/0151`): the one
   * counterparty table, a mirror of each customer and supplier (kept in step
   * by triggers) plus the accounting fields neither carries. Read on
   * `customers:v` or `procurement:v` (the supplier directory's module); a
   * write needs `c` / `e` on the module of each side the partner's kind
   * covers (`WRITERS.partners`). Archived with `active`, never deleted. */
  define({
    key: 'partners',
    path: 'partners',
    table: s.partners,
    module: 'customers',
    alsoModules: ['procurement'],
    entity: 'partner',
    search: ['name', 'nameAr', 'ref', 'vatNumber', 'crNumber', 'phone', 'email'],
    sortable: ['name', 'ref', 'kind', 'createdAt'],
    filterable: ['kind', 'active', 'customerKind', 'customerId', 'supplierId', 'isCompany'],
    defaultSort: { column: 'name', dir: 'asc' },
    writable: true,
    deletable: false,
    present: (row) => ({
      ...meta(row),
      kind: row.kind,
      isCompany: row.isCompany,
      name: row.name,
      nameAr: row.nameAr ?? null,
      ref: row.ref ?? null,
      active: row.active,
      odooExternalId: row.odooExternalId ?? null,
      customerId: row.customerId,
      supplierId: row.supplierId,
      vatNumber: row.vatNumber ?? null,
      crNumber: row.crNumber ?? null,
      email: row.email ?? null,
      phone: row.phone ?? null,
      website: row.website ?? null,
      lang: row.lang ?? null,
      buildingNumber: row.buildingNumber ?? null,
      street: row.street ?? null,
      streetAr: row.streetAr ?? null,
      district: row.district ?? null,
      districtAr: row.districtAr ?? null,
      city: row.city ?? null,
      cityAr: row.cityAr ?? null,
      postalCode: row.postalCode ?? null,
      additionalNumber: row.additionalNumber ?? null,
      unitNumber: row.unitNumber ?? null,
      shortAddress: row.shortAddress ?? null,
      customerKind: row.customerKind,
      receivableAccountId: row.receivableAccountId,
      creditLimitHalalas: row.creditLimitHalalas == null ? null : count(row.creditLimitHalalas),
      paymentTermId: row.paymentTermId,
      payableAccountId: row.payableAccountId,
      supplierPaymentTermId: row.supplierPaymentTermId,
      bankName: row.bankName ?? null,
      iban: row.iban ?? null,
      customerRank: row.customerRank,
      supplierRank: row.supplierRank,
    }),
  }),

  define({
    key: 'expenses',
    path: 'accounting/expenses',
    table: s.expenses,
    module: 'accounting',
    entity: 'expense',
    search: ['code', 'category', 'vendor'],
    sortable: ['code', 'expenseDate', 'amountHalalas', 'status'],
    filterable: ['status', 'category'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    present: (row) => ({
      ...meta(row),
      id: row.code,
      date: dateUS(row.expenseDate),
      category: row.category ?? '',
      vendor: row.vendor ?? '',
      amount: sarString(row.amountHalalas),
      status: row.status,
    }),
  }),

  define({
    /** Bank statement lines (F-028) — the bank side BankReconciliation matches
     *  the recorded receipts against. Gated on `accounting`, the module the
     *  reconciliation surface declares (ReportSuite). Read-only through the
     *  generic router; the reconciling write is `POST /bank-statements/:id/match`
     *  (routes/bank.ts), gated on `accounting:e`. */
    key: 'bankStatements',
    path: 'bank-statements',
    table: s.bankStatements,
    module: 'accounting',
    entity: 'bank_statement',
    search: ['description', 'reference'],
    sortable: ['statementDate', 'amountHalalas', 'createdAt'],
    filterable: ['matched', 'direction'],
    defaultSort: { column: 'statementDate', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      date: dateUS(row.statementDate),
      description: row.description,
      reference: row.reference ?? '',
      account: row.bankAccount ?? '',
      amount: sarString(row.amountHalalas),
      amountHalalas: count(row.amountHalalas),
      direction: row.direction,
      matched: row.matched,
      matchedReceiptId: row.matchedReceiptId,
      /* The other two book-side targets (finance F2-10, `drizzle/0159`). At
       * most one of the three is non-null — the database holds that as
       * `bank_statements_one_book_side_check` — so which one it is *is* the
       * match kind, and `matchKind` is derived here rather than stored: a
       * stored copy could disagree with the columns it describes. */
      matchedAccountPaymentId: row.matchedAccountPaymentId,
      matchedJournalEntryId: row.matchedJournalEntryId,
      matchKind: row.matchedReceiptId
        ? 'receipt'
        : row.matchedAccountPaymentId
          ? 'account_payment'
          : row.matchedJournalEntryId
            ? 'journal_entry'
            : 'none',
    }),
  }),

  define({
    /** Saved report definitions (F-028) so CustomReports can persist a report.
     *  Gated on `accounting`, the module the Custom Reports surface declares;
     *  writable through the generic router, and tenant-scoped by RLS so a user
     *  sees their organization's saved reports. */
    key: 'savedReports',
    path: 'saved-reports',
    table: s.savedReports,
    module: 'accounting',
    entity: 'saved_report',
    search: ['name', 'source'],
    sortable: ['name', 'createdAt'],
    filterable: ['source'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      name: row.name,
      source: row.source ?? '',
      owner: row.ownerName ?? '',
      definition: row.definition ?? {},
    }),
  }),

  /* ------------------------------------------------------ financial products */
  define({
    /** Insurance policies — the cover a customer holds on a vehicle (vertical A).
     *  Read-only through the generic router. Gated on `insurance` (F-034: split
     *  from `accounting`, which conflated ledger authority with claim
     *  adjudication — every grant here is `accounting`'s copied onto its own
     *  column, since no dedicated role exists yet to diverge them). Money is
     *  integer halalas; premium and coverage carry both the formatted string
     *  and the raw halalas. */
    key: 'insurancePolicies',
    path: 'insurance-policies',
    table: s.insurancePolicies,
    module: 'insurance',
    entity: 'insurance_policy',
    search: ['policyNumber', 'insurer', 'holderName', 'vehicleLabel'],
    sortable: ['policyNumber', 'insurer', 'premiumHalalas', 'endDate', 'status', 'createdAt'],
    filterable: ['status', 'type', 'customerId', 'vehicleId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'policyNumber',
    present: (row) => ({
      ...meta(row),
      policyNumber: row.policyNumber,
      insurer: row.insurer,
      type: row.type,
      holder: row.holderName,
      customerId: row.customerId,
      vehicleId: row.vehicleId,
      vehicleLabel: row.vehicleLabel,
      premium: sarString(row.premiumHalalas),
      premiumHalalas: count(row.premiumHalalas),
      coverage: sarString(row.coverageHalalas),
      coverageHalalas: count(row.coverageHalalas),
      start: dateUS(row.startDate),
      end: dateUS(row.endDate),
      status: row.status,
    }),
  }),

  define({
    /** Insurance claims — a request against a policy (vertical A). Read-only
     *  through the generic router; the lifecycle (submit/approve/reject/pay) is
     *  the bespoke router in `routes/insurance-claims.ts`, gated on the ceiling
     *  and segregation of duties like the estimate. Gated on `insurance` for
     *  the same reason as policies (F-034). `amountApproved` is null until
     *  approval. */
    key: 'insuranceClaims',
    path: 'insurance-claims',
    table: s.insuranceClaims,
    module: 'insurance',
    entity: 'insurance_claim',
    search: ['claimNumber', 'policyNumber', 'vehicleLabel', 'description'],
    sortable: ['claimNumber', 'amountClaimedHalalas', 'status', 'incidentDate', 'createdAt'],
    filterable: ['status', 'policyId', 'vehicleId', 'jobCardId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'claimNumber',
    present: (row) => ({
      ...meta(row),
      claimNumber: row.claimNumber,
      policyId: row.policyId,
      policyNumber: row.policyNumber,
      vehicleId: row.vehicleId,
      vehicleLabel: row.vehicleLabel,
      jobCardId: row.jobCardId,
      amountClaimed: sarString(row.amountClaimedHalalas),
      amountClaimedHalalas: count(row.amountClaimedHalalas),
      amountApproved: row.amountApprovedHalalas == null ? null : sarString(row.amountApprovedHalalas),
      amountApprovedHalalas: row.amountApprovedHalalas == null ? null : count(row.amountApprovedHalalas),
      status: row.status,
      incidentDate: dateUS(row.incidentDate),
      description: row.description,
      submittedBy: row.submittedBy ?? null,
      approvedBy: row.approvedBy ?? null,
      /* ── NS7 case fields ── */
      incidentId: row.incidentId ?? null,
      incidentType: row.incidentType,
      faultStatus: row.faultStatus,
      claimantType: row.claimantType,
      reportSource: row.reportSource,
      reportReference: row.reportReference ?? null,
      liabilityStatus: row.liabilityStatus,
      coverageStatus: row.coverageStatus,
      totalLossFlag: row.totalLossFlag,
      customerContribution: sarString(row.customerContributionHalalas),
      customerContributionHalalas: count(row.customerContributionHalalas),
      nextAction: row.nextAction ?? null,
      nextUpdateDue: row.nextUpdateDue ? new Date(row.nextUpdateDue).toISOString() : null,
    }),
  }),

  /* ── NS7 insurance cases ── Read-only through the generic router; every
   *  write is a named action on `routes/insurance-incidents.ts`. Gated on
   *  `insurance` for the same reason as claims (F-034). */
  define({
    key: 'insuranceIncidents',
    path: 'insurance-incidents',
    table: s.insuranceIncidents,
    module: 'insurance',
    entity: 'insurance_incident',
    search: ['incidentNumber', 'location', 'city', 'description', 'reportReference'],
    sortable: ['incidentNumber', 'occurredAt', 'incidentType', 'faultStatus', 'createdAt'],
    filterable: ['incidentType', 'faultStatus', 'reportSource', 'customerId'],
    defaultSort: { column: 'occurredAt', dir: 'desc' },
    codeColumn: 'incidentNumber',
    present: (row) => ({
      ...meta(row),
      incidentNumber: row.incidentNumber,
      occurredAt: new Date(row.occurredAt).toISOString(),
      location: row.location,
      city: row.city,
      description: row.description,
      incidentType: row.incidentType,
      faultStatus: row.faultStatus,
      reportSource: row.reportSource,
      reportReference: row.reportReference,
      reportDate: row.reportDate,
      customerId: row.customerId,
    }),
  }),

  define({
    key: 'insuranceIncidentParties',
    path: 'insurance-incident-parties',
    table: s.insuranceIncidentParties,
    module: 'insurance',
    entity: 'insurance_incident_party',
    search: ['vehicleLabel', 'driverName', 'claimantName', 'insurerName', 'policyNumber'],
    sortable: ['partyRole', 'vehicleLabel', 'claimantName', 'createdAt'],
    filterable: ['incidentId', 'partyRole', 'vehicleId', 'customerId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      incidentId: row.incidentId,
      partyRole: row.partyRole,
      vehicleId: row.vehicleId,
      vehicleLabel: row.vehicleLabel,
      driverName: row.driverName,
      driverLicense: row.driverLicense,
      claimantName: row.claimantName,
      customerId: row.customerId,
      insurerName: row.insurerName,
      policyNumber: row.policyNumber,
    }),
  }),

  define({
    key: 'insuranceCaseEvents',
    path: 'insurance-case-events',
    table: s.insuranceCaseEvents,
    module: 'insurance',
    entity: 'insurance_case_event',
    search: ['eventType', 'summary', 'actorLabel', 'externalRef'],
    sortable: ['createdAt', 'eventType', 'source'],
    filterable: ['claimId', 'incidentId', 'eventType', 'source'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      claimId: row.claimId,
      incidentId: row.incidentId,
      eventType: row.eventType,
      summary: row.summary,
      actorRole: row.actorRole,
      actorLabel: row.actorLabel,
      source: row.source,
      externalRef: row.externalRef,
    }),
  }),

  define({
    key: 'insuranceRepairAuthorizations',
    path: 'insurance-repair-authorizations',
    table: s.insuranceRepairAuthorizations,
    module: 'insurance',
    entity: 'insurance_repair_authorization',
    search: ['authorizationNumber', 'authorizedRepairer', 'scopeSummary', 'externalRef'],
    sortable: ['authorizationNumber', 'authorizedHalalas', 'status', 'authorizedAt', 'createdAt'],
    filterable: ['claimId', 'jobCardId', 'status', 'source'],
    defaultSort: { column: 'authorizedAt', dir: 'desc' },
    codeColumn: 'authorizationNumber',
    present: (row) => ({
      ...meta(row),
      authorizationNumber: row.authorizationNumber,
      claimId: row.claimId,
      jobCardId: row.jobCardId,
      authorizedRepairer: row.authorizedRepairer,
      scopeSummary: row.scopeSummary,
      authorized: sarString(row.authorizedHalalas),
      authorizedHalalas: count(row.authorizedHalalas),
      customerContribution: sarString(row.customerContributionHalalas),
      customerContributionHalalas: count(row.customerContributionHalalas),
      status: row.status,
      authorizedAt: new Date(row.authorizedAt).toISOString(),
      expiresAt: row.expiresAt ? new Date(row.expiresAt).toISOString() : null,
      source: row.source,
      externalRef: row.externalRef,
    }),
  }),

  define({
    key: 'insuranceClaimSupplements',
    path: 'insurance-claim-supplements',
    table: s.insuranceClaimSupplements,
    module: 'insurance',
    entity: 'insurance_claim_supplement',
    search: ['supplementNumber', 'description'],
    sortable: ['supplementNumber', 'amountHalalas', 'status', 'createdAt'],
    filterable: ['claimId', 'authorizationId', 'status', 'insurerResponse'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'supplementNumber',
    present: (row) => ({
      ...meta(row),
      supplementNumber: row.supplementNumber,
      claimId: row.claimId,
      authorizationId: row.authorizationId,
      description: row.description,
      amount: sarString(row.amountHalalas),
      amountHalalas: count(row.amountHalalas),
      status: row.status,
      insurerResponse: row.insurerResponse,
      respondedAt: row.respondedAt ? new Date(row.respondedAt).toISOString() : null,
      respondedBy: row.respondedBy,
    }),
  }),

  define({
    /** Provider register (NS7). A flat directory, writable through the generic
     *  router — RBAC (`insurance:c/e/d`), tenant RLS, audit and optimistic
     *  concurrency all come from it. `deliveryMode` is how the org meets the
     *  provider today (`MANUAL` · `HANDOFF` · `API`); `readiness` is what has
     *  actually been proven (`UNVERIFIED` · `BLOCKED` · `SANDBOX` · `LIVE`).
     *  LIVE is refused by the writer without recorded evidence — see
     *  `writers.ts`. No row claims a live integration the org does not hold. */
    key: 'insuranceProviders',
    path: 'insurance-providers',
    table: s.insuranceProviders,
    module: 'insurance',
    entity: 'insurance_provider',
    search: ['code', 'name', 'category', 'owner'],
    sortable: ['code', 'name', 'category', 'deliveryMode', 'readiness', 'createdAt'],
    filterable: ['category', 'deliveryMode', 'readiness'],
    defaultSort: { column: 'name', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      code: row.code,
      name: row.name,
      category: row.category,
      deliveryMode: row.deliveryMode,
      readiness: row.readiness,
      capabilities: parseJsonArray(row.capabilities),
      officialUrl: row.officialUrl,
      evidenceDate: row.evidenceDate,
      eligibility: row.eligibility,
      documentation: row.documentation,
      fees: row.fees,
      dataPermissions: row.dataPermissions,
      sandbox: row.sandbox,
      owner: row.owner,
      activationBlocker: row.activationBlocker,
    }),
  }),

  /* ── end NS7 ── */

  /* ── Repair authorization workspace ── Read-only through the generic
   *  router; every write is a named action on `routes/repair-cases.ts` (the
   *  stage machine, identity/consent, estimate revisions, the decision, and a
   *  close that reads the linked invoices' ZATCA state). Gated on `insurance`
   *  like the rest of the case layer (F-034). */
  define({
    key: 'repairCases',
    path: 'repair-cases',
    table: s.repairCases,
    module: 'insurance',
    entity: 'repair_case',
    search: ['caseNumber', 'claimRef', 'policyNo', 'najmRef', 'holderName', 'vehiclePlate', 'vehicleVin', 'insurerName'],
    sortable: ['caseNumber', 'stage', 'lossDate', 'submittedAt', 'createdAt'],
    filterable: ['stage', 'outcome', 'insurerProviderId', 'claimId', 'customerId'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    codeColumn: 'caseNumber',
    present: (row) => ({
      ...meta(row),
      caseNumber: row.caseNumber,
      stage: row.stage,
      outcome: row.outcome,
      insurerName: row.insurerName,
      insurerNameAr: row.insurerNameAr,
      insurerProviderId: row.insurerProviderId,
      policyNo: row.policyNo,
      claimRef: row.claimRef,
      najmRef: row.najmRef,
      lossDate: row.lossDate,
      vehicleMake: row.vehicleMake,
      vehicleYear: count(row.vehicleYear),
      vehiclePlate: row.vehiclePlate,
      vehicleVin: row.vehicleVin,
      policyVin: row.policyVin,
      policyPlate: row.policyPlate,
      holderName: row.holderName,
      holderIdLast4: row.holderIdLast4,
      holderPhone: row.holderPhone,
      deductibleHalalas: count(row.deductibleHalalas),
      estimateRev: count(row.estimateRev),
      amendmentNote: row.amendmentNote,
      holderVerifiedAt: row.holderVerifiedAt ? new Date(row.holderVerifiedAt).toISOString() : null,
      otpVerifiedAt: row.otpVerifiedAt ? new Date(row.otpVerifiedAt).toISOString() : null,
      consentShareAt: row.consentShareAt ? new Date(row.consentShareAt).toISOString() : null,
      consentShareBy: row.consentShareBy,
      consentUseAt: row.consentUseAt ? new Date(row.consentUseAt).toISOString() : null,
      consentUseBy: row.consentUseBy,
      submittedAt: row.submittedAt ? new Date(row.submittedAt).toISOString() : null,
      submittedBy: row.submittedBy,
      approvedHalalas: row.approvedHalalas == null ? null : count(row.approvedHalalas),
      authorizationNo: row.authorizationNo,
      decidedBy: row.decidedBy,
      repairStartedAt: row.repairStartedAt ? new Date(row.repairStartedAt).toISOString() : null,
      partsInvoiceRef: row.partsInvoiceRef,
      signoffAt: row.signoffAt ? new Date(row.signoffAt).toISOString() : null,
      signoffBy: row.signoffBy,
      insurerInvoiceId: row.insurerInvoiceId,
      customerInvoiceId: row.customerInvoiceId,
      insurerPaidAt: row.insurerPaidAt ? new Date(row.insurerPaidAt).toISOString() : null,
      deductiblePaidAt: row.deductiblePaidAt ? new Date(row.deductiblePaidAt).toISOString() : null,
      closedAt: row.closedAt ? new Date(row.closedAt).toISOString() : null,
      claimId: row.claimId,
      policyId: row.policyId,
      incidentId: row.incidentId,
      customerId: row.customerId,
    }),
  }),

  define({
    key: 'repairCaseLines',
    path: 'repair-case-lines',
    table: s.repairCaseLines,
    module: 'insurance',
    entity: 'repair_case_line',
    search: ['description'],
    sortable: ['lineNo', 'createdAt'],
    filterable: ['caseId', 'kind'],
    defaultSort: { column: 'lineNo', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      caseId: row.caseId,
      lineNo: count(row.lineNo),
      description: row.description,
      kind: row.kind,
      quantity: Number(row.qty),
      unitHalalas: count(row.unitHalalas),
      amountHalalas: count(row.amountHalalas),
    }),
  }),

  define({
    key: 'repairCasePhotos',
    path: 'repair-case-photos',
    table: s.repairCasePhotos,
    module: 'insurance',
    entity: 'repair_case_photo',
    search: ['caption'],
    sortable: ['createdAt'],
    filterable: ['caseId', 'phase'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    /** `storageKey` is deliberately not presented: bytes are served only
     *  through `GET /repair-case-photos/:id/file`, gated like the row. */
    present: (row) => ({
      ...meta(row),
      caseId: row.caseId,
      phase: row.phase,
      caption: row.caption,
      mimeType: row.mimeType,
      sizeBytes: count(row.sizeBytes),
      uploadedBy: row.uploadedBy,
    }),
  }),

  define({
    key: 'repairCaseDecisions',
    path: 'repair-case-decisions',
    table: s.repairCaseDecisions,
    module: 'insurance',
    entity: 'repair_case_decision',
    search: ['note', 'authorizationNo'],
    sortable: ['createdAt'],
    filterable: ['caseId', 'decisionType'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      caseId: row.caseId,
      decisionType: row.decisionType,
      amountHalalas: row.amountHalalas == null ? null : count(row.amountHalalas),
      authorizationNo: row.authorizationNo,
      note: row.note,
      decidedBy: row.decidedBy,
      rev: count(row.rev),
    }),
  }),

  /* ── end repair authorization workspace ── */

  define({
    /** Auto-loan contracts (vertical A). Read-only through the generic router;
     *  the monthly instalment is amortised by the server at origination
     *  (`rules/loans.ts`) and served as both a formatted string and raw halalas.
     *  Gated on `insurance` (F-034 — the vertical-A module covers loans too). */
    key: 'loanContracts',
    path: 'loan-contracts',
    table: s.loanContracts,
    module: 'insurance',
    entity: 'loan_contract',
    search: ['contractNumber', 'borrowerName'],
    sortable: ['contractNumber', 'principalHalalas', 'status', 'startDate', 'createdAt'],
    filterable: ['status', 'customerId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'contractNumber',
    present: (row) => ({
      ...meta(row),
      contractNumber: row.contractNumber,
      borrower: row.borrowerName,
      customerId: row.customerId,
      principal: sarString(row.principalHalalas),
      principalHalalas: count(row.principalHalalas),
      rateBps: count(row.rateBps),
      termMonths: count(row.termMonths),
      start: dateUS(row.startDate),
      status: row.status,
      monthlyInstalment: sarString(row.monthlyInstalmentHalalas),
      monthlyInstalmentHalalas: count(row.monthlyInstalmentHalalas),
    }),
  }),

  define({
    /** Loan repayments — the amortised schedule a contract implies (vertical A).
     *  Read-only through the generic router; filter by `loanContractId`. Money is
     *  integer halalas and the schedule's amounts sum to principal + interest.
     *  Gated on `insurance` (F-034). */
    key: 'loanRepayments',
    path: 'loan-repayments',
    table: s.loanRepayments,
    module: 'insurance',
    entity: 'loan_repayment',
    search: ['contractNumber'],
    sortable: ['sequence', 'dueDate', 'amountDueHalalas', 'status', 'createdAt'],
    filterable: ['status', 'loanContractId'],
    defaultSort: { column: 'sequence', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      contractId: row.loanContractId,
      contractNumber: row.contractNumber,
      sequence: count(row.sequence),
      dueDate: dateUS(row.dueDate),
      amountDue: sarString(row.amountDueHalalas),
      amountDueHalalas: count(row.amountDueHalalas),
      amountPaid: sarString(row.amountPaidHalalas),
      amountPaidHalalas: count(row.amountPaidHalalas),
      paidDate: row.paidDate ? dateUS(row.paidDate) : null,
      status: row.status,
    }),
  }),

  /* Equipment warranties (BLK-004) — cover on the shop's own tools and fixed
   * assets, not a customer's vehicle. Writable through the generic router,
   * the same shape `suppliers` gets: a flat directory with no lines, no
   * derived money and one lifecycle move (active -> claimed), so it needs
   * no bespoke router the way estimates or purchase orders do. */
  define({
    key: 'equipmentWarranties',
    path: 'equipment-warranties',
    table: s.equipmentWarranties,
    module: 'accounting',
    entity: 'equipment_warranty',
    search: ['warrantyNumber', 'itemName', 'provider'],
    sortable: ['warrantyNumber', 'itemName', 'endDate', 'status', 'createdAt'],
    filterable: ['status', 'coverage'],
    defaultSort: { column: 'endDate', dir: 'asc' },
    codeColumn: 'warrantyNumber',
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.warrantyNumber,
      warrantyNumber: row.warrantyNumber,
      itemName: row.itemName,
      provider: row.provider,
      coverage: row.coverage,
      start: dateUS(row.startDate),
      end: dateUS(row.endDate),
      status: row.status,
      claimedAt: row.claimedAt ? new Date(row.claimedAt as string | Date).toISOString() : null,
      claimNotes: row.claimNotes ?? null,
      notes: row.notes ?? null,
    }),
  }),

  /* Notifications (BLK-004) — a per-tenant feed of job, appointment,
   * invoice and stock alerts. Writable through the generic router, the same
   * shape `equipmentWarranties` gets: a flat directory with no lines, no
   * derived money and one lifecycle move (unread -> read), so it needs no
   * bespoke router. Gated on `dashboard` — the module every operating role
   * already holds view on — because a notification is directory data about
   * a user's own tenant, not a privilege the way an accounting record is. */
  define({
    key: 'notifications',
    path: 'notifications',
    table: s.notifications,
    module: 'dashboard',
    entity: 'notification',
    search: ['title', 'message'],
    sortable: ['createdAt', 'severity', 'category', 'readAt'],
    filterable: ['category', 'severity'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      category: row.category,
      severity: row.severity,
      title: row.title,
      message: row.message,
      link: row.link ?? null,
      read: row.readAt != null,
      readAt: row.readAt ? new Date(row.readAt as string | Date).toISOString() : null,
    }),
  }),

  /* Dashboard widget preferences (BLK-004) — which widgets an org has turned
   * off and in what order. The widget catalog itself (name, description,
   * icon, size, category) is static product content that lives in the app,
   * the same way the workshop service picker's categories do; a widget with
   * no row here shows the catalog's own default (enabled, catalog order).
   *
   * Not `writable` here: toggling a widget an org has never touched is a
   * create-or-update, and the generic router's `POST` needs `dashboard:c`, a
   * grant deliberately withheld from every operating role but `test` so
   * `notifications` above can only be filed by the system. Widening it would
   * reopen that door. `routes/dashboard-widgets.ts` does the upsert itself,
   * gated on `dashboard:e` alone. `GET` still comes from here, same `v` gate
   * as every other collection. */
  define({
    key: 'dashboardWidgets',
    path: 'dashboard-widgets',
    table: s.dashboardWidgetPrefs,
    module: 'dashboard',
    entity: 'dashboard_widget_pref',
    search: ['widgetKey'],
    sortable: ['position', 'widgetKey'],
    filterable: ['enabled'],
    defaultSort: { column: 'position', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      widgetKey: row.widgetKey,
      enabled: row.enabled,
      position: row.position,
    }),
  }),

  /* ------------------------------------------- parts supply network (BLK-004)
   *
   * Four collections behind the eight parts-network screens that all rendered
   * an honest "no data source yet" shell. Gated on `network`, the module that
   * already expresses parts-network authority — `procurement`/`owner` hold the
   * full set, `parts` holds `vced`, `supplier` holds `vce`, and `technician`
   * holds nothing, so a technician can neither request nor order through the
   * network. No grant was widened for this feature.
   *
   * Members, requests and quotations are writable through the generic router;
   * a request's and a quotation's part lines (`drizzle/0155`) are written by
   * the writer's `afterWrite` in the same transaction, and every read carries
   * them through `augment` (one query per page). Accepting a quotation is the
   * one exception and has its own router (`routes/parts-network.ts`), because
   * it must reject the request's other quotations, move the request to
   * `ordered` and create the order and its lines atomically.
   *
   * Nothing here crosses the tenant boundary: every row is `org_id`-owned
   * under the same RLS as `equipment_warranties`. See
   * `drizzle/0024_parts_network.sql`.
   */
  define({
    key: 'partsNetworkMembers',
    path: 'parts-network/members',
    table: s.partsNetworkMembers,
    module: 'network',
    entity: 'parts_network_member',
    search: ['code', 'name', 'city', 'contactName'],
    sortable: ['code', 'name', 'kind', 'city', 'status', 'ratingTenths', 'createdAt'],
    filterable: ['kind', 'status'],
    defaultSort: { column: 'name', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      name: row.name,
      nameAr: row.nameAr ?? null,
      kind: row.kind,
      city: row.city ?? null,
      contactName: row.contactName ?? null,
      contactPhone: row.contactPhone ?? null,
      contactEmail: row.contactEmail ?? null,
      supplierId: row.supplierId ?? null,
      status: row.status,
      ratingTenths: row.ratingTenths ?? null,
      /* Null stays null — an unrated member shows no stars rather than a
       * fabricated zero. */
      rating: row.ratingTenths == null ? null : row.ratingTenths / 10,
      notes: row.notes ?? null,
    }),
  }),

  define({
    key: 'partsNetworkRequests',
    path: 'parts-network/requests',
    table: s.partsNetworkRequests,
    module: 'network',
    entity: 'parts_network_request',
    search: ['code', 'partName', 'partNumber', 'memberName', 'vehicleInfo'],
    sortable: ['code', 'partName', 'qty', 'urgency', 'status', 'neededBy', 'createdAt'],
    /* `direction` is filterable because it is how the Incoming view is served:
     * a filtered read over this one collection, not a second table. */
    filterable: ['direction', 'status', 'urgency', 'memberId'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    codeColumn: 'code',
    writable: true,
    augment: async (tx, rows) => {
      const lines = await requestLinesOf(tx, rows.map((row) => String(row.id)))
      return rows.map((row) => ({ ...row, lines: lines.get(String(row.id)) ?? [] }))
    },
    present: (row) => {
      const lines = (row as { lines?: RequestLine[] }).lines ?? []
      return {
        ...meta(row),
        id: row.code,
        code: row.code,
        direction: row.direction,
        memberId: row.memberId ?? null,
        memberName: row.memberName ?? null,
        /* Line 1's part and the quantity summed: the header is the summary of
         * `lines` (`partsNetworkRequestSummary`), kept by the writer. */
        partSku: row.partSku ?? null,
        partName: row.partName,
        partNumber: row.partNumber ?? null,
        qty: count(row.qty),
        lines: lines.map((line) => ({
          id: line.id,
          lineNo: line.lineNo,
          partSku: line.partSku ?? null,
          partName: line.partName,
          partNumber: line.partNumber ?? null,
          qty: line.qty,
          notes: line.notes ?? null,
        })),
        lineCount: lines.length,
        urgency: row.urgency,
        vehicleInfo: row.vehicleInfo ?? null,
        jobCode: row.jobCode ?? null,
        neededBy: row.neededBy ? dateUS(row.neededBy) : null,
        status: row.status,
        quotationCount: count(row.quotationCount),
        quotedAt: row.quotedAt ? new Date(row.quotedAt as string | Date).toISOString() : null,
        orderedAt: row.orderedAt ? new Date(row.orderedAt as string | Date).toISOString() : null,
        closedAt: row.closedAt ? new Date(row.closedAt as string | Date).toISOString() : null,
        notes: row.notes ?? null,
      }
    },
  }),

  define({
    key: 'partsNetworkQuotations',
    path: 'parts-network/quotations',
    table: s.partsNetworkQuotations,
    module: 'network',
    entity: 'parts_network_quotation',
    search: ['code', 'memberName'],
    sortable: ['code', 'memberName', 'unitPriceHalalas', 'totalHalalas', 'leadTimeDays', 'status', 'createdAt'],
    filterable: ['requestId', 'status', 'condition', 'memberId'],
    defaultSort: { column: 'unitPriceHalalas', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    augment: async (tx, rows) => {
      const lines = await quotationLinesOf(tx, rows.map((row) => String(row.id)))
      return rows.map((row) => ({ ...row, lines: lines.get(String(row.id)) ?? [] }))
    },
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      requestId: row.requestId,
      memberId: row.memberId ?? null,
      memberName: row.memberName,
      /* The first priced line's price and the availability summed: a summary
       * of `lines`, kept by the writer. */
      unitPriceHalalas: count(row.unitPriceHalalas),
      unitPrice: sarString(row.unitPriceHalalas),
      qtyAvailable: count(row.qtyAvailable),
      lines: ((row as { lines?: QuotationLine[] }).lines ?? []).map((line) => ({
        id: line.id,
        requestLineId: line.requestLineId,
        unitPriceHalalas: count(line.unitPriceHalalas),
        qtyAvailable: line.qtyAvailable,
      })),
      /* Σ min(requested, available) × price over the priced lines — the
       * contract's quotation-total rule, computed by the writer. */
      totalHalalas: count(row.totalHalalas),
      total: sarString(row.totalHalalas),
      leadTimeDays: row.leadTimeDays ?? null,
      condition: row.condition,
      warrantyMonths: row.warrantyMonths ?? null,
      status: row.status,
      acceptedAt: row.acceptedAt ? new Date(row.acceptedAt as string | Date).toISOString() : null,
      rejectedAt: row.rejectedAt ? new Date(row.rejectedAt as string | Date).toISOString() : null,
      notes: row.notes ?? null,
    }),
  }),

  define({
    key: 'partsNetworkOrders',
    path: 'parts-network/orders',
    table: s.partsNetworkOrders,
    module: 'network',
    entity: 'parts_network_order',
    search: ['code', 'memberName', 'partName', 'trackingRef'],
    sortable: ['code', 'memberName', 'partName', 'totalHalalas', 'status', 'expectedAt', 'createdAt'],
    filterable: ['direction', 'status', 'memberId', 'requestId'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    codeColumn: 'code',
    writable: true,
    augment: async (tx, rows) => {
      const lines = await orderLinesOf(tx, rows.map((row) => String(row.id)))
      return rows.map((row) => ({ ...row, lines: lines.get(String(row.id)) ?? [] }))
    },
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      requestId: row.requestId ?? null,
      quotationId: row.quotationId ?? null,
      memberId: row.memberId ?? null,
      memberName: row.memberName,
      direction: row.direction,
      /* Line 1's part and price, and the quantity summed. */
      partName: row.partName,
      qty: count(row.qty),
      unitPriceHalalas: count(row.unitPriceHalalas),
      lines: ((row as { lines?: OrderLine[] }).lines ?? []).map((line) => ({
        id: line.id,
        requestLineId: line.requestLineId ?? null,
        lineNo: line.lineNo,
        partName: line.partName,
        qty: line.qty,
        unitPriceHalalas: count(line.unitPriceHalalas),
        totalHalalas: count(line.totalHalalas),
      })),
      totalHalalas: count(row.totalHalalas),
      total: sarString(row.totalHalalas),
      status: row.status,
      trackingRef: row.trackingRef ?? null,
      expectedAt: row.expectedAt ? dateUS(row.expectedAt) : null,
      shippedAt: row.shippedAt ? new Date(row.shippedAt as string | Date).toISOString() : null,
      receivedAt: row.receivedAt ? new Date(row.receivedAt as string | Date).toISOString() : null,
      cancelledAt: row.cancelledAt ? new Date(row.cancelledAt as string | Date).toISOString() : null,
      notes: row.notes ?? null,
    }),
  }),

  /* ------------------------------------------------------------------- HR */
  define({
    /** Employees (vertical B) — staff who belong to a department (the existing
     *  `departments` collection) and a branch. Writable through the generic
     *  router; gated on `hr`, the dedicated HR module in the RBAC matrix (its
     *  viewers are owner, superadmin, manager, accountant and hr).
     *
     *  **Salary is sensitive.** `salaryHalalas` is presented under the exact key
     *  the `Employee salary` GLOBAL_REDACTIONS sweep nulls, and the formatted
     *  `salary` string is nulled by this collection's REDACTIONS entry, so a role
     *  the field rule hides pay from never receives either on the wire. (No
     *  role that passes the `hr` view-gate is itself in that hidden list, so on
     *  the live route this is defence in depth like F-005 — but the mechanism is
     *  proven by `tests/hr.test.ts` and fires the instant a hidden role reads a
     *  row, e.g. if employees are ever exposed under a broader module.) */
    key: 'employees',
    path: 'employees',
    table: s.employees,
    module: 'hr',
    entity: 'employee',
    search: ['employeeNumber', 'name', 'nameAr', 'title'],
    sortable: ['employeeNumber', 'name', 'status', 'hireDate', 'createdAt'],
    filterable: ['status', 'departmentId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'employeeNumber',
    writable: true,
    present: (row) => ({
      ...meta(row),
      employeeNumber: row.employeeNumber,
      name: row.name,
      nameAr: row.nameAr ?? '',
      title: row.title ?? '',
      departmentId: row.departmentId,
      hireDate: row.hireDate ? dateUS(row.hireDate) : '',
      status: row.status,
      salary: sarString(row.salaryHalalas),
      salaryHalalas: count(row.salaryHalalas),
      /* BLK-013 pack U: the linked login, if any. */
      userId: row.userId ?? null,
    }),
  }),

  define({
    /** Payroll runs (vertical B) — one calendar month. Writable through the
     *  generic router for create/edit of a *draft*; the totals are frozen from
     *  the lines by the bespoke `POST /payroll/runs/:id/post` route, and a posted
     *  run cannot be reopened or edited (§5b, enforced in the payroll writer).
     *  Gated on `hr`. Pay figures carry both the formatted string and raw
     *  halalas; both are nulled for a role the `Employee salary` rule hides pay
     *  from (halalas by GLOBAL_REDACTIONS, strings by this collection's
     *  REDACTIONS entry). */
    key: 'payrollRuns',
    path: 'payroll/runs',
    table: s.payrollRuns,
    module: 'hr',
    entity: 'payroll_run',
    search: ['period', 'status'],
    sortable: ['period', 'status', 'netHalalas', 'createdAt'],
    filterable: ['status', 'period'],
    defaultSort: { column: 'period', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      period: row.period,
      status: row.status,
      grossPay: sarString(row.grossHalalas),
      grossPayHalalas: count(row.grossHalalas),
      allowances: sarString(row.allowancesHalalas),
      allowancesHalalas: count(row.allowancesHalalas),
      deductions: sarString(row.deductionsHalalas),
      deductionsHalalas: count(row.deductionsHalalas),
      netPay: sarString(row.netHalalas),
      netPayHalalas: count(row.netHalalas),
      postedAt: row.postedAt ? new Date(row.postedAt).toISOString() : null,
    }),
  }),

  define({
    /** Payroll lines (vertical B) — one employee's pay within a run. Writable
     *  through the generic router while the run is a draft (the writer refuses a
     *  line write against a posted run); the net is computed on the server as
     *  `gross + allowances − deductions`, never sent. Gated on `hr`. Pay figures
     *  are redacted exactly as the run's are. Filter by `payrollRunId`. */
    key: 'payrollLines',
    path: 'payroll/lines',
    table: s.payrollLines,
    module: 'hr',
    entity: 'payroll_line',
    search: ['employeeName'],
    sortable: ['employeeName', 'netHalalas', 'createdAt'],
    filterable: ['payrollRunId', 'employeeId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      payrollRunId: row.payrollRunId,
      employeeId: row.employeeId,
      employeeName: row.employeeName,
      grossPay: sarString(row.grossHalalas),
      grossPayHalalas: count(row.grossHalalas),
      allowances: sarString(row.allowancesHalalas),
      allowancesHalalas: count(row.allowancesHalalas),
      deductions: sarString(row.deductionsHalalas),
      deductionsHalalas: count(row.deductionsHalalas),
      netPay: sarString(row.netHalalas),
      netPayHalalas: count(row.netHalalas),
    }),
  }),

  define({
    /** Timesheets (vertical B) — a day's clock-in/out or worked minutes for one
     *  employee. Writable through the generic router; gated on `hr`. Worked
     *  minutes are an integer (no fractional-hour float); `hours` is the decimal
     *  presentation. Filter by `employeeId`. */
    key: 'timesheets',
    path: 'timesheets',
    table: s.timesheets,
    module: 'hr',
    entity: 'timesheet',
    search: ['employeeName'],
    sortable: ['workDate', 'employeeName', 'minutes', 'createdAt'],
    filterable: ['employeeId', 'status'],
    defaultSort: { column: 'workDate', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      employeeId: row.employeeId,
      employeeName: row.employeeName,
      workDate: dateUS(row.workDate),
      clockIn: row.clockIn ?? null,
      clockOut: row.clockOut ?? null,
      minutes: count(row.minutes),
      hours: Math.round((row.minutes / 60) * 100) / 100,
      status: row.status,
    }),
  }),

  define({
    /** Leave requests (vertical B) — a range of days an employee asks off.
     *  Writable through the generic router for submission; the approve/reject
     *  decision is the bespoke `routes/leave.ts` router, gated on the `hr` `a`
     *  grant and audited, with the approver recorded for segregation of duties.
     *  Gated on `hr`. Filter by `employeeId`. */
    key: 'leaveRequests',
    path: 'leave-requests',
    table: s.leaveRequests,
    module: 'hr',
    entity: 'leave_request',
    search: ['employeeName', 'type'],
    sortable: ['startDate', 'employeeName', 'status', 'createdAt'],
    filterable: ['employeeId', 'status', 'type'],
    defaultSort: { column: 'startDate', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      employeeId: row.employeeId,
      employeeName: row.employeeName,
      type: row.type,
      startDate: dateUS(row.startDate),
      endDate: dateUS(row.endDate),
      days: count(row.days),
      status: row.status,
      reason: row.reason ?? null,
      approverId: row.approverId ?? null,
    }),
  }),

  /* Training courses (BLK-004) — the staff course catalogue `TrainingLMS.tsx`
   * rendered as a hardcoded array whose `enrolled` head counts and `completion`
   * percentages were invented, and whose KPIs were then computed from them.
   *
   * What is presented here is only what a course row records. There is no
   * `enrolled` and no `completion` field, deliberately: both are aggregates
   * over `trainingEnrolments`, and the screen counts the roster, so neither can
   * drift from it. `durationMinutes` is recorded, because how long a course
   * takes to sit is a property of the course and nothing in the roster knows it.
   *
   * Writable through the generic router under the existing `hr` module — a flat
   * catalogue whose only moves are publish and archive, so no bespoke router. */
  define({
    key: 'trainingCourses',
    path: 'training/courses',
    table: s.trainingCourses,
    module: 'hr',
    entity: 'training_course',
    search: ['code', 'title', 'titleAr'],
    sortable: ['code', 'title', 'category', 'durationMinutes', 'status', 'createdAt'],
    filterable: ['status', 'category'],
    defaultSort: { column: 'code', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      title: row.title,
      titleAr: row.titleAr ?? null,
      category: row.category,
      durationMinutes: count(row.durationMinutes),
      status: row.status,
      publishedAt: row.publishedAt ? new Date(row.publishedAt as string | Date).toISOString() : null,
      archivedAt: row.archivedAt ? new Date(row.archivedAt as string | Date).toISOString() : null,
      notes: row.notes ?? null,
    }),
  }),

  /* Training enrolments (BLK-004) — one row per (employee, course). This is the
   * collection a course's head count and completion rate are *counted from*:
   * `enrolled` is the rows naming a course (minus the withdrawn), and
   * `completion` is how many of those are `completed`. Because the aggregate is
   * computed from these rows, it cannot disagree with them.
   *
   * `employeeName` is echoed so a roster reads without a second request — the
   * denormalised shape `timesheets`, `leaveRequests` and `payrollLines` already
   * carry — and is written from the referenced employee rather than posted.
   * There is deliberately no `courseTitle`: the screen holds the catalogue it
   * groups by, so copying the title onto every enrolment would create a second
   * owner of the text and one more thing to go stale. Filter by `courseCode` or
   * `employeeId`. Gated on `hr`. */
  define({
    key: 'trainingEnrolments',
    path: 'training/enrolments',
    table: s.trainingEnrolments,
    module: 'hr',
    entity: 'training_enrolment',
    search: ['employeeName', 'courseCode'],
    sortable: ['employeeName', 'courseCode', 'status', 'completedAt', 'createdAt'],
    filterable: ['courseCode', 'employeeId', 'status'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      courseCode: row.courseCode,
      employeeId: row.employeeId,
      employeeName: row.employeeName,
      status: row.status,
      completedAt: row.completedAt ? new Date(row.completedAt as string | Date).toISOString() : null,
      notes: row.notes ?? null,
    }),
  }),

  /* ------------------------------------ compliance registers (BLK-013, AF)
   *
   * Seven collections behind six screens that rendered an honest GAP state.
   * Each is writable through the generic router — RBAC, tenant RLS, audit and
   * optimistic concurrency come from it — and each writer in `writers.ts`
   * enforces its register's explicit transition table from
   * `packages/contract/src/entities/compliance.ts`.
   *
   * The derived flags (`overdue`, `expiring`, `lapsed`, `noticeDeadline`) are
   * computed here on every read by `compliance-derive.ts` from recorded dates
   * and today's date — none is a column, so none can go stale. A tool's next
   * calibration date needs its records, which a presenter cannot join, so it is
   * served by `GET /quality/calibration/status` instead. */
  define({
    key: 'complianceObligations',
    path: 'compliance/obligations',
    table: s.complianceObligations,
    module: 'compliance',
    entity: 'compliance_obligation',
    search: ['code', 'title', 'regulator', 'reference', 'ownerName'],
    sortable: ['code', 'title', 'regulator', 'dueDate', 'status', 'createdAt'],
    filterable: ['status', 'category'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => {
      const dueDate = isoDateOf(row.dueDate)
      return {
        ...meta(row),
        id: row.code,
        code: row.code,
        title: row.title,
        regulator: row.regulator,
        reference: row.reference ?? null,
        category: row.category,
        ownerName: row.ownerName ?? null,
        dueDate,
        status: row.status,
        overdue: isOverdue(dueDate, OBLIGATION_FINISHED.has(row.status)),
        metAt: isoTimestamp(row.metAt),
        evidenceNote: row.evidenceNote ?? null,
        notes: row.notes ?? null,
      }
    },
  }),

  define({
    key: 'qualityNonconformities',
    path: 'quality/nonconformities',
    table: s.qualityNonconformities,
    module: 'quality',
    entity: 'quality_nonconformity',
    search: ['code', 'title', 'jobCardCode', 'raisedByName'],
    sortable: ['code', 'title', 'severity', 'actionDueDate', 'status', 'createdAt'],
    filterable: ['status', 'severity', 'source'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => {
      const actionDueDate = isoDateOf(row.actionDueDate)
      return {
        ...meta(row),
        id: row.code,
        code: row.code,
        title: row.title,
        description: row.description ?? null,
        severity: row.severity,
        source: row.source,
        jobCardId: row.jobCardId ?? null,
        jobCardCode: row.jobCardCode ?? null,
        rootCause: row.rootCause ?? null,
        correctiveAction: row.correctiveAction ?? null,
        actionDueDate,
        status: row.status,
        overdue: isOverdue(actionDueDate, NONCONFORMITY_FINISHED.has(row.status)),
        raisedByName: row.raisedByName ?? null,
        verifiedAt: isoTimestamp(row.verifiedAt),
        verifiedBy: row.verifiedBy ?? null,
        closedAt: isoTimestamp(row.closedAt),
      }
    },
  }),

  define({
    key: 'wasteDisposals',
    path: 'environment/waste-disposals',
    table: s.wasteDisposals,
    module: 'compliance',
    entity: 'waste_disposal',
    search: ['code', 'carrierName', 'manifestRef'],
    sortable: ['code', 'wasteType', 'collectedOn', 'status', 'costHalalas', 'createdAt'],
    filterable: ['status', 'wasteType', 'method', 'unit'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      wasteType: row.wasteType,
      quantity: count(row.quantity),
      unit: row.unit,
      method: row.method,
      carrierName: row.carrierName,
      carrierLicence: row.carrierLicence ?? null,
      manifestRef: row.manifestRef ?? null,
      collectedOn: isoDateOf(row.collectedOn),
      costHalalas: count(row.costHalalas),
      cost: sarString(row.costHalalas),
      status: row.status,
      confirmedAt: isoTimestamp(row.confirmedAt),
      notes: row.notes ?? null,
    }),
  }),

  define({
    key: 'safetyIncidents',
    path: 'safety/incidents',
    table: s.safetyIncidents,
    module: 'safety',
    entity: 'safety_incident',
    search: ['code', 'location', 'description', 'reportedByName'],
    sortable: ['code', 'occurredAt', 'severity', 'status', 'createdAt'],
    filterable: ['status', 'severity', 'injury'],
    defaultSort: { column: 'occurredAt', dir: 'desc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      branchId: row.branchId ?? null,
      occurredAt: isoTimestamp(row.occurredAt) ?? '',
      location: row.location ?? null,
      severity: row.severity,
      injury: row.injury,
      description: row.description,
      immediateAction: row.immediateAction ?? null,
      rootCause: row.rootCause ?? null,
      correctiveActions: row.correctiveActions ?? null,
      status: row.status,
      reportedByName: row.reportedByName ?? null,
      closedAt: isoTimestamp(row.closedAt),
    }),
  }),

  define({
    key: 'calibrationEquipment',
    path: 'quality/calibration/equipment',
    table: s.calibrationEquipment,
    module: 'quality',
    entity: 'calibration_equipment',
    search: ['code', 'name', 'serialNumber', 'manufacturer', 'location'],
    sortable: ['code', 'name', 'category', 'status', 'createdAt'],
    filterable: ['status', 'category'],
    defaultSort: { column: 'code', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      name: row.name,
      category: row.category,
      serialNumber: row.serialNumber ?? null,
      manufacturer: row.manufacturer ?? null,
      location: row.location ?? null,
      intervalDays: row.intervalDays ?? null,
      status: row.status,
      notes: row.notes ?? null,
    }),
  }),

  define({
    key: 'calibrationRecords',
    path: 'quality/calibration/records',
    table: s.calibrationRecords,
    module: 'quality',
    entity: 'calibration_record',
    search: ['equipmentCode', 'performedBy', 'certificateRef'],
    sortable: ['calibratedOn', 'equipmentCode', 'result', 'createdAt'],
    filterable: ['equipmentId', 'result'],
    defaultSort: { column: 'calibratedOn', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      equipmentId: row.equipmentId,
      equipmentCode: row.equipmentCode,
      calibratedOn: isoDateOf(row.calibratedOn) ?? '',
      performedBy: row.performedBy,
      certificateRef: row.certificateRef ?? null,
      result: row.result,
      notes: row.notes ?? null,
    }),
  }),

  define({
    /** Gated on `accounting`, the module that already governs the other
     *  agreements with money on them (`equipmentWarranties`), so no cell in the
     *  RBAC matrix moves: accountant creates and edits, owner and manager view. */
    key: 'contracts',
    path: 'contracts',
    table: s.contracts,
    module: 'accounting',
    entity: 'contract',
    search: ['code', 'title', 'counterpartyName'],
    sortable: ['code', 'title', 'counterpartyName', 'startDate', 'endDate', 'valueHalalas', 'status', 'createdAt'],
    filterable: ['status', 'counterpartyType', 'contractType'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => {
      const endDate = isoDateOf(row.endDate)
      const derived = contractDerived({ status: row.status, endDate, noticeDays: row.noticeDays ?? null })
      return {
        ...meta(row),
        id: row.code,
        code: row.code,
        title: row.title,
        counterpartyType: row.counterpartyType,
        customerId: row.customerId ?? null,
        supplierId: row.supplierId ?? null,
        counterpartyName: row.counterpartyName,
        contractType: row.contractType,
        startDate: isoDateOf(row.startDate) ?? '',
        endDate,
        valueHalalas: count(row.valueHalalas),
        value: sarString(row.valueHalalas),
        autoRenew: row.autoRenew,
        noticeDays: row.noticeDays ?? null,
        renewalTerms: row.renewalTerms ?? null,
        status: row.status,
        ...derived,
        activatedAt: isoTimestamp(row.activatedAt),
        endedAt: isoTimestamp(row.endedAt),
        notes: row.notes ?? null,
      }
    },
  }),

  /* --------------------------------------------------------------------- AI */
  define({
    key: 'aiAgents',
    path: 'ai/agents',
    table: s.aiAgents,
    module: 'ai',
    entity: 'ai_agent',
    search: ['name', 'role', 'model'],
    sortable: ['name', 'tasks', 'createdAt'],
    filterable: ['status'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      name: row.name,
      role: row.role ?? '',
      model: row.model ?? '',
      status: row.status,
      tasks: count(row.tasks),
      success: row.successRateLabel ?? '',
      icon: row.icon ?? '',
    }),
  }),

  define({
    key: 'conversations',
    path: 'ai/conversations',
    table: s.conversations,
    module: 'ai',
    entity: 'conversation',
    search: ['title', 'userName'],
    sortable: ['title', 'conversationDate', 'messageCount'],
    filterable: [],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      title: row.title,
      user: row.userName ?? '',
      msgs: count(row.messageCount),
      date: dateUS(row.conversationDate),
      tokens: row.tokensLabel ?? '',
    }),
  }),

  /** The support tickets this organization has raised, and the thread each one
   *  carries. Read-only through the generic router: a ticket is opened by a
   *  support flow that does not exist yet, and `thread` is `jsonb` of unverified
   *  shape — writing into it through a generic PATCH would let a client put
   *  anything in a conversation the platform is meant to own.
   *
   *  `messages` is the thread's *length*, not its content. The entries are
   *  `unknown[]`: nothing validates a message's author, body or timestamp, so a
   *  count of recorded entries is the one honest thing to serve from it, and
   *  the screen says as much rather than implying a readable transcript.
   *
   *  Gated on `callcenter` — the module whose principals answer support (the
   *  callcenter role holds `vcedx`, front desk and advisors `v`) rather than a
   *  new module: a ticket is support work, not administration. */
  define({
    key: 'supportTickets',
    path: 'support-tickets',
    table: s.supportTickets,
    module: 'callcenter',
    entity: 'support_ticket',
    search: ['subject', 'body'],
    sortable: ['subject', 'priority', 'status', 'createdAt'],
    filterable: ['status', 'priority'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      subject: row.subject,
      body: row.body ?? '',
      priority: row.priority,
      status: row.status,
      assignee: row.assignedTo ?? '',
      messages: Array.isArray(row.thread) ? row.thread.length : 0,
    }),
  }),

  /* -------------------------------------------------------- diagnostics/KB */
  define({
    key: 'obdDevices',
    path: 'diagnostics/devices',
    table: s.obdDevices,
    module: 'jobcards',
    entity: 'obd_device',
    search: ['code', 'vehicleLabel', 'plate', 'vin'],
    sortable: ['code', 'bay', 'createdAt'],
    filterable: ['status', 'bay'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    present: (row) => ({
      ...meta(row),
      id: row.code,
      bay: row.bay ?? '',
      vehicle: row.vehicleLabel ?? '',
      plate: row.plate ?? '',
      status: row.status,
      vin: row.vin ?? '',
      rpm: count(row.rpm),
      coolant: count(row.coolant),
      voltage: row.voltage ?? 0,
      load: count(row.load),
      dtc: count(row.dtcCount),
    }),
  }),

  define({
    /** Per-device DTC readings (F-029) — the device↔dtc link an OBD re-scan or
     *  clear-codes command records. Read-only through the generic router (filter
     *  by `deviceId`); the writes are the command routes in `routes/obd.ts`,
     *  which are the ones that touch the external bridge. Gated on `jobcards`,
     *  the module the diagnostics surfaces live under. */
    key: 'obdReadings',
    path: 'diagnostics/readings',
    table: s.obdDtcReadings,
    module: 'jobcards',
    entity: 'obd_dtc_reading',
    search: ['dtcCode', 'description'],
    sortable: ['readAt', 'createdAt', 'severity'],
    filterable: ['deviceId', 'source', 'cleared', 'severity'],
    defaultSort: { column: 'readAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      deviceId: row.deviceId,
      deviceCode: row.deviceCode ?? '',
      dtc: row.dtcCode,
      desc: row.description ?? '',
      severity: row.severity ?? '',
      source: row.source,
      cleared: row.cleared,
      at: row.readAt ? new Date(row.readAt).toISOString() : null,
      mock: row.mock,
    }),
  }),

  define({
    key: 'dtcCodes',
    path: 'kb/dtc',
    table: s.dtcCodes,
    module: 'jobcards',
    entity: 'dtc_code',
    search: ['code', 'description'],
    sortable: ['code', 'severity'],
    filterable: ['severity', 'system'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    present: (row) => ({
      ...meta(row),
      code: row.code,
      desc: row.description,
      ar: row.descriptionAr ?? '',
      severity: row.severity,
      system: row.system ?? '',
      freeze: row.freezeFrame,
    }),
  }),

  define({
    key: 'oemTools',
    path: 'integrations/oem-tools',
    table: s.oemTools,
    module: 'settings',
    entity: 'oem_tool',
    search: ['brand', 'tool', 'protocol'],
    sortable: ['brand', 'vehicleCount', 'expiresOn'],
    filterable: ['status'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      brand: row.brand,
      tool: row.tool,
      status: row.status,
      vehicles: count(row.vehicleCount),
      protocol: row.protocol ?? '',
      licence: row.licence ?? '',
      expires: row.expiresLabel ?? row.expiresOn ?? '',
      /* ── BLK-013 wave 2 · pack AD ── the subscription terms (drizzle/0043).
       * Null is "not recorded" and is served as null, never as 0. */
      seats: row.seats ?? null,
      seatsInUse: row.seatsInUse ?? null,
      annualCostHalalas: row.annualCostHalalas ?? null,
      subscriptionStatus: row.subscriptionStatus ?? null,
      renewsOn: row.expiresOn ?? null,
    }),
  }),

  define({
    key: 'integrations',
    path: 'integrations',
    table: s.integrations,
    module: 'settings',
    entity: 'integration',
    search: ['name', 'category'],
    sortable: ['name', 'category'],
    filterable: ['status', 'category'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      name: row.name,
      ar: row.nameAr ?? '',
      cat: row.category ?? '',
      icon: row.icon ?? '',
      status: row.status,
      detail: row.detail ?? '',
      ar_detail: row.detailAr ?? '',
    }),
  }),

  define({
    key: 'kbProcedures',
    path: 'kb/procedures',
    table: s.kbProcedures,
    module: 'jobcards',
    entity: 'kb_procedure',
    search: ['code', 'title', 'make', 'category'],
    sortable: ['code', 'title', 'views', 'mins'],
    filterable: ['category', 'tsb'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    present: (row) => ({
      ...meta(row),
      id: row.code,
      title: row.title,
      ar: row.titleAr ?? '',
      cat: row.category ?? '',
      make: row.make ?? '',
      mins: count(row.mins),
      torque: row.torque ?? '',
      ar_torque: row.torqueAr ?? '',
      steps: count(row.steps),
      views: count(row.views),
      tsb: row.tsb,
      media: row.media ?? '',
    }),
  }),

  define({
    key: 'approvalLines',
    path: 'approvals/lines',
    table: s.approvalLines,
    module: 'approvals',
    entity: 'approval_line',
    search: ['item'],
    sortable: ['seq'],
    filterable: ['kind', 'urgency'],
    defaultSort: { column: 'seq', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      id: count(row.seq),
      item: row.item,
      ar: row.itemAr ?? '',
      qty: row.qty,
      unit: sarNumber(row.unitPriceHalalas),
      kind: row.kind ?? '',
      urgency: row.urgency ?? '',
      note: row.note ?? '',
      ar_note: row.noteAr ?? '',
    }),
  }),

  /* ── Diagnostic report (D-DiagnosticReport), five collections ─────────────
   * Every row names the job card it is a record of (`jobCardId`, 0174), and
   * the card is a filterable column on each: the report asks for
   * `?filter[jobCardId]=…` and the database returns that card's rows alone,
   * under the caller's own tenant and grants — never page one of the whole
   * organization filtered in the browser. `jobCardId` is null on a row that
   * predates the link; the filter never matches those, so an unlinked row is
   * on file, lists unscoped, and is never shown as any card's record. */
  define({
    key: 'diagStages',
    path: 'diagnostics/stages',
    table: s.diagStages,
    module: 'jobcards',
    entity: 'diag_stage',
    search: ['label', 'ownerName'],
    sortable: ['createdAt'],
    filterable: ['role', 'jobCardId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      jobCardId: row.jobCardId ?? null,
      id: row.stageKey,
      role: row.role ?? '',
      label: row.label,
      ar: row.labelAr ?? '',
      owner: row.ownerName ?? '',
      ar_owner: row.ownerNameAr ?? '',
      at: row.atLabel ?? '',
      act: row.action ?? '',
      ar_act: row.actionAr ?? '',
      adds: row.adds ?? '',
      ar_adds: row.addsAr ?? '',
    }),
  }),

  define({
    key: 'diagFindings',
    path: 'diagnostics/findings',
    table: s.diagFindings,
    module: 'jobcards',
    entity: 'diag_finding',
    search: ['finding', 'dtc'],
    sortable: ['createdAt', 'severity'],
    filterable: ['severity', 'system', 'jobCardId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      jobCardId: row.jobCardId ?? null,
      dtc: row.dtc ?? '',
      finding: row.finding,
      ar: row.findingAr ?? '',
      system: row.system ?? '',
      ar_system: row.systemAr ?? '',
      severity: row.severity ?? '',
      evidence: row.evidence ?? '',
    }),
  }),

  define({
    key: 'diagParts',
    path: 'diagnostics/parts',
    table: s.diagParts,
    module: 'jobcards',
    entity: 'diag_part',
    search: ['partSku', 'description'],
    sortable: ['createdAt'],
    filterable: ['stock', 'jobCardId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      jobCardId: row.jobCardId ?? null,
      part: row.partSku,
      desc: row.description,
      ar: row.descriptionAr ?? '',
      qty: row.qty,
      price: sarNumber(row.priceHalalas),
      stock: row.stock ?? '',
      eta: row.eta ?? '',
    }),
  }),

  define({
    key: 'diagLabour',
    path: 'diagnostics/labour',
    table: s.diagLabour,
    module: 'jobcards',
    entity: 'diag_labour',
    search: ['task'],
    sortable: ['createdAt'],
    filterable: ['jobCardId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      jobCardId: row.jobCardId ?? null,
      task: row.task,
      ar: row.taskAr ?? '',
      hrs: row.hours,
      rate: sarNumber(row.rateHalalas),
    }),
  }),

  define({
    key: 'diagCopies',
    path: 'diagnostics/copies',
    table: s.diagCopies,
    module: 'jobcards',
    entity: 'diag_copy',
    search: ['recipient'],
    sortable: ['createdAt'],
    filterable: ['state', 'jobCardId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      jobCardId: row.jobCardId ?? null,
      to: row.recipient,
      ar: row.recipientAr ?? '',
      icon: row.icon ?? '',
      at: row.atLabel ?? '',
      state: row.state ?? '',
    }),
  }),

  /* --------------------------------------------------------- procurement (F-022)
   * Suppliers are a writable directory; requisitions and purchase orders are
   * read-only through the generic router — their line items, derived money and
   * lifecycle (submit / approve / raise / receive) live in the bespoke
   * `routes/procurement.ts`, like estimates and invoices. All three gate on the
   * `procurement` module and are RLS-scoped, so another tenant's rows 404. */
  define({
    key: 'suppliers',
    path: 'procurement/suppliers',
    table: s.suppliers,
    module: 'procurement',
    entity: 'supplier',
    search: ['code', 'name', 'nameAr', 'contactName'],
    sortable: ['code', 'name', 'status', 'createdAt'],
    filterable: ['status'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    /* Finance F1-05: the supplier's partner id, one query per page. */
    augment: (tx, rows) => withPartnerIds(tx, rows, 'supplier'),
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      name: row.name,
      nameAr: row.nameAr ?? null,
      contact: row.contactName ?? null,
      contactPhone: row.contactPhone ?? null,
      contactEmail: row.contactEmail ?? null,
      status: row.status,
      partnerId: partnerIdOfRow(row),
    }),
  }),

  define({
    key: 'requisitions',
    path: 'procurement/requisitions',
    table: s.requisitions,
    module: 'procurement',
    entity: 'requisition',
    search: ['code', 'requesterName', 'department'],
    sortable: ['code', 'requesterName', 'estimatedTotalHalalas', 'status', 'neededBy', 'createdAt'],
    filterable: ['status', 'priority'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      requester: row.requesterName,
      department: row.department ?? null,
      priority: row.priority,
      status: row.status,
      neededBy: row.neededBy ? dateUS(row.neededBy) : null,
      amount: sarString(row.estimatedTotalHalalas),
      estimatedTotalHalalas: count(row.estimatedTotalHalalas),
      notes: row.notes ?? null,
      submittedBy: row.submittedBy ?? null,
      approvedBy: row.approvedBy ?? null,
    }),
  }),

  define({
    key: 'purchaseOrders',
    path: 'procurement/purchase-orders',
    table: s.purchaseOrders,
    module: 'procurement',
    entity: 'purchase_order',
    search: ['code', 'supplierName'],
    sortable: ['code', 'supplierName', 'totalHalalas', 'status', 'expectedAt', 'createdAt'],
    filterable: ['status', 'supplierId', 'requisitionId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      supplierId: row.supplierId ?? null,
      supplierName: row.supplierName,
      requisitionId: row.requisitionId ?? null,
      status: row.status,
      amount: sarString(row.totalHalalas),
      subtotalHalalas: count(row.subtotalHalalas),
      taxHalalas: count(row.taxHalalas),
      totalHalalas: count(row.totalHalalas),
      orderedAt: row.orderedAt ? new Date(row.orderedAt as Date).toISOString() : null,
      expectedAt: row.expectedAt ? new Date(row.expectedAt as Date).toISOString() : null,
      submittedBy: row.submittedBy ?? null,
      approvedBy: row.approvedBy ?? null,
      /* The workshop the goods are delivered to. Odoo's order form has a
       * "Deliver To" field for it; ours is the branch the order belongs to,
       * and it is null for an order that belongs to the organization rather
       * than to one branch. */
      branchId: row.branchId ?? null,
      /* BLK-013 wave 2 (pack AB): both derived from a transition, never
       * posted — the delivery and tracking screens show them as recorded
       * milestones, and the lead-time report reads `orderedAt → receivedAt`. */
      approvedAt: row.approvedAt ? new Date(row.approvedAt as Date).toISOString() : null,
      receivedAt: row.receivedAt ? new Date(row.receivedAt as Date).toISOString() : null,
    }),
  }),

  /* Auto-reorder rules (BLK-013 wave 2, pack AB). A flat, writable directory —
   * one rule per part — gated on `inventory`, the module the part itself
   * belongs to: owner/manager/parts hold `c/e/d`, procurement `c/e`, and
   * everyone else who can see stock can see the rule. No grant moved.
   *
   * What is presented is only what the rule records. The part's name, stock
   * and whether the rule is due are joined server-side by
   * `GET /procurement/reorder/status`, not duplicated onto the rule, so they
   * cannot drift from the stock ledger. Turning a due rule into a draft
   * requisition is `POST /procurement/reorder/evaluate` (routes/reorder.ts). */
  define({
    key: 'reorderRules',
    path: 'reorder-rules',
    table: s.reorderRules,
    module: 'inventory',
    entity: 'reorder_rule',
    search: ['notes'],
    sortable: ['reorderPoint', 'reorderQty', 'status', 'createdAt'],
    filterable: ['status', 'partId', 'preferredSupplierId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      partId: row.partId,
      reorderPoint: count(row.reorderPoint),
      reorderQty: count(row.reorderQty),
      preferredSupplierId: row.preferredSupplierId ?? null,
      status: row.status,
      pausedAt: row.pausedAt ? new Date(row.pausedAt as Date).toISOString() : null,
      lastTriggeredAt: row.lastTriggeredAt ? new Date(row.lastTriggeredAt as Date).toISOString() : null,
      lastRequisitionId: row.lastRequisitionId ?? null,
      notes: row.notes ?? null,
    }),
  }),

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

  // ── BLK-013 wave 2 · pack AH2 ──
  /* Templates (BLK-013). Document and message wording per kind and locale,
   * written through the generic router under `admin` — the module the Templates
   * screen was already mapped to, and whose header comment in `rbac.ts` names
   * "templates" among its collections. `placeholders` is the list of names the
   * text actually uses, computed from the stored text by the contract's own
   * parser rather than stored beside it, so it cannot drift from the body. */
  define({
    key: 'documentTemplates',
    path: 'document-templates',
    table: s.documentTemplates,
    module: 'admin',
    entity: 'document_template',
    search: ['name', 'body'],
    sortable: ['name', 'kind', 'locale', 'status', 'createdAt', 'updatedAt'],
    filterable: ['kind', 'locale', 'status'],
    defaultSort: { column: 'name', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      name: row.name,
      kind: row.kind,
      locale: row.locale,
      subject: row.subject ?? null,
      body: row.body,
      status: row.status,
      placeholders: checkTemplatePlaceholders(
        row.kind as TemplateKind,
        `${row.subject ?? ''}\n${row.body}`,
      ).used,
    }),
  }),

  /* Documents (BLK-013). Metadata for files kept through
   * `storage/documents.ts`. Rows are born only from the multipart
   * `POST /documents/upload` (`WRITERS.documents.create` is `z.never()`); PATCH edits
   * the filing, DELETE is the router's soft delete. `storageKey` is never
   * presented — `url` points at the gated byte route instead, the
   * `inspectionMedia` convention. Gated on `admin`. */
  define({
    key: 'documents',
    path: 'documents',
    table: s.documents,
    module: 'admin',
    entity: 'document',
    search: ['title', 'fileName'],
    sortable: ['title', 'category', 'sizeBytes', 'createdAt'],
    filterable: ['category', 'entityType', 'entityId', 'mimeType'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      title: row.title,
      category: row.category,
      entityType: row.entityType ?? null,
      entityId: row.entityId ?? null,
      fileName: row.fileName,
      mimeType: row.mimeType,
      sizeBytes: count(row.sizeBytes),
      sha256: row.sha256,
      uploadedBy: row.uploadedBy ?? null,
      uploadedAt: new Date(row.createdAt as string | Date).toISOString(),
      url: `documents/${row.id}/file`,
    }),
  }),

  /* Franchise units (BLK-013). One of this tenant's branches under a
   * franchise agreement; `branchId` is that branch. The royalty *due* is not a
   * field here — it is computed from the branch's issued invoices by
   * `GET /franchise/royalty-summary` — so no revenue figure can be typed in.
   * Gated on `admin`. */
  define({
    key: 'franchiseUnits',
    path: 'franchise/units',
    table: s.franchiseUnits,
    module: 'admin',
    entity: 'franchise_unit',
    search: ['code', 'franchiseeName'],
    sortable: ['code', 'franchiseeName', 'agreementStart', 'agreementEnd', 'status', 'createdAt'],
    filterable: ['status'],
    defaultSort: { column: 'code', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      branchId: row.branchId,
      franchiseeName: row.franchiseeName,
      franchiseeContact: row.franchiseeContact ?? null,
      agreementStart: row.agreementStart,
      agreementEnd: row.agreementEnd ?? null,
      royaltyRateBps: count(row.royaltyRateBps),
      feeHalalas: count(row.feeHalalas),
      fee: sarString(row.feeHalalas),
      status: row.status,
      notes: row.notes ?? null,
    }),
  }),

  /* Workshop tools & equipment (BLK-013). Gated on `inventory` — tools are
   * the shop's own stock of equipment, and that module's grants already say
   * who manages stock (owner/manager/parts full, procurement `vcex`,
   * advisor/technician view). Warranty cover is a link to
   * `equipmentWarranties`, not a copy. `holder*` is who has the tool right
   * now, written only by the checkout/return routes. */
  define({
    key: 'workshopTools',
    path: 'workshop-tools',
    table: s.workshopTools,
    module: 'inventory',
    entity: 'workshop_tool',
    search: ['code', 'name', 'serialNumber', 'location'],
    sortable: ['code', 'name', 'category', 'calibrationDue', 'maintenanceDue', 'expectedReturnOn', 'status', 'createdAt'],
    filterable: ['status', 'category', 'assignedTechnicianId', 'location'],
    defaultSort: { column: 'code', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      name: row.name,
      category: row.category,
      serialNumber: row.serialNumber ?? null,
      location: row.location ?? null,
      assignedTechnicianId: row.assignedTechnicianId ?? null,
      assignedTechnicianName: row.assignedTechnicianName ?? null,
      calibrationDue: row.calibrationDue ?? null,
      maintenanceIntervalDays: row.maintenanceIntervalDays ?? null,
      lastServicedOn: row.lastServicedOn ?? null,
      maintenanceDue: row.maintenanceDue ?? null,
      expectedReturnOn: row.expectedReturnOn ?? null,
      warrantyId: row.warrantyId ?? null,
      status: row.status,
      holderTechnicianId: row.holderTechnicianId ?? null,
      holderTechnicianName: row.holderTechnicianName ?? null,
      notes: row.notes ?? null,
    }),
  }),

  /* The tool checkout log (BLK-013) — append-only at the database, read-only
   * here. Every row is written by `POST /workshop-tools/:id/checkout` or
   * `/return` in the transaction that moves the tool's status. */
  define({
    key: 'workshopToolCheckouts',
    path: 'workshop-tool-checkouts',
    table: s.workshopToolCheckouts,
    module: 'inventory',
    entity: 'workshop_tool_checkout',
    search: ['toolCode', 'technicianName'],
    sortable: ['recordedAt', 'createdAt'],
    filterable: ['toolId', 'action', 'technicianId'],
    defaultSort: { column: 'recordedAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      toolId: row.toolId,
      toolCode: row.toolCode,
      action: row.action,
      technicianId: row.technicianId ?? null,
      technicianName: row.technicianName ?? null,
      expectedReturnOn: row.expectedReturnOn ?? null,
      requestId: row.requestId ?? null,
      note: row.note ?? null,
      recordedAt: new Date(row.recordedAt as string | Date).toISOString(),
      recordedBy: row.createdBy ?? null,
    }),
  }),

  /* Tool requests (GL-10) — read-only here. A request is created by
   * `POST /workshop-tools/:id/requests` and decided by
   * `POST /workshop-tool-requests/:id/approve|reject|cancel`; a generic write
   * is refused, because the decision columns and the status move together or
   * the approval record is not one. */
  define({
    key: 'workshopToolRequests',
    path: 'workshop-tool-requests',
    table: s.workshopToolRequests,
    module: 'inventory',
    entity: 'workshop_tool_request',
    search: ['toolCode', 'toolName', 'technicianName'],
    sortable: ['createdAt', 'expectedReturnOn', 'status', 'decidedAt'],
    filterable: ['toolId', 'technicianId', 'status'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      toolId: row.toolId,
      toolCode: row.toolCode,
      toolName: row.toolName,
      technicianId: row.technicianId,
      technicianName: row.technicianName,
      neededFrom: row.neededFrom ?? null,
      expectedReturnOn: row.expectedReturnOn,
      reason: row.reason ?? null,
      status: row.status,
      decidedAt: row.decidedAt ? new Date(row.decidedAt as string | Date).toISOString() : null,
      decidedBy: row.decidedBy ?? null,
      decisionNote: row.decisionNote ?? null,
      checkoutId: row.checkoutId ?? null,
      requestedBy: row.createdBy ?? null,
    }),
  }),

  /* Sales playbook (BLK-013, Sales Guide). The org's own guidance for its
   * advisors, under `crm` — the module advisors already hold `vce` on for the
   * sales pipeline itself. No win rate or score is presented: nothing records
   * which entry an advisor followed on which sale. */
  define({
    key: 'salesPlaybookEntries',
    path: 'sales-playbook',
    table: s.salesPlaybookEntries,
    module: 'crm',
    entity: 'sales_playbook_entry',
    search: ['title', 'body'],
    sortable: ['position', 'title', 'category', 'createdAt'],
    filterable: ['locale', 'category', 'published'],
    defaultSort: { column: 'position', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      title: row.title,
      category: row.category,
      body: row.body,
      locale: row.locale,
      position: count(row.position),
      published: row.published,
      publishedAt: row.publishedAt ? new Date(row.publishedAt as string | Date).toISOString() : null,
    }),
  }),

  /* Emerging Technologies — seen on `/emerging-technologies` (BLK-013). */
  define({
    key: 'emergingTechnologies',
    path: 'emerging-technologies',
    table: s.emergingTechnologies,
    module: 'ai',
    entity: 'emerging_technology',
    search: ['name', 'category'],
    sortable: ['name', 'createdAt'],
    filterable: ['status', 'integrationStatus'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      id: row.id,
      name: row.name,
      nameAr: row.nameAr ?? '',
      category: row.category ?? '',
      status: row.status,
      recordCount: count(row.recordCount),
      integrationStatus: row.integrationStatus,
    }),
  }),

  /* NextGen Technologies — seen on `/next-gen-technologies` (BLK-013). */
  define({
    key: 'nextGenTechnologies',
    path: 'next-gen-technologies',
    table: s.nextGenTechnologies,
    module: 'ai',
    entity: 'next_gen_technology',
    search: ['name', 'category'],
    sortable: ['name', 'createdAt'],
    filterable: ['status', 'integrationStatus'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      id: row.id,
      name: row.name,
      nameAr: row.nameAr ?? '',
      category: row.category ?? '',
      status: row.status,
      recordCount: count(row.recordCount),
      integrationStatus: row.integrationStatus,
    }),
  }),

  /* Quality Control — seen on `/quality-control` (BLK-013). */
  define({
    key: 'qualityControl',
    path: 'quality-control',
    table: s.qualityControl,
    module: 'jobcards',
    entity: 'quality_control',
    search: ['status', 'notes'],
    sortable: ['createdAt', 'status'],
    filterable: ['status', 'jobCardId'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      id: row.id,
      jobCardId: row.jobCardId,
      status: row.status,
      passed: row.passed,
      inspectedBy: row.inspectedBy ?? null,
      inspectedAt: row.inspectedAt ? new Date(row.inspectedAt as string | Date).toISOString() : null,
      notes: row.notes ?? '',
      /* Workshop flow phase 5 (0144): what was checked, and the decision. */
      checklist: row.checklist ?? [],
      result: row.result ?? null,
    }),
  }),

  /* Workflow Builder — seen on `/workflow-builder` (BLK-013).
   *
   * Read-only until V5-09, which gave one shape of definition a runner
   * (`workflow/runner.ts`). A runner with no way to author what it runs would
   * be unusable outside a seeded fixture, so the collection now takes writes:
   * `aiadmin` as before, which is the owner alone — a chain decides who must
   * approve spending, so authoring one is platform-administration authority,
   * not procurement's.
   *
   * Not deletable. A definition a run has walked is referenced by that run
   * (0124's foreign key), and the lifecycle's own `archived` is how a chain is
   * retired — a soft delete would hide it from the builder while runs still
   * point at it. */
  define({
    key: 'workflowBuilder',
    path: 'workflow-builder',
    table: s.workflowBuilder,
    module: 'aiadmin',
    entity: 'workflow_builder',
    search: ['title'],
    sortable: ['createdAt', 'status'],
    filterable: ['status', 'appliesTo'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    writable: true,
    deletable: false,
    present: (row) => {
      /* Whether the runner can actually walk this definition, answered by the
       * runner's own parser rather than asserted beside it. A builder screen
       * can then say so, instead of listing a chain that silently never runs
       * (the state every row predating 0124 is in). */
      const chain = parseWorkflowSteps(row.steps)
      return {
        ...meta(row),
        id: row.id,
        title: row.title,
        nameAr: row.nameAr ?? '',
        description: row.description ?? '',
        status: row.status,
        appliesTo: row.appliesTo ?? '',
        steps: row.steps ?? [],
        stepCount: chain.ok ? chain.steps.length : 0,
        runnable: chain.ok && row.appliesTo != null,
        /* Empty when the definition is runnable; otherwise why it is not. */
        notRunnableReason: chain.ok
          ? row.appliesTo == null
            ? 'This workflow does not say what it applies to.'
            : ''
          : chain.reason,
        runCount: count(row.runCount),
      }
    },
  }),

  /** Workflow Builder canvas documents (D-26). The save-anything store beside
   *  the runnable chains above: `definition` is whatever the canvas drew,
   *  returned exactly as stored. Nothing executes a row here, so deletion is
   *  allowed (module `d`, which only owner/superadmin hold on `ai`), and
   *  `status` is a display label rather than the runner's lifecycle. */
  define({
    key: 'workflowDefinitions',
    path: 'workflow-definitions',
    table: s.workflowDefinitions,
    module: 'ai',
    entity: 'workflow_definition',
    search: ['name'],
    sortable: ['createdAt', 'name', 'status'],
    filterable: ['status'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.id,
      name: row.name,
      desc: row.description ?? '',
      description: row.description ?? '',
      status: row.status,
      definition: row.definition ?? {},
    }),
  }),

  // ── BLK-013 wave 2 · pack AC ──
  /* Workshop operations A — bays, photos, checklists, walkarounds, tyres,
   * storage and loaners. Defined in `registry-workshop-ops.ts`. */
  ...WORKSHOP_OPS_COLLECTIONS,

  /* ── BLK-013 pack R: call center ── */
  /** Call logs — the calls agents have handled, as they record them
   *  (`drizzle/0037`). Written through the generic router with the
   *  `callLogs` writer, which derives the code, the agent, the duration and
   *  every link snapshot, and guards `status` with the `callLog` lifecycle.
   *
   *  Gated on `callcenter`: the callcenter role holds `vcedx`, owner and
   *  manager `vx`, advisor and front desk `v`. No cell of the matrix moves.
   *
   *  `id` is the CALL code and `_id` the ULID, like every coded document.
   *  Snapshots are `''` for an empty link; the links, the end time, the
   *  duration and the follow-up date are `null` when unknown — a call with no
   *  end time has no duration, and a `0` would read as a measurement. */
  define({
    key: 'callLogs',
    path: 'call-logs',
    table: s.callLogs,
    module: 'callcenter',
    entity: 'call_log',
    search: ['code', 'phone', 'customerName', 'vehicleLabel', 'agentName', 'jobCode', 'notes'],
    sortable: ['code', 'startedAt', 'durationSeconds', 'status', 'direction', 'disposition', 'followUpDue', 'createdAt'],
    filterable: [
      'status',
      'direction',
      'disposition',
      'agentId',
      'customerId',
      'vehicleId',
      'appointmentId',
      'jobCardId',
      'followUpDue',
    ],
    defaultSort: { column: 'startedAt', dir: 'desc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      direction: row.direction,
      phone: row.phone,
      disposition: row.disposition,
      status: row.status,
      customerId: row.customerId ?? null,
      customerName: row.customerName ?? '',
      vehicleId: row.vehicleId ?? null,
      vehicleLabel: row.vehicleLabel ?? '',
      appointmentId: row.appointmentId ?? null,
      appointmentLabel: row.appointmentLabel ?? '',
      jobCardId: row.jobCardId ?? null,
      jobCode: row.jobCode ?? '',
      agentId: row.agentId,
      agentName: row.agentName,
      startedAt: new Date(row.startedAt as Date).toISOString(),
      endedAt: row.endedAt ? new Date(row.endedAt as Date).toISOString() : null,
      durationSeconds: row.durationSeconds ?? null,
      notes: row.notes ?? '',
      followUpDue: row.followUpDue ?? null,
      resolvedAt: row.resolvedAt ? new Date(row.resolvedAt as Date).toISOString() : null,
    }),
  }),
  /* ── end pack R ── */
  /* ── BLK-013 pack S: accounts payable & refunds ── */
  define({
    /** Supplier bills — accounts payable (`drizzle/0038`, `routes/payables.ts`).
     *
     *  Gated on `accounting`: the accountant records, edits and pays; the owner
     *  (and any role holding `accounting:a`) posts and voids under the ceiling.
     *
     *  **Not writable**, deliberately, and it must stay so. The generic router
     *  would register `PATCH /accounting/supplier-bills/:id` and `DELETE …/:id`
     *  with no posting behind them: an `accounting:d` holder could soft-delete
     *  a POSTED bill and orphan its journal entry (and silently drop its input
     *  VAT from the return), and a PATCH could rewrite a posted bill's money.
     *  Every write is a bespoke action in `routes/payables.ts` — create and
     *  draft edit through `WRITERS.supplierBills`, then post / pay / void —
     *  exactly the expenses precedent above. */
    key: 'supplierBills',
    path: 'accounting/supplier-bills',
    table: s.supplierBills,
    module: 'accounting',
    entity: 'supplier_bill',
    search: ['code', 'supplierName', 'supplierBillNumber'],
    sortable: ['code', 'billDate', 'dueDate', 'grossHalalas', 'status', 'supplierName', 'createdAt'],
    filterable: ['status', 'supplierId', 'purchaseOrderId'],
    defaultSort: { column: 'dueDate', dir: 'asc' },
    codeColumn: 'code',
    present: (row) => {
      const gross = count(row.grossHalalas)
      const paid = count(row.paidHalalas)
      const iso = (value: Date | string | null) => (value ? new Date(value).toISOString() : null)
      return {
        ...meta(row),
        id: row.code,
        code: row.code,
        supplierId: row.supplierId,
        supplier: row.supplierName,
        supplierBillNumber: row.supplierBillNumber,
        supplierVatNumber: row.supplierVatNumber ?? null,
        billDate: row.billDate,
        dueDate: row.dueDate,
        purchaseOrderId: row.purchaseOrderId ?? null,
        purchaseOrderCode: row.purchaseOrderCode ?? null,
        expenseAccountCode: row.expenseAccountCode,
        status: row.status,
        netHalalas: count(row.netHalalas),
        vatHalalas: count(row.vatHalalas),
        grossHalalas: gross,
        paidHalalas: paid,
        balanceHalalas: gross - paid,
        accrualClearedHalalas: count(row.accrualClearedHalalas),
        net: sarString(row.netHalalas),
        vat: sarString(row.vatHalalas),
        gross: sarString(row.grossHalalas),
        balance: sarString(gross - paid),
        postedAt: iso(row.postedAt),
        voidedAt: iso(row.voidedAt),
        voidReason: row.voidReason ?? null,
        notes: row.notes ?? null,
      }
    },
  }),
  /* ── end pack S ── */
  /* ── BLK-013 pack T: time & attendance ── */
  /* The technician punch ledger (`drizzle/0039_time_clock.sql`). Read-only
   * through the generic router — deliberately NOT `writable`: a generic POST
   * or PATCH would accept client-supplied times. Rows are born from
   * `POST /time-clock/clock-in` and move only through the punch, correct and
   * void routes in `routes/time-clock.ts`, which own the server clock, the
   * lifecycle and the audit reason. What the generic router does give, for
   * free and under the same RLS: the scoped list (own rows for a technician,
   * the branch for a manager, the org for hr/owner), the detail read (another
   * person's entry is a 404), and the `x`-gated export. `user_id` — the
   * punching principal — is the own-scope anchor and is not presented. */
  define({
    key: 'timeClockEntries',
    path: 'time-clock/entries',
    table: s.timeClockEntries,
    module: 'timeclock',
    entity: 'time_clock_entry',
    search: ['technicianName', 'note'],
    sortable: ['clockInAt', 'workDate', 'workedMinutes', 'status', 'createdAt'],
    filterable: ['technicianId', 'status', 'workDate'],
    defaultSort: { column: 'clockInAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      technicianId: row.technicianId,
      technicianName: row.technicianName,
      workDate: isoDay(row.workDate),
      clockInAt: isoInstant(row.clockInAt),
      clockOutAt: row.clockOutAt ? isoInstant(row.clockOutAt) : null,
      onBreakSince: row.breakStartedAt ? isoInstant(row.breakStartedAt) : null,
      breakMinutes: count(row.breakMinutes),
      workedMinutes: row.workedMinutes == null ? null : Number(row.workedMinutes),
      status: row.status,
      note: row.note ?? '',
      corrected: Number(row.correctionCount ?? 0) > 0,
      correctedAt: row.correctedAt ? isoInstant(row.correctedAt) : null,
      correctionReason: row.correctionReason ?? null,
      originalClockInAt: row.originalClockInAt ? isoInstant(row.originalClockInAt) : null,
      originalClockOutAt: row.originalClockOutAt ? isoInstant(row.originalClockOutAt) : null,
      latMicro: row.latMicro ?? null,
      lngMicro: row.lngMicro ?? null,
      accuracyM: row.accuracyM ?? null,
      locationStatus: row.locationStatus ?? null,
      outsideReason: row.outsideReason ?? null,
      biometricVerified: row.biometricVerified ?? null,
      approvalStatus: row.approvalStatus,
      approvedAt: row.approvedAt ? isoInstant(row.approvedAt) : null,
      clockOutLatMicro: row.clockOutLatMicro ?? null,
      clockOutLngMicro: row.clockOutLngMicro ?? null,
      clockOutAccuracyM: row.clockOutAccuracyM ?? null,
      clockOutLocationStatus: row.clockOutLocationStatus ?? null,
      clockOutOutsideReason: row.clockOutOutsideReason ?? null,
      clockOutBiometricVerified: row.clockOutBiometricVerified ?? null,
    }),
  }),
  /* ── end pack T ── */
  /* ── BLK-013 pack U: staff scheduling & reviews ── */

  /* Staff schedules — one shift per row, the roster `StaffScheduling.tsx`
   * reads a day at a time (`?filter[workDate]=YYYY-MM-DD`). Gated on the
   * existing `technicians` module: owner, manager and test schedule
   * (`vcedax`), hr too (`vcedx`), and the floor roles read. A manager's
   * `branch` scope confines them to their own branch's roster by RLS, which is
   * "a branch manager edits their branch" with no code of its own. A
   * technician (`own` scope) reads only *published* shifts — `r_published` in
   * `drizzle/0040`.
   *
   * `startTime`/`endTime` are formatted here from the stored minutes;
   * `overnight` says the end falls on the next day, so `22:00 – 06:00` is not
   * read as a shift that ends before it starts. */
  define({
    key: 'staffSchedules',
    path: 'staff-schedules',
    table: s.staffSchedules,
    module: 'technicians',
    entity: 'staff_schedule',
    search: ['employeeName', 'roleLabel', 'bay'],
    sortable: ['workDate', 'startMinute', 'employeeName', 'createdAt'],
    filterable: ['workDate', 'employeeId', 'published'],
    defaultSort: { column: 'workDate', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      employeeId: row.employeeId,
      employeeName: row.employeeName,
      /* ISO, not `dateUS`: the day picker holds a `YYYY-MM-DD`, sends it as
       * `filter[workDate]`, and compares rows against it — a display string
       * here would be one more format to parse back. */
      workDate: String(row.workDate),
      startMinute: row.startMinute,
      endMinute: row.endMinute,
      startTime: minuteLabel(row.startMinute),
      endTime: minuteLabel(row.endMinute),
      overnight: row.endMinute > 1440,
      roleLabel: row.roleLabel ?? null,
      bay: row.bay ?? null,
      published: row.published,
      publishedAt: row.publishedAt ? new Date(row.publishedAt as string | Date).toISOString() : null,
      notes: row.notes ?? null,
    }),
  }),

  /* The criteria a review is rated against — organisation configuration,
   * org-wide (the writer stores `branchId` NULL, so every branch reads the same
   * list). Under `hr`: owner and hr write, manager, accountant and superadmin
   * read. Nothing is provisioned for a new tenant; the demo seed adds four. */
  define({
    key: 'performanceCriteria',
    path: 'performance/criteria',
    table: s.performanceCriteria,
    module: 'hr',
    entity: 'performance_criterion',
    search: ['code', 'label', 'labelAr'],
    sortable: ['sort', 'code', 'createdAt'],
    filterable: ['active'],
    defaultSort: { column: 'sort', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      code: row.code,
      label: row.label,
      labelAr: row.labelAr ?? null,
      description: row.description ?? null,
      sort: row.sort,
      active: row.active,
    }),
  }),

  /* Performance reviews under the new `performance` module (owner, hr and test
   * everything; manager `vce`; nobody else). The two moves — submit and
   * acknowledge — are `routes/performance-reviews.ts`, never a PATCH. The
   * employee reviewed reads their own through `GET /performance-reviews/mine`,
   * which needs no module grant; this list is the management view.
   *
   * `averageRating` is derived here from the stored ratings and never stored,
   * and is null — not 0 — while nothing is rated. `employeeUserId` is not
   * presented: it is the join the policies use, not something a screen needs. */
  define({
    key: 'performanceReviews',
    path: 'performance-reviews',
    table: s.performanceReviews,
    module: 'performance',
    entity: 'performance_review',
    search: ['employeeName', 'reviewerName'],
    sortable: ['periodEnd', 'employeeName', 'status', 'createdAt'],
    filterable: ['status', 'employeeId', 'reviewerId'],
    defaultSort: { column: 'periodEnd', dir: 'desc' },
    writable: true,
    present: (row) => presentPerformanceReview(row),
  }),

  /* ── end pack U ── */

  /* RBAC matrix — the editable PERMS matrix. Each row is one module→role
   *  cell: which actions (v/c/e/d/a/x) that role has on that module. The
   *  static PERMS constant is the fallback when no rows exist. Gated on
   *  `admin` through the bespoke router (static gate + cache invalidate). */
  define({
    key: 'rbacMatrix',
    path: 'admin/rbac-matrix',
    table: s.rbacMatrix,
    module: 'admin',
    entity: 'rbac_matrix',
    search: ['module', 'role'],
    sortable: ['module', 'role', 'actions'],
    filterable: ['module', 'role'],
    defaultSort: { column: 'module', dir: 'asc' },
    writable: true,
    bespoke: true,
    present: (row) => ({
      ...meta(row),
      module: row.module,
      role: row.role,
      actions: row.actions,
    }),
  }),

  /* Fuel log (MM-04) — the fills a vehicle records. Read-only through the
   * generic router (the list the Fuel Log screen reads); writes and the
   * reconciliation are owned end-to-end by `routes/fuel-logs.ts`. Defined in
   * `registry-fuel.ts`. */
  ...FUEL_COLLECTIONS,
  ...PAYMENT_COLLECTIONS,

]

/* ── BLK-013 pack T: time & attendance ── */
/** A `timestamptz` as ISO-8601. The driver hands back a `Date` from a drizzle
 *  select and a string from raw SQL; both are normalised here. */
function isoInstant(value: unknown): string {
  return new Date(value as string | Date).toISOString()
}

/** A `date` column as `YYYY-MM-DD`. Drizzle's default `date` mode is already
 *  that string; a `Date` (raw SQL through another driver path) is cut to it. */
function isoDay(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return String(value).slice(0, 10)
}

/** A JSON-array text column as a real array. Unparseable or missing content
 *  yields `[]` rather than throwing — a register row whose capabilities blob
 *  was hand-edited in SQL must still list. */
function parseJsonArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String)
  if (typeof value !== 'string' || value.trim() === '') return []
  try {
    const parsed: unknown = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}
/* ── end pack T ── */

const BY_KEY = new Map(COLLECTIONS.map((c) => [c.key, c]))
const BY_PATH = new Map(COLLECTIONS.map((c) => [c.path, c]))

export function collectionByKey(key: string): CollectionDef | undefined {
  return BY_KEY.get(key)
}

export function collectionByPath(path: string): CollectionDef | undefined {
  return BY_PATH.get(path)
}

/** Per-collection field redaction, keyed to the `FIELD_RULES` a role fails.
 *  Declared here so the value is dropped on serialisation rather than hidden in
 *  a component, which would leave it on the wire — and §36 is explicit that the
 *  wire, not the component, is the boundary.
 *
 *  `customers` was missing, and the gap was live: `FIELD_RULES` hides "Customer
 *  contact details" from technician, qc and supplier, the client dutifully hid
 *  the column — and the API shipped `phone` and `email` in the row regardless,
 *  because nothing here told it not to. A technician token reading
 *  `GET /customers` got every customer's phone number. The redaction the
 *  designers specified existed only in CSS until this line. */
export const REDACTIONS: Readonly<Record<string, readonly { ruleField: string; rowKeys: readonly string[] }[]>> = {
  parts: [{ ruleField: 'Part cost / margin', rowKeys: ['costHalalas'] }],
  /* P0-2: contact details (the original gap) and, now, spend — both the
   * formatted `spent` string and the raw halalas the presenter emits beside
   * it. A technician's customer list names the cars' owners and nothing
   * more; what they have spent across the shop is the desk's figure. */
  customers: [
    { ruleField: 'Customer contact details', rowKeys: ['phone', 'email'] },
    { ruleField: 'Customer spend', rowKeys: ['spent', 'totalSpentHalalas'] },
  ],
  /* P0-2: the totals on an estimate row — the formatted `amount` and the
   * halalas breakdown — are prices, hidden from the technician by rule. RLS
   * (0171) already narrows WHICH estimates the role reads; this narrows WHAT
   * each row carries. Line unit prices live on the bespoke
   * `GET /estimates/:id/lines` route, which applies the same rule itself. */
  estimates: [
    { ruleField: 'Estimate prices', rowKeys: ['amount', 'subtotalHalalas', 'taxHalalas', 'discountHalalas', 'totalHalalas'] },
  ],
  /* Finance F1-05: a partner mirrors its customer's phone and e-mail, and
   * carries the vendor's bank details. */
  partners: [
    { ruleField: 'Customer contact details', rowKeys: ['phone', 'email'] },
    { ruleField: 'Bank account details', rowKeys: ['iban', 'bankName'] },
  ],
  /* Salary and pay (vertical B). The raw `*Halalas` keys are already swept by
   * `GLOBAL_REDACTIONS` for the `Employee salary` rule; these entries add the
   * *formatted* strings the presenter emits beside them, so a role the rule
   * hides pay from receives neither the number nor `"8,500 SAR"` on the wire —
   * redacting one without the other would leak the value in the string. */
  employees: [{ ruleField: 'Employee salary', rowKeys: ['salary'] }],
  payrollRuns: [
    { ruleField: 'Employee salary', rowKeys: ['grossPay', 'allowances', 'deductions', 'netPay'] },
  ],
  payrollLines: [
    { ruleField: 'Employee salary', rowKeys: ['grossPay', 'allowances', 'deductions', 'netPay'] },
  ],
  /* DVHC (Sprint 2, P0). RLS's `r_self` narrows `inspection_findings` to a
   * customer's own job card — they are meant to read their own vehicle's
   * findings — but `internal_note` is the technician's shop-only note, not
   * theirs to see. Row visibility and column visibility are answering
   * different questions here, same as `customers`' phone/email above. The
   * GL-06 review notes (the technician's request to the supervisor, and the
   * supervisor's judgement) are the same kind of shop-only note. */
  inspectionFindings: [
    { ruleField: 'Inspection internal notes', rowKeys: ['internalNote', 'checkRequestNote', 'supervisorNote'] },
  ],
  /* ── BLK-013 pack R: call center ── A caller's number is customer contact
   * data wherever it appears. Defence in depth: no role the rule hides it from
   * holds `callcenter:v` today, but a grant added later must not leak it. */
  callLogs: [{ ruleField: 'Customer contact details', rowKeys: ['phone'] }],
  /* ── end pack R ── */
}

/* ── BLK-013 pack U: staff scheduling & reviews ── */

/** `510` → `'08:30'`; `1800` (06:00 the next day) → `'06:00'`. The row's
 *  `overnight` flag says which day. */
function minuteLabel(minute: number): string {
  const m = ((minute % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** One performance review as the wire carries it — shared by the collection and
 *  the bespoke `routes/performance-reviews.ts`, so `/mine` and the management
 *  list cannot present the same row two ways. */
export function presentPerformanceReview(row: typeof s.performanceReviews.$inferSelect) {
  const ratings = (row.ratings ?? {}) as Record<string, number>
  return {
    ...meta(row),
    employeeId: row.employeeId,
    employeeName: row.employeeName,
    reviewerId: row.reviewerId,
    reviewerName: row.reviewerName,
    periodStart: String(row.periodStart),
    periodEnd: String(row.periodEnd),
    ratings,
    averageRating: averageRating(ratings),
    comments: row.comments ?? null,
    employeeComment: row.employeeComment ?? null,
    status: row.status,
    submittedAt: row.submittedAt ? new Date(row.submittedAt as string | Date).toISOString() : null,
    acknowledgedAt: row.acknowledgedAt ? new Date(row.acknowledgedAt as string | Date).toISOString() : null,
  }
}

/* ── end pack U ── */
