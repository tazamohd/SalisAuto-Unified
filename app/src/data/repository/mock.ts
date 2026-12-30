import type { RepairCaseRow } from './rows-repair-cases'
import type {
  AccountGroupRow,
  AccountPaymentRow,
  AccountRow,
  AccountJournalRow,
  AccountTaxRow,
  PartnerRow,
  PaymentMethodLineRow,
  PaymentTermRow,
} from './rows-accounts'
import * as T from '../generated/tables'
import type {
  CalibrationEquipmentRow,
  CalibrationRecordRow,
  ComplianceObligationRow,
  ContractRow,
  NonconformityRow,
  SafetyIncidentRow,
  WasteDisposalRow,
} from '../compliance-types'
import { type Collection, type EntityMeta, type Query, RepositoryError } from './types'
import type { TechnicianRow } from './collections'
import { deferredCollectionKey } from './deferred-fixtures'
import type {
  ArrivalSignoffRow,
  BankStatementRow,
  BranchRow,
  CannedJobRow,
  DashboardWidgetPrefRow,
  DeclinedJobRow,
  DeliverySignoffRow,
  DriverRow,
  EmployeeRow,
  EquipmentWarrantyRow,
  FeedbackRow,
  FuelLogRow,
  GatePassRow,
  InspectionFindingRow,
  InspectionMediaRow,
  InsuranceClaimRow,
  InsurancePolicyRow,
  LeaveRequestRow,
  LoanContractRow,
  LoanRepaymentRow,
  NotificationRow,
  ObdReadingRow,
  PartRow,
  PartsNetworkMemberRow,
  PartsNetworkOrderRow,
  PartsNetworkQuotationRow,
  PartsNetworkRequestRow,
  PayrollLineRow,
  PayrollRunRow,
  PurchaseOrderRow,
  ReorderRuleRow,
  RequisitionRow,
  SavedReportRow,
  ServiceCatalogRow,
  SupplierRow,
  SupportTicketRow,
  TimeClockEntryRow,
  TimesheetRow,
  TrainingCourseRow,
  TrainingEnrolmentRow,
  WarehouseZoneRow,
  InsuranceIncidentRow,
  InsuranceProviderRow,
} from './rows'
import { shapeOrder, shapeQuotation, shapeRequest } from './parts-network-shape'
import type {
  CallLogRow,
  ChecklistTemplateRow,
  LoanerAgreementRow,
  LoanerVehicleRow,
  OdometerReadingRow,
  PartWarrantyClaimRow,
  PartWarrantyRow,
  ServiceBayRow,
  StorageSlotRow,
  StoredItemRow,
  TyreMeasurementRow,
  TyreRow,
  TyreSetRow,
  VehicleChecklistRow,
  VehiclePartyRow,
  VehicleWalkaroundRow,
  WorkshopPhotoRow,
} from './rows-blk013'
import type { Repository } from './collections'
import type {
  DocumentRow,
  DocumentTemplateRow,
  EstimateVideoRow,
  FranchiseUnitRow,
  SalesPlaybookEntryRow,
  TowProviderRow,
  TowRequestRow,
  TowTruckRow,
  VinDecodeRow,
  WorkshopToolCheckoutRow,
  WorkshopToolRequestRow,
  WorkshopToolRow,
} from './apis-vehicle'
import type {
  PerformanceCriterionRow,
  PerformanceReviewRow,
  StaffScheduleRow,
  SupplierBillRow,
} from './apis-blk013'
import type {
  EmergingTechnologyRow,
  NextGenTechnologyRow,
  QualityControlRow,
  WorkflowBuilderRow,
  WorkflowDefinitionRow,
} from './collections'

/* One slice of `../repository.ts`, the module every importer uses. The
 * fixture backend. */

/* ------------------------------------------------------------ mock backend */

function matchesSearch(row: unknown, term: string): boolean {
  const needle = term.toLowerCase()
  if (Array.isArray(row)) return row.some((v) => String(v).toLowerCase().includes(needle))
  if (row && typeof row === 'object') {
    return Object.values(row as Record<string, unknown>).some(
      (value) =>
        (typeof value === 'string' || typeof value === 'number') &&
        String(value).toLowerCase().includes(needle),
    )
  }
  return false
}

function matchesFilter(row: unknown, filter: Record<string, string | number | boolean>): boolean {
  if (!row || typeof row !== 'object') return false
  const record = row as Record<string, unknown>
  return Object.entries(filter).every(([field, value]) => {
    /* `filter[id]=a,b` names exactly those rows, by ULID or business code —
     * what the server does with the ULID alone. */
    if (field === 'id') {
      const wanted = String(value).split(',')
      return wanted.includes(String(record._id)) || wanted.includes(String(record.id))
    }
    return String(record[field]) === String(value)
  })
}

function compare(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a ?? '').localeCompare(String(b ?? ''))
}

let nextSeq = 1
function generateId(): string {
  return `demo_${Date.now()}_${nextSeq++}`
}

function applyMeta<TRow>(row: TRow, id: string, version: number): TRow & EntityMeta {
  const now = new Date().toISOString()
  return { ...row, _id: id, _version: version, _createdAt: now, _updatedAt: now }
}

function rowId(row: unknown): string {
  const r = row as Record<string, unknown> & EntityMeta
  return r._id ?? String(r.id ?? '')
}

/** The one refusal every fixture write makes (D1). Reads are the demo; a write
 *  reported as saved would be a success the next reload contradicts, so the
 *  mock refuses the way the server refuses a dropped line — naming the fix.
 *  Bilingual, because `RepositoryError` carries `messages` for exactly this and
 *  an Arabic session deserves the refusal in Arabic. The English is the
 *  `NoWritesNotice` string (`registry/writes.tsx`), translated in
 *  `ar-overrides-2.ts`, so the refusal on submit says what the notice beside
 *  the form already said. */
const DEMO_WRITE_REFUSAL = "This build shows demo data. Saving needs the workshop's server, which this build is not connected to."
const DEMO_WRITE_REFUSAL_AR =
  'تعرض هذه النسخة بيانات تجريبية. يتطلب الحفظ خادم الورشة، وهذه النسخة غير متصلة به.'

function refuseWrite(): never {
  throw new RepositoryError('unsupported', DEMO_WRITE_REFUSAL, {
    messages: { en: DEMO_WRITE_REFUSAL, ar: DEMO_WRITE_REFUSAL_AR },
  })
}

/* The test-seeding side door (see `seedFixtureRows`). Keyed by the collection
 * object so the production `Collection` interface carries no test affordance. */
const seedStores = new WeakMap<object, unknown[]>()
const seedShapes = new WeakMap<object, (row: unknown) => unknown>()

function listSlice<TRow>(data: TRow[], query: Query) {
  let result = data.slice()
  if (query.q) result = result.filter((row) => matchesSearch(row, query.q as string))
  if (query.filter) {
    result = result.filter((row) => matchesFilter(row, query.filter as Record<string, string>))
  }
  if (query.sort) {
    const [field = '', dir = 'asc'] = query.sort.split(':')
    result.sort((a, b) => {
      const order = compare(
        (a as Record<string, unknown>)[field],
        (b as Record<string, unknown>)[field],
      )
      return dir === 'desc' ? -order : order
    })
  }
  const total = result.length
  const pageSize = query.pageSize ?? Math.max(total, 1)
  const page = query.page ?? 1
  const start = (page - 1) * pageSize
  return {
    rows: result.slice(start, start + pageSize),
    page: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  }
}

/** In-memory collection seeded from the design bundle.
 *
 *  Reads work identically to the old fixture. Writes refuse (D1): a save the
 *  next reload would contradict is not a save, and every form already shows
 *  `NoWritesNotice`, which says exactly this. Component tests that need rows
 *  arrange them through `seedFixtureRows`, which applies the entity metadata a
 *  live create returns; nothing outside the test harness calls it. */
function fixture<TRow>(
  seed: readonly TRow[],
  /* Runs over every row `seedFixtureRows` stores — the hook a collection whose
   * server derives fields from the row uses to present the same shape here
   * (`parts-network-shape.ts`). Runtime writes refuse (D1), so seeding is the
   * only path that stores a row, and the only caller. */
  shape?: (row: TRow) => TRow,
): Collection<TRow> {
  const data: TRow[] = seed.slice()

  const collection: Collection<TRow> = {
    async list(query = {}) {
      return listSlice(data, query)
    },

    async get(id) {
      /* By `_id` or `id`, as the server resolves a ULID or a business code: a
       * row seeded with either can be named by either (DEF-002 parity). */
      const found = data.find((row) => {
        const r = row as Record<string, unknown> & EntityMeta
        return rowId(row) === id || (typeof r.id === 'string' && r.id === id)
      })
      if (!found) throw new RepositoryError('not_found', `No record with id "${id}".`)
      return found
    },

    /* Every write is the same refusal — create, update, delete and the bulk
     * variants (SAL-06). The signatures stay narrower than the interface's;
     * a refusing function needs no parameters. */
    async create() {
      refuseWrite()
    },

    async update() {
      refuseWrite()
    },

    async delete() {
      refuseWrite()
    },

    async bulkCreate() {
      refuseWrite()
    },

    async bulkUpdate() {
      refuseWrite()
    },

    async bulkDelete() {
      refuseWrite()
    },
  }

  seedStores.set(collection, data as unknown[])
  if (shape) seedShapes.set(collection, shape as (row: unknown) => unknown)
  return collection
}

/** The fixture collection a caller means.
 *
 *  Under the fixtures `repository.customers` is a *deferred* collection (see
 *  `./deferred-fixtures`), so the row stores below — keyed by collection
 *  object — would not find it. A test that passes one means the fixture
 *  collection behind it, and by the time either helper runs this module is
 *  loaded, so the key lookup is all it takes. Anything that is not a deferred
 *  collection is already the real one and passes straight through, which is
 *  what `mockRepository.customers` and a built HTTP collection both do. */
function fixtureCollection<TRow>(collection: Collection<TRow>): Collection<TRow> {
  const key = deferredCollectionKey(collection)
  return key === undefined ? collection : (mockRepository[key] as unknown as Collection<TRow>)
}

/** Test-only arrange path for fixture collections. The runtime write methods
 *  refuse (see `fixture`); a test that needs rows on screen seeds them through
 *  this instead, and receives the entity metadata a live create would return —
 *  `_id`, `_version`, timestamps — so detail links, version guards and cache
 *  replacement behave as they would against the API. */
export function seedFixtureRows<TRow>(collection: Collection<TRow>, rows: readonly TRow[]): TRow[] {
  const resolved = fixtureCollection(collection)
  const data = seedStores.get(resolved)
  if (!data) throw new Error('seedFixtureRows: not a fixture collection.')
  const shape = seedShapes.get(resolved) as ((row: TRow) => TRow) | undefined
  const created = rows.map((row) => applyMeta(shape ? shape(row) : row, generateId(), 1))
  data.unshift(...created)
  return created
}

/** Test-only teardown for `seedFixtureRows`: removes every row `match` accepts,
 *  walking backwards so splicing keeps the remaining indices valid. */
export function removeFixtureRows<TRow>(
  collection: Collection<TRow>,
  match: (row: TRow & EntityMeta) => boolean,
): void {
  const resolved = fixtureCollection(collection)
  const data = seedStores.get(resolved)
  if (!data) throw new Error('removeFixtureRows: not a fixture collection.')
  for (let i = data.length - 1; i >= 0; i--) {
    if (match(data[i] as TRow & EntityMeta)) data.splice(i, 1)
  }
}

/** Test-only read of the rows a fixture collection currently holds.
 *
 *  `list()` is the public read and it is asynchronous; a test that has to
 *  arrange a collection and then put it back needs the rows synchronously,
 *  because the restore runs in an `afterEach` that cannot await a read it
 *  started. The store behind the fixture is the same array `list()` serves,
 *  so this reads exactly what a screen would see.
 *
 *  A copy is returned, so a caller cannot mutate the store by accident. */
export function fixtureRows<TRow>(collection: Collection<TRow>): TRow[] {
  const resolved = fixtureCollection(collection)
  const data = seedStores.get(resolved)
  if (!data) throw new Error('fixtureRows: not a fixture collection.')
  return [...data] as TRow[]
}

/** Test-only restore: put a collection back to exactly the rows it held.
 *
 *  `seedFixtureRows` adds to a collection and `removeFixtureRows` takes from
 *  it, so a suite that empties one and seeds its own rows leaves the change
 *  behind. The store is a module-level `WeakMap` and vitest's `pool: 'forks'`
 *  reuses a process for several files, so the next file in that process sees
 *  the collection the previous one emptied — and the files that follow fail
 *  for reasons that have nothing to do with them.
 *
 *  This is the inverse of that: replace the whole set of rows with the set
 *  the caller captured, so the collection is exactly as it was. Rows that
 *  came from the design bundle keep their identity because the caller
 *  captured them, `_id` and all. */
export function replaceFixtureRows<TRow>(collection: Collection<TRow>, rows: readonly TRow[]): void {
  const resolved = fixtureCollection(collection)
  const data = seedStores.get(resolved)
  if (!data) throw new Error('replaceFixtureRows: not a fixture collection.')
  data.length = 0
  data.push(...rows)
}

/** Which warehouse zone each design-bundle part is racked in (BLK-004), by
 *  SKU. The prototype had no zones, so this assignment lives here rather than
 *  in the generated fixture — filters and pads on the main floor, the smaller
 *  service items on the mezzanine.
 *
 *  Mirrored by `PART_ZONE_CODES` in `server/scripts/seed.ts`, which assigns the
 *  same zone to the same SKU; `server/tests/repository-swap.test.ts` compares
 *  the fixture rows against the seeded ones field by field, so the two copies
 *  cannot drift apart unnoticed. */
export const PART_ZONE_CODES: Readonly<Record<string, string>> = {
  'OF-TY-118': 'A1',
  'BP-FR-220': 'A1',
  'AF-UN-002': 'A2',
  'SP-SET-04': 'A2',
}

/** Who each demo job card is assigned to, by job code (LIVE-D07).
 *
 *  Mirrored by `JOB_TECHNICIANS` in `server/scripts/seed.ts`;
 *  `server/tests/repository-swap.test.ts` compares the two row for row. */
const JOB_TECHNICIANS: Readonly<Record<string, string>> = {
  A3F8B2C1: 'Saeed Al-Zahrani',
  B7E4D9A2: 'Yousef Al-Otaibi',
  C2A9F4E3: 'Bandar Al-Qahtani',
  D8C1B6F4: 'Faisal Al-Harbi',
  E5D7A3B5: 'Nasser Al-Dosari',
}

const JOB_FIXTURE = T.JOBS.map((job) => ({ ...job, assignedTechName: JOB_TECHNICIANS[job.id] ?? null }))

/** The demo technicians. The design bundle lists four and types a job count
 *  beside each that no job card backs, and its appointment board names three
 *  more people who are not on that list. Here the directory is everyone the
 *  demo gives work to, and `jobs` is counted from the demo job cards under the
 *  server's rule: not completed, delivered or cancelled. */
export const TECHNICIAN_FIXTURE = [
  ...T.TECHS,
  ...[...new Set(T.APPOINTMENTS.map((appointment) => appointment.tech))]
    .filter((name) => !T.TECHS.some((tech) => tech.name === name))
    .map((name) => ({ name, specialty: 'General Service', rating: '' })),
].map((tech) => ({
  ...tech,
  jobs: JOB_FIXTURE.filter(
    (job) => job.assignedTechName === tech.name && !['completed', 'delivered', 'cancelled'].includes(job.st),
  ).length,
}))

/** The eight training courses the fixture build serves (BLK-004).
 *
 *  Most collections new to BLK-004 ship an **empty** fixture, because
 *  `server/tests/repository-swap.test.ts` asserts each collection's live rows are
 *  exactly this fixture's rows plus `SEED_COHERENCE_EXTRAS`. The course
 *  catalogue is an exception on purpose, the same one `WAREHOUSE_ZONE_FIXTURE`
 *  below is: Golden Path 14 (`app/e2e/employee-onboarding.spec.ts`) asserts the
 *  catalogue contains `Workplace Safety Essentials` in a build with **no API**,
 *  so an empty fixture here would leave the screen with nothing real to render.
 *  The answer is not to weaken the assertion but to ship the same eight courses
 *  the server seeds: `server/scripts/seed.ts` inserts these rows, in this order,
 *  with `SEED_COHERENCE_EXTRAS.trainingCourses = 0`, and both
 *  `repository-swap.test.ts` and `seed-fidelity.test.ts` compare the two copies
 *  field by field.
 *
 *  The titles, categories and durations are ported from the array
 *  `TrainingLMS.tsx` used to render (course names, not invented people). What is
 *  deliberately *not* ported is that array's `enrolled` and `completion`: both
 *  are counted from `trainingEnrolments`, so a course row has no place to record
 *  them. One title is not verbatim — the mock's `Regulatory Compliance 2024` is
 *  `Regulatory Compliance 2026` here, so a course published in 2026 is not named
 *  after a compliance year two years gone.
 *
 *  There is no matching enrolment fixture, and so no head count in this build:
 *  an enrolment names an employee, and the app's `employees` fixture is
 *  deliberately empty (the prototype had no staff records). Inventing fixture
 *  employees to make the percentages look busy is exactly the fabrication this
 *  change removes, so a fixture build reads 0 enrolled and no completion figure —
 *  which is what "nobody is enrolled" honestly looks like. */
export const TRAINING_COURSE_FIXTURE: readonly TrainingCourseRow[] = [
  { id: 'TRN-0001', code: 'TRN-0001', title: 'Workplace Safety Essentials', titleAr: 'أساسيات السلامة في مكان العمل', category: 'safety', durationMinutes: 240, status: 'active', publishedAt: '2026-01-15T08:00:00.000Z', archivedAt: null, notes: null },
  { id: 'TRN-0002', code: 'TRN-0002', title: 'Advanced Engine Diagnostics', titleAr: 'تشخيص المحركات المتقدم', category: 'technical', durationMinutes: 480, status: 'active', publishedAt: '2026-02-01T08:00:00.000Z', archivedAt: null, notes: null },
  { id: 'TRN-0003', code: 'TRN-0003', title: 'Customer Communication Skills', titleAr: 'مهارات التواصل مع العملاء', category: 'customer_service', durationMinutes: 180, status: 'active', publishedAt: '2026-02-20T08:00:00.000Z', archivedAt: null, notes: null },
  { id: 'TRN-0004', code: 'TRN-0004', title: 'Regulatory Compliance 2026', titleAr: 'الالتزام التنظيمي 2026', category: 'compliance', durationMinutes: 120, status: 'active', publishedAt: '2026-03-05T08:00:00.000Z', archivedAt: null, notes: null },
  { id: 'TRN-0005', code: 'TRN-0005', title: 'Electrical Systems Overview', titleAr: 'نظرة عامة على الأنظمة الكهربائية', category: 'technical', durationMinutes: 360, status: 'active', publishedAt: '2026-03-18T08:00:00.000Z', archivedAt: null, notes: null },
  /* Two courses still being written, so the publish move the screen can drive is
   * visible in the demo build too. */
  { id: 'TRN-0006', code: 'TRN-0006', title: 'Fire Safety Procedures', titleAr: 'إجراءات السلامة من الحرائق', category: 'safety', durationMinutes: 90, status: 'draft', publishedAt: null, archivedAt: null, notes: null },
  { id: 'TRN-0007', code: 'TRN-0007', title: 'Hybrid Vehicle Maintenance', titleAr: 'صيانة المركبات الهجينة', category: 'technical', durationMinutes: 600, status: 'draft', publishedAt: null, archivedAt: null, notes: null },
  /* Retired from the catalogue. Its roster outlives it on the server: who has
   * done a course is a fact the course being withdrawn does not undo. */
  { id: 'TRN-0008', code: 'TRN-0008', title: 'Service Desk Best Practices', titleAr: 'أفضل ممارسات مكتب الخدمة', category: 'customer_service', durationMinutes: 150, status: 'archived', publishedAt: '2025-06-01T08:00:00.000Z', archivedAt: '2026-06-30T08:00:00.000Z', notes: null },
]

/** The six warehouse zones the fixture build serves (BLK-004).
 *
 *  Every other collection new to BLK-004 ships an **empty** fixture, because
 *  `server/tests/repository-swap.test.ts` asserts each collection's live rows
 *  are exactly this fixture's rows plus `SEED_COHERENCE_EXTRAS`. Zones are the
 *  exception on purpose: Golden Path 7 (`app/e2e/inventory-receiving.spec.ts`)
 *  asserts a real numeric utilisation per zone in a build with **no API**, so an
 *  empty fixture here would leave the screen with nothing real to render. The
 *  answer is not to weaken the assertion but to ship the same six zones the
 *  server seeds: `server/scripts/seed.ts` inserts these rows, in this order,
 *  with `SEED_COHERENCE_EXTRAS.warehouseZones = 0`, and both
 *  `repository-swap.test.ts` and `seed-fidelity.test.ts` compare the two copies
 *  field by field.
 *
 *  The names and capacities are ported from the array `InternalWarehouse.tsx`
 *  used to render (they are plausible shop bays, not invented people or
 *  customers). What is deliberately *not* ported is that array's `utilized` and
 *  `itemCount`: those are derived from the parts assigned to each zone, so a
 *  zone row has no place to record them. */
export const WAREHOUSE_ZONE_FIXTURE: readonly WarehouseZoneRow[] = [
  { id: 'A1', code: 'A1', name: 'Main Floor', nameAr: 'الصالة الرئيسية', kind: 'storage', capacityUnits: 500, status: 'active', maintenanceSince: null, notes: null },
  { id: 'A2', code: 'A2', name: 'Mezzanine', nameAr: 'الميزانين', kind: 'storage', capacityUnits: 200, status: 'active', maintenanceSince: null, notes: null },
  /* One bay genuinely out of service, so the lifecycle the screen can drive is
   * visible in the demo build too. `maintenanceSince` matches the seed's fixed
   * timestamp exactly — through the API it is derived from the status
   * transition and never posted. */
  {
    id: 'A3',
    code: 'A3',
    name: 'Cold Storage',
    nameAr: 'التخزين المبرد',
    kind: 'cold',
    capacityUnits: 80,
    status: 'maintenance',
    maintenanceSince: '2026-09-10T06:00:00.000Z',
    notes: 'Compressor service; chiller offline.',
  },
  { id: 'A4', code: 'A4', name: 'Hazmat', nameAr: 'المواد الخطرة', kind: 'hazmat', capacityUnits: 50, status: 'active', maintenanceSince: null, notes: null },
  { id: 'A5', code: 'A5', name: 'Receiving', nameAr: 'الاستلام', kind: 'receiving', capacityUnits: 150, status: 'active', maintenanceSince: null, notes: null },
  { id: 'A6', code: 'A6', name: 'Shipping', nameAr: 'الشحن', kind: 'shipping', capacityUnits: 120, status: 'active', maintenanceSince: null, notes: null },
]

/** Demo data straight from the design bundle. Same rows every screen in the
 *  prototypes showed, so a rebuilt screen can be diffed against its `.dc.html`
 *  original without accounting for different content — and the same rows
 *  `server/scripts/seed.ts` loads, so the API serves them identically. */
/* Requests are named before the repository so a quotation's shape can read
 * the request's lines, as the server reads them to total a quotation. */
const networkRequests = fixture<PartsNetworkRequestRow>([], (row) => shapeRequest(row, generateId))

/** The request a quotation names, or null when it is not in the fixtures. */
function requestOrNull(requestId: string): PartsNetworkRequestRow | null {
  const rows = (seedStores.get(networkRequests) ?? []) as (PartsNetworkRequestRow & EntityMeta)[]
  return rows.find((row) => rowId(row) === requestId || row.id === requestId) ?? null
}

export const mockRepository: Repository = {
  /* The bundle carries no branches. An empty read-only collection is the
   * honest mock: the fixture repository never invents rows, and the transfer
   * form already explains that a live API is needed for stock operations. */
  branches: fixture<BranchRow>([]),
  vehicles: fixture(T.VEHICLES),
  /* No design fixture — the driver roster is new (MM-01). An empty mock is the
   * honest one: the fixture repository never invents rows, and a driver is
   * written through `POST /drivers`, which the fixture repository cannot
   * perform (`isLive` is false). The live API serves the roster once the
   * workshop has entered one. */
  drivers: fixture<DriverRow>([]),
  invoices: fixture(T.INVOICES),
  invoiceLines: fixture(T.INVOICE_LINES),
  invoicePayments: fixture(T.INVOICE_PAYMENTS),
  jobs: fixture(JOB_FIXTURE),
  appointments: fixture(T.APPOINTMENTS),
  estimates: fixture(T.ESTIMATES),
  /* No design fixture — declined job tracking is new (Sprint 1, P0). An empty
   * read-only mock is the honest fixture: every row is born from an estimate
   * decline action, which the fixture repository cannot perform (`isLive` is
   * false), so there is nothing to seed here. The live API serves rows once a
   * line has actually been declined. */
  declinedJobs: fixture<DeclinedJobRow>([]),
  /* No design fixture — DVHC is new (Sprint 2, P0). An empty read-only mock is
   * the honest fixture, same reasoning as declinedJobs: every finding is born
   * from `POST /job-cards/:id/inspection-findings` and every media row from a
   * multipart upload, neither of which the fixture repository can perform
   * (`isLive` is false) — `screens/workshop/inspection-api.ts` refuses both
   * outright in that mode rather than routing through this collection. */
  inspectionFindings: fixture<InspectionFindingRow>([]),
  inspectionMedia: fixture<InspectionMediaRow>([]),
  /* No design fixture — customer sign-off at delivery is new (Sprint 2, P0).
   * An empty read-only mock is the honest fixture, same reasoning as
   * inspectionFindings: every row is born from
   * `POST /job-cards/:id/delivery-signoff`, which the fixture repository
   * cannot perform (`isLive` is false) — `screens/workshop/delivery-api.ts`
   * refuses it outright in that mode rather than routing through this
   * collection. */
  deliverySignoffs: fixture<DeliverySignoffRow>([]),
  /* No design fixture: written only by a real check-in. */
  arrivalSignoffs: fixture<ArrivalSignoffRow>([]),
  /* No design fixture — the QR gate pass is new (MM-09). An empty
   * read-only mock is the honest fixture, same reasoning as
   * deliverySignoffs: every row is born from
   * `POST /job-cards/:id/gate-pass` and is spent by
   * `POST /gate-passes/scan`, neither of which the fixture repository can
   * perform (`isLive` is false) — `screens/workshop/gate-pass-api.ts` refuses
   * them outright in that mode rather than routing through this collection. */
  gatePasses: fixture<GatePassRow>([]),
  /* No design fixture — canned jobs are new (build-order item 5). An empty
   * read-only mock is the honest fixture, same reasoning as declinedJobs:
   * every row is born from `POST /canned-jobs`, which the fixture
   * repository cannot perform (`isLive` is false) —
   * `screens/workshop/canned-job-api.ts` refuses it outright in that mode
   * rather than routing through this collection. */
  cannedJobs: fixture<CannedJobRow>([]),
  customers: fixture(T.CUSTOMERS),
  fleets: fixture(T.FLEETS),
  /* The design bundle's parts, each with the bay it is racked in (BLK-004).
   * `zoneCode` is absent from the generated fixture — the prototype had no
   * warehouse zones — so it is added here rather than left undefined, because
   * Golden Path 7 asserts a real numeric utilisation per zone in a build with
   * no API, and a fixture with no zone assignment could only ever show 0%. */
  parts: fixture<PartRow>(
    T.PARTS.map((part) => ({ ...part, zoneCode: PART_ZONE_CODES[part.sku] ?? null }) as PartRow),
  ),
  warehouseZones: fixture<WarehouseZoneRow>(WAREHOUSE_ZONE_FIXTURE),
  technicians: fixture<TechnicianRow>(TECHNICIAN_FIXTURE),
  services: fixture(T.SERVICES),
  /* The same eight, whole. The design gives them no time or price, so neither
   * is made up here. */
  serviceCatalog: fixture<ServiceCatalogRow>(
    T.SERVICES.map(([icon, label]) => ({
      icon,
      label,
      labelAr: null,
      durationMins: null,
      priceHalalas: null,
    })),
  ),
  leads: fixture(T.LEADS),
  opportunities: fixture(T.OPPORTUNITIES),
  campaigns: fixture(T.CAMPAIGNS),
  segments: fixture(T.SEGMENTS),
  crmTasks: fixture(T.CRM_TASKS),
  /* The bundle carries no feedback fixture — the capture form was write-only in
   * the prototype. An empty read-only collection is the honest mock; the live
   * API serves the seeded feedback rows. */
  feedback: fixture<FeedbackRow>([]),
  chartOfAccounts: fixture<AccountRow>(T.ACCOUNTS_COA),
  /* Finance F1-01: no design fixture — groups are created by the accountant. */
  accountGroups: fixture<AccountGroupRow>([]),
  /* finance F1-05: no design fixture for either. */
  paymentTerms: fixture<PaymentTermRow>([]),
  /* finance F1-09: no design fixture; journals come from the server. */
  accountJournals: fixture<AccountJournalRow>([]),
  /* finance F1-06: no design fixture; the organization's taxes come from the server. */
  accountTaxes: fixture<AccountTaxRow>([]),
  partners: fixture<PartnerRow>([]),
  /* finance F1-07: no design fixture; method lines and payments come from the server. */
  paymentMethodLines: fixture<PaymentMethodLineRow>([]),
  accountPayments: fixture<AccountPaymentRow>([]),
  journalEntries: fixture(T.JOURNAL_ENTRIES),
  expenses: fixture(T.EXPENSES_DATA),
  /* No design fixture for either report-source table (F-028). An empty
   * read-only collection is the honest mock; the live API serves the seeded
   * rows. Writes to `savedReports` need a server and are refused by the mock. */
  bankStatements: fixture<BankStatementRow>([]),
  savedReports: fixture<SavedReportRow>([]),
  /* No design fixture for any financial-products table (vertical A) — they were
   * mock in the prototype. An empty read-only collection is the honest mock; the
   * live API serves the seeded coherent rows. */
  insurancePolicies: fixture<InsurancePolicyRow>([]),
  insuranceClaims: fixture<InsuranceClaimRow>([]),
  insuranceIncidents: fixture<InsuranceIncidentRow>([]),
  repairCases: fixture<RepairCaseRow>([]),
  insuranceProviders: fixture<InsuranceProviderRow>([]),
  loanContracts: fixture<LoanContractRow>([]),
  loanRepayments: fixture<LoanRepaymentRow>([]),
  /* No design fixture for any HR table (vertical B) — they were mock in the
   * prototype. An empty read-only collection is the honest mock; the live API
   * serves the seeded coherent rows, and writes need a server. */
  employees: fixture<EmployeeRow>([]),
  payrollRuns: fixture<PayrollRunRow>([]),
  payrollLines: fixture<PayrollLineRow>([]),
  timesheets: fixture<TimesheetRow>([]),
  leaveRequests: fixture<LeaveRequestRow>([]),
  /* The course catalogue is the one HR collection with a real fixture, because
   * Golden Path 14 asserts a course *title* in a build with no API (see
   * `TRAINING_COURSE_FIXTURE`). The roster stays empty: an enrolment names an
   * employee, and there are no fixture employees to name — so this build shows
   * no head count rather than an invented one. */
  trainingCourses: fixture<TrainingCourseRow>(TRAINING_COURSE_FIXTURE),
  trainingEnrolments: fixture<TrainingEnrolmentRow>([]),
  /* No design fixture for any procurement table (F-022) — the procurement
   * server did not exist in the prototype. An empty read-only collection is the
   * honest mock; the live API serves the seeded coherent rows, and the writes
   * (raise/approve/receive) need a server. */
  suppliers: fixture<SupplierRow>([]),
  requisitions: fixture<RequisitionRow>([]),
  purchaseOrders: fixture<PurchaseOrderRow>([]),
  /* No design fixture — auto-reorder rules are new (BLK-013 wave 2). Empty:
   * a reorder point is a figure a person records against a real part, and the
   * evaluation that acts on it needs a server, so the demo build shows no
   * rules rather than invented ones. */
  reorderRules: fixture<ReorderRuleRow>([]),
  /* No design fixture — equipment warranties are new (BLK-004). Unlike
   * `cannedJobs`/`declinedJobs`, a warranty is born from a plain create on
   * this same collection rather than a bespoke route, so like every fixture
   * collection that create refuses in demo mode (D1) and works against the
   * live API; component tests arrange rows through `seedFixtureRows`. */
  equipmentWarranties: fixture<EquipmentWarrantyRow>([]),
  /* No design fixture — notifications are new (BLK-004). Empty, same as
   * `equipmentWarranties`: `tests/repository-swap.test.ts` asserts every
   * collection's live rows are exactly this fixture's rows plus
   * `SEED_COHERENCE_EXTRAS`, so a literal seed here would have to match the
   * server's seeded rows verbatim or break that check. Unlike
   * `equipmentWarranties` there is no create action on the real screen (a
   * notification is filed by the system, not typed in by a user, so
   * `dashboard` grants `c` only to `test` — see `writers.ts`), so
   * `app/tests/component/notification-center.test.tsx` seeds this fixture
   * directly through `seedFixtureRows(repository.notifications, …)` before
   * rendering, since the generic write refuses like every other fixture
   * collection (D1). */
  notifications: fixture<NotificationRow>([]),
  /* No design fixture — dashboard widget preferences are new (BLK-004), for
   * the same reason `notifications` above has none: a literal seed here
   * would have to match the server's own rows verbatim or break
   * `tests/repository-swap.test.ts`'s seed-coherence check. Empty, so a demo
   * build shows every widget at the catalog's own default rather than a
   * fabricated per-org layout. */
  dashboardWidgets: fixture<DashboardWidgetPrefRow>([]),
  /* No design fixture — the parts network is new (BLK-004). Empty, for the
   * same reason `notifications` is: `tests/repository-swap.test.ts` asserts
   * every collection's live rows are exactly this fixture's rows plus
   * `SEED_COHERENCE_EXTRAS`, so a literal seed here would have to match the
   * server's own rows verbatim or break that check. The generic writes refuse
   * in demo mode like every fixture collection (D1);
   * `app/tests/component/parts-network.test.tsx` seeds them through
   * `seedFixtureRows` before rendering. */
  partsNetworkMembers: fixture<PartsNetworkMemberRow>([]),
  partsNetworkRequests: networkRequests,
  partsNetworkQuotations: fixture<PartsNetworkQuotationRow>([], (row) =>
    shapeQuotation(row, requestOrNull(row.requestId), generateId),
  ),
  partsNetworkOrders: fixture<PartsNetworkOrderRow>([], (row) => shapeOrder(row, generateId)),
  receipts: fixture(T.RECEIPTS),
  departments: fixture(T.DEPARTMENTS),
  aiAgents: fixture(T.AI_AGENTS),
  conversations: fixture(T.CONVERSATIONS),
  obdDevices: fixture(T.OBD_DEVICES),
  /* No design fixture — the device↔dtc readings link is new (F-029). An empty
   * read-only collection is the honest mock; the live API serves recorded
   * readings, and the commands that write them refuse without a bridge. */
  /* Empty rather than invented: the design data has no support tickets, and a
   * fabricated one would be the fixture-as-real defect this seam refuses. */
  supportTickets: fixture<SupportTicketRow>([]),
  obdReadings: fixture<ObdReadingRow>([]),
  dtcCodes: fixture(T.DTC_CODES),
  oemTools: fixture(T.OEM_TOOLS),
  integrations: fixture(T.SYS_INTEGRATIONS),
  kbProcedures: fixture(T.KB_PROCEDURES),
  approvalLines: fixture(T.APPROVAL_LINES),
  diagStages: fixture(T.DIAG_STAGES),
  diagFindings: fixture(T.DIAG_FINDINGS),
  diagParts: fixture(T.DIAG_PARTS),
  diagLabour: fixture(T.DIAG_LABOUR),
  diagCopies: fixture(T.DIAG_COPIES),
  /* No design fixture — the compliance registers are new (BLK-013 wave 2,
   * pack AF) and the server seeds none of them, because every row is a record
   * a person makes and a seeded one would be an invented compliance history.
   * Empty, for the reason `notifications` is: `tests/repository-swap.test.ts`
   * compares these with the live rows. The generic writes refuse in a demo
   * build like everywhere else (D1), and the component tests seed through
   * `seedFixtureRows`; the derived flags and the summaries need the
   * server, and the screens say so rather than computing them here. */
  complianceObligations: fixture<ComplianceObligationRow>([]),
  qualityNonconformities: fixture<NonconformityRow>([]),
  wasteDisposals: fixture<WasteDisposalRow>([]),
  safetyIncidents: fixture<SafetyIncidentRow>([]),
  calibrationEquipment: fixture<CalibrationEquipmentRow>([]),
  calibrationRecords: fixture<CalibrationRecordRow>([]),
  contracts: fixture<ContractRow>([]),
  // ── BLK-013 wave 2 · pack AD ──
  /* Empty rather than invented: no design fixture carries a VIN decode, a tow
   * request, a tow operator or an estimate video, and a fabricated one would be
   * the fixture-as-real defect this seam refuses. The live API serves the real
   * rows; on a fixture build the screens show their empty states. */
  vinDecodes: fixture<VinDecodeRow>([]),
  towProviders: fixture<TowProviderRow>([]),
  towTrucks: fixture<TowTruckRow>([]),
  towRequests: fixture<TowRequestRow>([]),
  estimateVideos: fixture<EstimateVideoRow>([]),
  // ── BLK-013 wave 2 · pack AH2 ──
  /* Empty rather than invented: the design data has no templates, documents,
   * franchise units, tools, checkouts or playbook entries, and a fabricated
   * one would be the fixture-as-real defect this seam refuses. The generic
   * writes refuse in demo mode (D1); the component tests seed them through
   * `seedFixtureRows`. */
  documentTemplates: fixture<DocumentTemplateRow>([]),
  documents: fixture<DocumentRow>([]),
  franchiseUnits: fixture<FranchiseUnitRow>([]),
  workshopTools: fixture<WorkshopToolRow>([]),
  workshopToolCheckouts: fixture<WorkshopToolCheckoutRow>([]),
  workshopToolRequests: fixture<WorkshopToolRequestRow>([]),
  salesPlaybookEntries: fixture<SalesPlaybookEntryRow>([]),
  // ── BLK-013 wave 2 · pack AC ──
  /* Empty, not invented: none of these has a design fixture, and a fabricated
   * bay, tyre, stay or loan on the fixture build would be the fixture-as-real
   * defect this seam refuses. The generic writes refuse in demo mode (D1);
   * the component tests seed real-shaped rows through `seedFixtureRows`. */
  serviceBays: fixture<ServiceBayRow>([]),
  workshopPhotos: fixture<WorkshopPhotoRow>([]),
  checklistTemplates: fixture<ChecklistTemplateRow>([]),
  vehicleChecklists: fixture<VehicleChecklistRow>([]),
  vehicleWalkarounds: fixture<VehicleWalkaroundRow>([]),
  odometerReadings: fixture<OdometerReadingRow>([]),
  /* GL-07: no fixture — a part line exists only once a workshop fits a part. */
  partWarranties: fixture<PartWarrantyRow>([]),
  partWarrantyClaims: fixture<PartWarrantyClaimRow>([]),
  tyreSets: fixture<TyreSetRow>([]),
  tyres: fixture<TyreRow>([]),
  tyreMeasurements: fixture<TyreMeasurementRow>([]),
  storageSlots: fixture<StorageSlotRow>([]),
  storedItems: fixture<StoredItemRow>([]),
  loanerVehicles: fixture<LoanerVehicleRow>([]),
  loanerAgreements: fixture<LoanerAgreementRow>([]),
  /* ── MM-04: the fuel log ── Empty, never invented: a fill is a receipt, and
   * a seeded one here would be a fuel receipt nobody bought. Every row is born
   * from a real file imported against the live API. */
  fuelLogs: fixture<FuelLogRow>([]),
  /* ── BLK-013 pack R: call center ── Empty, never invented: the design's call
   * log was eight fictional calls, and a seeded one here would be the caller
   * the console used to make up. Every row is born from an agent logging a
   * call against the live API. */
  callLogs: fixture<CallLogRow>([]),
  vehicleParties: fixture<VehiclePartyRow>([]),
  /* ── end pack R ── */
  /* ── BLK-013 pack S: accounts payable & refunds ──
   * No fixture: every supplier bill is born from the bespoke create route
   * (`POST /accounting/supplier-bills`), and an invented payable would be the
   * fixture-as-real defect this seam refuses. The demo build shows the empty
   * state, not rows. */
  supplierBills: fixture<SupplierBillRow>([]),
  /* ── end pack S ── */
  /* ── BLK-013 pack T: time & attendance ── */
  /* Empty, and it stays empty in a build with no API: a punch is stamped by
   * the server's clock, so there is nothing a demo build could honestly hold
   * here. The clock screens show a read-only notice instead of a live Clock In
   * button. Component tests seed it through
   * `seedFixtureRows(repository.timeClockEntries, …)`. */
  timeClockEntries: fixture<TimeClockEntryRow>([]),
  /* ── end pack T ── */
  /* ── BLK-013 pack U: staff scheduling & reviews ──
   * No fixture for any of the three, and deliberately empty rather than
   * invented: a shift and a review name employees, and the `employees` fixture
   * is empty by design (the prototype had no staff records); the criteria are
   * each tenant's own configuration. Both screens show their ConnectApi state
   * in a build with no API rather than reading these. */
  staffSchedules: fixture<StaffScheduleRow>([]),
  performanceCriteria: fixture<PerformanceCriterionRow>([]),
  performanceReviews: fixture<PerformanceReviewRow>([]),
  /* ── end pack U ── */
  /* ── BLK-013 wave 2 · pack AH1: no-backend screens ──
   * Empty, never invented: these registers are new with the API tables, so
   * the fixture build holds no rows for them. Screens show the honest empty
   * state; component tests seed rows through `seedFixtureRows`. */
  emergingTechnologies: fixture<EmergingTechnologyRow>([]),
  nextGenTechnologies: fixture<NextGenTechnologyRow>([]),
  qualityControl: fixture<QualityControlRow>([]),
  workflowBuilder: fixture<WorkflowBuilderRow>([]),
  workflowDefinitions: fixture<WorkflowDefinitionRow>([]),
  /* ── end pack AH1 ── */
}
